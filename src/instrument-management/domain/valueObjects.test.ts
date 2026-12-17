import { describe, expect, it } from 'vitest';
import { parseInstrumentHandle, suggestInstrumentHandle } from './InstrumentHandle';
import { parseVersion } from './Version';
import { childPath, parentDirectory, parseDirectoryPath } from './DirectoryPath';
import { parseInstrumentName } from './InstrumentName';
import { changeInstrument, copyInstrument, createInstrument, type InstrumentChanges } from './Instrument';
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
  const changes: InstrumentChanges = {
    name: expectOk(parseInstrumentName('Deep Bass')),
    creator: props.creator,
    version: expectOk(parseVersion('0.2.0')),
    handle: props.handle,
    directory: props.directory,
    folder: 'move',
  };

  it('changes details of editable instruments only', () => {
    const instrument = createInstrument(props);
    expect(changeInstrument(instrument, changes)).toMatchObject({
      ok: true,
      value: { instrument: { name: 'Deep Bass', location: '/home/a/sub-bass' }, moved: false },
    });
    expect(changeInstrument({ ...instrument, access: 'read-only' }, changes)).toEqual({ ok: false, error: 'read-only' });
  });

  describe('where the folder ends up', () => {
    const handle = expectOk(parseInstrumentHandle('deep-bass'));
    const elsewhere = expectOk(parseDirectoryPath('/home/b'));
    const locationOf = (overrides: Partial<InstrumentChanges>) => {
      const result = changeInstrument(createInstrument(props), { ...changes, ...overrides });
      return result.ok ? [result.value.instrument.location, result.value.moved] : result;
    };

    it('follows a new handle if the user chose to move the folder', () => {
      expect(locationOf({ handle, folder: 'move' })).toEqual(['/home/a/deep-bass', true]);
    });

    it('stays where it is with a new handle if the user chose to keep the folder', () => {
      expect(locationOf({ handle, folder: 'keep' })).toEqual(['/home/a/sub-bass', false]);
    });

    it('moves to the new parent directory, named after the handle, whatever the choice was', () => {
      expect(locationOf({ directory: elsewhere, folder: 'keep' })).toEqual(['/home/b/sub-bass', true]);
      expect(locationOf({ directory: elsewhere, handle, folder: 'keep' })).toEqual(['/home/b/deep-bass', true]);
    });

    it('does not move if nothing changed the place', () => {
      expect(locationOf({})).toEqual(['/home/a/sub-bass', false]);
    });
  });

  it('copies read-only instruments as editable', () => {
    const copy = copyInstrument({ ...props, handle: expectOk(parseInstrumentHandle('copy')) });
    expect(copy).toMatchObject({ access: 'editable', location: '/home/a/copy' });
  });

  it('keeps the separator of the directory on Windows paths', () => {
    const directory = expectOk(parseDirectoryPath('C:\\Users\\me\\instruments\\'));

    expect(directory).toBe('C:\\Users\\me\\instruments');
    expect(childPath(directory, 'sub-bass')).toBe('C:\\Users\\me\\instruments\\sub-bass');
    expect(childPath(expectOk(parseDirectoryPath('C:\\')), 'x')).toBe('C:\\x');
    expect(childPath(expectOk(parseDirectoryPath('/home/a')), 'x')).toBe('/home/a/x');
  });

  it('finds the parent directory of Windows paths', () => {
    expect(parentDirectory('C:\\Users\\me\\sub-bass\\')).toBe('C:\\Users\\me');
    expect(parentDirectory('C:\\Users')).toBe('C:\\');
    expect(parentDirectory('C:\\')).toBe('C:\\');
  });

  it('finds the parent directory', () => {
    expect(parentDirectory('/home/a/sub-bass/')).toBe('/home/a');
    expect(parentDirectory('/x')).toBe('/');
  });
});
