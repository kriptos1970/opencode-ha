// Builds the source archive attached to a GitHub release:
//
//   releases/opencode-ha-<version>.zip
//   releases/opencode-ha-<version>.sha256
//
// The archive contains the add-on folder without runtime junk, so it can be
// inspected or installed by hand. Normal installation uses the repository or
// the prebuilt image.
//
//   node scripts/package.mjs

import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readFile,stat,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const config=await readFile(path.join(root,'opencode_ha','config.yaml'),'utf8');
const version=/^version:\s*"([^"]+)"/m.exec(config)?.[1];
if(!version){console.error('config.yaml: version mancante');process.exit(1);}

const releases=path.join(root,'releases');
await mkdir(releases,{recursive:true});
const name='opencode-ha-'+version+'.zip';
const archive=path.join(releases,name);
await rm(archive,{force:true});

const excluded=['opencode_ha/node_modules/*','opencode_ha/.DS_Store','opencode_ha/*/.DS_Store','opencode_ha/*.log'];
const result=spawnSync('zip',['-r','-q',archive,'opencode_ha','-x',...excluded],{cwd:root,stdio:'inherit'});
if(result.status!==0){console.error('zip non disponibile o fallito');process.exit(result.status||1);}

const bytes=await readFile(archive);
const checksum=createHash('sha256').update(bytes).digest('hex');
const sumName=name.replace(/\.zip$/,'.sha256');
await writeFile(path.join(releases,sumName),checksum+'  '+name+'\n');

const size=(await stat(archive)).size;
console.log('scritto releases/'+name+' ('+Math.round(size/1024)+' KB)');
console.log('scritto releases/'+sumName+' ('+checksum+')');
