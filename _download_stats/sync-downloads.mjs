import { readFileSync, writeFileSync } from 'node:fs';
import YAML from 'yaml';

const data = YAML.parse(readFileSync(new URL('../_data/releases.yml', import.meta.url), 'utf8'));
const downloads = {};
for (const release of [data.current, ...(data.history ?? [])]) {
  if (!release.download_url) continue;
  const path = release.download_url;
  if (!/^\/assets\/downloads\/[a-zA-Z0-9._-]+\.tar\.gz$/.test(path)) {
    throw new Error(`Unexpected archive path: ${path}`);
  }
  const filename = path.split('/').at(-1);
  if (downloads[filename]) throw new Error(`Duplicate archive: ${filename}`);
  downloads[filename] = {
    version: release.version.replace(/^ACNN-CSP\s+/, ''),
    url: `https://acnn-team.github.io${path}`,
  };
}
writeFileSync(new URL('downloads.json', import.meta.url), `${JSON.stringify(downloads, null, 2)}\n`);
