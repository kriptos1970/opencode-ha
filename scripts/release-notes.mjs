// Prints the release notes for the current version, taken from CHANGELOG.md,
// with the install steps that do not change between releases.
//
//   node scripts/release-notes.mjs

import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const config=await readFile(path.join(root,'opencode_ha','config.yaml'),'utf8');
const version=/^version:\s*"([^"]+)"/m.exec(config)?.[1];
if(!version){console.error('config.yaml: version mancante');process.exit(1);}

const changelog=await readFile(path.join(root,'CHANGELOG.md'),'utf8');
const lines=changelog.split('\n');
const start=lines.findIndex(line=>line.startsWith('## '+version+' '));
if(start===-1){console.error('CHANGELOG.md: sezione '+version+' non trovata');process.exit(1);}
let end=lines.findIndex((line,index)=>index>start&&/^## /.test(line));
if(end===-1)end=lines.length;

const section=lines.slice(start+1,end).join('\n').trim();
const tag='v'+version;

process.stdout.write(`## OpenCode HA ${version}\n\n${section}\n\n`);
process.stdout.write(`### Install or update\n\n`);
process.stdout.write(`1. Home Assistant → Settings → Add-ons → Add-on store → ⋮ → **Repositories**\n`);
process.stdout.write(`2. Add \`https://github.com/kriptos1970/opencode-ha\` and refresh\n`);
process.stdout.write(`3. Install or update **OpenCode HA**, then start it\n\n`);
process.stdout.write(`The image for \`aarch64\` and \`amd64\` is prebuilt on GHCR, so nothing is compiled on your device. `);
process.stdout.write(`Ingress only: no port and no direct URL.\n\n`);
process.stdout.write(`### Checksums\n\n`);
process.stdout.write(`\`opencode-ha-${version}.sha256\` contains the SHA-256 of \`opencode-ha-${version}.zip\`.\n\n`);
process.stdout.write(`**Full changelog:** https://github.com/kriptos1970/opencode-ha/blob/${tag}/CHANGELOG.md\n`);
