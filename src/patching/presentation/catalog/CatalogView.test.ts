import { describe, expect, it } from 'vitest';
import { MockPatchCompiler } from '../../infrastructure/MockPatchCompiler';
import { toCatalogView } from './CatalogView';

const catalog = await new MockPatchCompiler().catalog();
const names = (filter: string) => toCatalogView(catalog, filter).flatMap((group) => group.entries.map((entry) => entry.name));

describe('toCatalogView', () => {
  it('offers units, interfaces and one merge per mode', () => {
    expect(names('')).toEqual(expect.arrayContaining(['sine', 'poly', 'midi in', 'merge · average', 'merge · sum']));
  });

  it('narrows by name or unit and drops empty groups', () => {
    expect(toCatalogView(catalog, 'SIN').map((group) => group.title)).toEqual(['MODULES']);
    expect(names('to-')).toEqual(['to freq', 'to gate']);
    expect(names('nothing')).toEqual([]);
  });
});

describe('toCatalogView with a restriction', () => {
  it('lists only what is offered', async () => {
    const offered = toCatalogView(await new MockPatchCompiler().catalog(), '', (template) => template.kind === 'merge');

    expect(offered.map((group) => group.title)).toEqual(['MERGE']);
  });
});
