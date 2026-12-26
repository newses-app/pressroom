// Readies package.json to publish the version a release tag names, and prints the npm dist-tag it
// goes to. The tag names package.json's version (v0.2.0) or a release candidate of it
// (v0.2.0-rc.1), whose version is written to package.json.
//
//   node scripts/release.ts v0.2.0-rc.1
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The version `tag` publishes; throws unless it is `current` or a release candidate of it. */
export function releaseVersion(tag: string, current: string): string {
  const version = /^v(.+)$/.exec(tag)?.[1];
  const release = version?.replace(/-rc\.[1-9]\d*$/, '');
  if (version === undefined || release !== current) {
    throw new Error(
      `${tag} is not package.json's version (v${current}) or a release candidate of it (v${current}-rc.1)`,
    );
  }
  return version;
}

/** Release candidates go to `next`, so installs get them only by asking. */
export const distTag = (version: string) => (version.includes('-') ? 'next' : 'latest');

if (process.argv[1] === import.meta.filename) {
  const path = fileURLToPath(new URL('../package.json', import.meta.url));
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as { version: string };
  try {
    const version = releaseVersion(process.argv[2] ?? '', manifest.version);
    writeFileSync(path, `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);
    console.log(distTag(version));
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
