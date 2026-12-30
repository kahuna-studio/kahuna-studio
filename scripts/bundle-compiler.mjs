// Builds the compiler that the installer brings along into src-tauri/bundled-compilers/<version>/.
// The sources are those of the revision the backend depends on, or the checkout named by KAHUNA_COMPILER_SOURCE.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RUST_VERSION = '1.100.1';
const CRATES = ['core', 'engine', 'live', 'patch', 'plugin', 'runtime', 'std', 'unit', 'unit-syntax'].map((name) => `kahuna-${name}`);
const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..');

bundleCompiler(process.env.KAHUNA_COMPILER_SOURCE ?? checkOutDependency());

function bundleCompiler(source) {
  run('cargo', ['build', '--release', '--locked', '-p', 'kahuna-compiler'], source);

  const bundles = join(ROOT, 'src-tauri', 'bundled-compilers');
  const target = join(bundles, compatibilityVersion(source));
  const executable = process.platform === 'win32' ? 'kahuna-compiler.exe' : 'kahuna-compiler';
  rmSync(bundles, { recursive: true, force: true });
  mkdirSync(join(target, 'bin'), { recursive: true });
  cpSync(join(source, 'target', 'release', executable), join(target, 'bin', executable));
  for (const crate of CRATES) {
    cpSync(join(source, crate), join(target, 'crates', crate), { recursive: true });
  }
  writeFileSync(join(target, 'rust-version'), `${RUST_VERSION}\n`);
}

function checkOutDependency() {
  const manifest = readFileSync(join(ROOT, 'src-tauri', 'Cargo.toml'), 'utf8');
  const [, url, revision] = manifest.match(/^kahuna-compiler = \{ git = "([^"]+)", rev = "([0-9a-f]+)"/m);
  const source = join(ROOT, '.compiler-source');
  if (!existsSync(source)) run('git', ['init', '--quiet', source], ROOT);
  run('git', ['fetch', '--quiet', '--depth', '1', url, revision], source);
  run('git', ['checkout', '--quiet', '--force', 'FETCH_HEAD'], source);
  return source;
}

/* An instrument names the version of Kahuna as major.minor. */
function compatibilityVersion(source) {
  const manifest = readFileSync(join(source, 'kahuna-compiler', 'Cargo.toml'), 'utf8');
  return manifest.match(/^version = "(\d+\.\d+)/m)[1];
}

function run(program, parameters, directory) {
  execFileSync(program, parameters, { cwd: directory, stdio: 'inherit' });
}
