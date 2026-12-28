// Writes the latest.json the updater of an installed Studio reads.
// Usage: node scripts/update-manifest.mjs <directory with the release files> <version> <download URL of the release>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/* The platform the updater asks for, and how the name of its package ends. */
const PACKAGES = {
  'windows-x86_64': '-setup.exe',
  'linux-x86_64-deb': '.deb',
  'linux-x86_64-rpm': '.rpm',
  'darwin-aarch64': '-aarch64.app.tar.gz',
  'darwin-x86_64': '-x86_64.app.tar.gz',
};

const [directory, version, downloadUrl] = process.argv.slice(2);
writeFileSync(join(directory, 'latest.json'), `${JSON.stringify(manifest(readdirSync(directory)), null, 2)}\n`);

function manifest(files) {
  const platforms = Object.fromEntries(Object.entries(PACKAGES).map(([platform, ending]) => [platform, release(files, ending)]));
  return { version, pub_date: new Date().toISOString(), platforms };
}

function release(files, ending) {
  const file = files.find((name) => name.endsWith(ending));
  if (!file) throw new Error(`No release file ends with '${ending}'`);
  const signature = readFileSync(join(directory, `${file}.sig`), 'utf8').trim();
  return { url: `${downloadUrl}/${encodeURIComponent(file)}`, signature };
}
