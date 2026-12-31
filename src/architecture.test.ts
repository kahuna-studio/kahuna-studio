import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/* Dependency rules of the layered, context-based structure. Checked on every test run,
   so violations show up before they spread. Test files are exempt. */

const SRC = __dirname;
const CONTEXTS = new Set(['instrument-management', 'patching', 'execution', 'export', 'settings', 'workbench', 'installation']);
const LAYERS = new Set(['domain', 'application', 'infrastructure', 'presentation']);

interface Location {
  file: string;
  context: string;
  layer: string;
}

describe('architecture', () => {
  const imports = collectImports();

  it('domain depends only on its own domain and the shared kernel', () => {
    expect(violations(imports, (from, to) =>
      from.layer === 'domain' && !(to.layer === 'domain' && (to.context === from.context || to.context === 'shared')),
    )).toEqual([]);
  });

  it('application does not depend on presentation or infrastructure', () => {
    expect(violations(imports, (from, to) =>
      from.layer === 'application' && (to.layer === 'presentation' || to.layer === 'infrastructure'),
    )).toEqual([]);
  });

  it('presentation does not depend on infrastructure', () => {
    expect(violations(imports, (from, to) => from.layer === 'presentation' && to.layer === 'infrastructure')).toEqual([]);
  });

  it('contexts import each other only through their index.ts', () => {
    expect(violations(imports, (from, to) =>
      CONTEXTS.has(from.context) && CONTEXTS.has(to.context) && from.context !== to.context && to.layer !== 'index',
    )).toEqual([]);
  });

  it('only the entry point depends on the composition root', () => {
    expect(violations(imports, (from, to) =>
      to.context === 'app' && from.context !== 'app' && from.file !== 'main.tsx',
    )).toEqual([]);
  });
});

function violations(imports: [Location, Location][], rule: (from: Location, to: Location) => boolean): string[] {
  return imports.filter(([from, to]) => rule(from, to)).map(([from, to]) => `${from.file} → ${to.file}`);
}

function collectImports(): [Location, Location][] {
  return sourceFiles(SRC).flatMap((file) => {
    const source = readFileSync(join(SRC, file), 'utf8');
    const specifiers = [...source.matchAll(/(?:from|import)\s+'(\.[^']+)'/g)].map((match) => match[1]);
    return specifiers.map((specifier): [Location, Location] => {
      const target = relative(SRC, resolve(SRC, dirname(file), specifier));
      return [locate(file), locate(target)];
    });
  });
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [relative(SRC, path)] : [];
  });
}

/* "patching/domain/Patch" → patching/domain, "patching" or "patching/index" → patching/index,
   "infrastructure/x" → infrastructure/infrastructure, "main.tsx" → root. */
function locate(file: string): Location {
  const parts = file.replace(/\.tsx?$/, '').split('/');
  const context = parts.length > 1 ? parts[0] : 'root';
  if (context === 'infrastructure') return { file, context, layer: 'infrastructure' };
  if (parts.length === 1 && CONTEXTS.has(parts[0])) return { file, context: parts[0], layer: 'index' };
  if (parts[1] === 'index') return { file, context, layer: 'index' };
  return { file, context, layer: LAYERS.has(parts[1]) ? parts[1] : 'other' };
}
