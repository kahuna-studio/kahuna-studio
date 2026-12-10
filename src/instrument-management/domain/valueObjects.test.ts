import { describe, expect, it } from 'vitest';
import { parseInstrumentHandle, suggestInstrumentHandle } from './InstrumentHandle';
import { parseVersion } from './Version';
import { parentDirectory, parseDirectoryPath } from './DirectoryPath';
import { parseInstrumentName } from './InstrumentName';
import { changeDetails, copyInstrument, createInstrument } from './Instrument';
import { expectOk } from '../../shared/domain/Result';
import { parseCreatorHandle } from './CreatorHandle';

describe('value objects', () => {
  it('parses handles', () => {
    expect(parseInstrumentHandle(' velvet-keys ')).toEqual({ ok: true, value: 'velvet-keys' });
    expect(parseInstrumentHandle('')).toEqual({ ok: false, error: 'empty' });
    expect(parseInstrumentHandle('Velvet--Keys')).toEqual({ ok: false, error: 'invalid-format' });
    expect(parseInstrumentHandle('1bass')).toEqual({ ok: false, error: 'invalid-format' });
  });

  it('suggests handles from names', () => {
    expect(suggestInstrumentHandle('  My Fat_Bass! ')).toBe('my-fat-bass');
  });

  it('parses SemVer versions', () => {
    expect(parseVersion('1.2.0-beta.1').ok).toBe(true);
    expect(parseVersion('01.0.0')).toEqual({ ok: false, error: 'invalid-format' });
  });

  it('normalizes directories', () => {
    expect(parseDirectoryPath('/home/a/// ')).toEqual({ ok: true, value: '/home/a' });
    expect(parseDirectoryPath(' ')).toEqual({ ok: false, error: 'empty' });
  });
});

describe('createInstrument', () => {
  it('places the instrument in a folder named after its handle', () => {
    const instrument = createInstrument({
      directory: expectOk(parseDirectoryPath('/home/a/')),
      name: expectOk(parseInstrumentName('Sub Bass')),
      handle: expectOk(parseInstrumentHandle('sub-bass')),
      creator: expectOk(parseCreatorHandle('a')),
      version: expectOk(parseVersion('0.1.0')),
    });
    expect(instrument.location).toBe('/home/a/sub-bass');
  });
});

describe('instrument details', () => {
  const props = {
    directory: expectOk(parseDirectoryPath('/home/a')),
    name: expectOk(parseInstrumentName('Sub Bass')),
    handle: expectOk(parseInstrumentHandle('sub-bass')),
    creator: expectOk(parseCreatorHandle('a')),
    version: expectOk(parseVersion('0.1.0')),
  };
  const details = { name: expectOk(parseInstrumentName('Deep Bass')), creator: props.creator, version: expectOk(parseVersion('0.2.0')) };

  it('changes details of editable instruments only', () => {
    const instrument = createInstrument(props);
    expect(changeDetails(instrument, details)).toMatchObject({ ok: true, value: { name: 'Deep Bass', location: '/home/a/sub-bass' } });
    expect(changeDetails({ ...instrument, access: 'read-only' }, details)).toEqual({ ok: false, error: 'read-only' });
  });

  it('copies read-only instruments as editable', () => {
    const source = { ...createInstrument(props), access: 'read-only' as const, libraries: ['x'] };
    const copy = copyInstrument(source, { ...props, handle: expectOk(parseInstrumentHandle('copy')) });
    expect(copy).toMatchObject({ access: 'editable', location: '/home/a/copy', libraries: ['x'] });
  });

  it('finds the parent directory', () => {
    expect(parentDirectory('/home/a/sub-bass/')).toBe('/home/a');
    expect(parentDirectory('/x')).toBe('/');
  });
});
