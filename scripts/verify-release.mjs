// Checks that the files around the add-on agree with each other: version in
// every place, mobile assets listed by the gateway, option labels complete in
// both languages, store images, changelog entry and no stray secret.
//
//   node scripts/verify-release.mjs
//   node scripts/verify-release.mjs --tag v0.7.0
//
// Runs in CI and before a release. Exit code 1 on the first category of error,
// after printing every problem found.

import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const addon=path.join(root,'opencode_ha');
const errors=[];
const fail=(message)=>errors.push(message);
const read=(file)=>readFile(path.join(root,file),'utf8');

const config=await read('opencode_ha/config.yaml');
const version=/^version:\s*"([^"]+)"/m.exec(config)?.[1];
if(!version)fail('config.yaml: version mancante');

const packageJson=JSON.parse(await read('opencode_ha/package.json'));
if(version&&packageJson.version!==version)fail('package.json: '+packageJson.version+' invece di '+version);

const index=await read('opencode_ha/mobile/index.html');
const footer=/Assistente · ([0-9]+\.[0-9]+\.[0-9]+)/.exec(index)?.[1];
if(version&&footer!==version)fail('mobile/index.html: footer '+(footer||'assente')+' invece di '+version);

for(const file of ['gateway.mjs','application.mjs']){
  const source=await read('opencode_ha/'+file);
  const found=[...source.matchAll(/version[:=]\s*'([0-9]+\.[0-9]+\.[0-9]+)'/g)].map(match=>match[1]);
  if(!found.length)fail(file+': versione non trovata');
  for(const value of found)if(version&&value!==version)fail(file+': versione '+value+' invece di '+version);
}
const gateway=await read('opencode_ha/gateway.mjs');
const startup=/OpenCode HA ([0-9]+\.[0-9]+\.[0-9]+): assistente pronto/.exec(gateway)?.[1];
if(version&&startup!==version)fail('gateway.mjs: log di avvio '+(startup||'assente')+' invece di '+version);

const changelog=await read('CHANGELOG.md');
if(version&&!new RegExp('^## '+version.replace(/\./g,'\\.')+' ', 'm').test(changelog))fail('CHANGELOG.md: manca la sezione '+version);

const names=/const names=\[(.*?)\];/s.exec(gateway)?.[1];
if(!names)fail('gateway.mjs: lista names non trovata');
else{
  const listed=new Set([...names.matchAll(/'([^']+)'/g)].map(match=>match[1]));
  const files=await readdir(path.join(addon,'mobile'));
  for(const file of files)if(!listed.has(file))fail('gateway.mjs: '+file+' in mobile/ non è nella lista names');
  for(const name of listed)if(!files.includes(name))fail('gateway.mjs: names contiene '+name+' che non esiste in mobile/');
}

const optionKeys=/^options:\n((?: {2}\S.*\n)+)/m.exec(config)?.[1]||'';
const options=[...optionKeys.matchAll(/^ {2}(\w+):/gm)].map(match=>match[1]);
const optionFile=await read('opencode_ha/translations/it.yaml');
const keyPaths=(source)=>{
  const result=new Set(),stack=[];
  for(const line of source.split('\n')){
    if(!line.trim()||line.trim().startsWith('#'))continue;
    const depth=Math.floor((line.length-line.trimStart().length)/2);
    const key=line.trim().replace(/:.*$/,'');
    stack[depth]=key;stack.length=depth+1;
    result.add(stack.join('.'));
  }
  return result;
};
const itKeys=keyPaths(optionFile);
for(const option of options)if(!itKeys.has('configuration.'+option+'.name'))fail('translations/it.yaml: manca '+option+'.name');

const enKeys=keyPaths(await read('opencode_ha/translations/en.yaml'));
for(const option of options)if(!enKeys.has('configuration.'+option+'.name'))fail('translations/en.yaml: manca '+option+'.name');
if(itKeys.size!==enKeys.size)fail('traduzioni: '+itKeys.size+' chiavi in italiano, '+enKeys.size+' in inglese');
for(const key of itKeys)if(!enKeys.has(key))fail('translations/en.yaml: manca la chiave '+key);

const pngSize=async(file)=>{
  const bytes=await readFile(path.join(root,file));
  if(bytes.subarray(1,4).toString()!=='PNG')return null;
  return {width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)};
};
const icon=await pngSize('opencode_ha/icon.png');
if(!icon)fail('opencode_ha/icon.png: non è un PNG');
else if(icon.width!==128||icon.height!==128)fail('opencode_ha/icon.png: '+icon.width+'x'+icon.height+' invece di 128x128');
const logo=await pngSize('opencode_ha/logo.png');
if(!logo)fail('opencode_ha/logo.png: non è un PNG');
else if(logo.width!==250||logo.height!==100)fail('opencode_ha/logo.png: '+logo.width+'x'+logo.height+' invece di 250x100');

const image=/^image:\s*"ghcr\.io\/kriptos1970\/opencode-ha-\{arch\}"/m.test(config);
if(!image)fail('config.yaml: image deve puntare a ghcr.io/kriptos1970/opencode-ha-{arch}');

const tracked=['README.md','README.it.md','CHANGELOG.md','LICENSE','SECURITY.md','CONTRIBUTING.md','ROADMAP.md','repository.yaml',
  'opencode_ha/config.yaml','opencode_ha/Dockerfile','opencode_ha/run.sh','opencode_ha/README.md','opencode_ha/DOCS.md',
  'docs/README.md','docs/INSTALL.md','docs/REFERENCE.md','docs/STATUS.md','docs/social-preview.png',
  'docs/screenshots/readme/desktop-conversation.jpg','docs/screenshots/readme/phone-conversation.jpg','docs/screenshots/readme/phone-chats.jpg'];
for(const file of tracked){
  try{await readFile(path.join(root,file));}catch{fail('file mancante: '+file);}
}

// The screenshots and docs are public: no key-shaped strings, no local paths.
const published=['README.md','README.it.md','opencode_ha/README.md','opencode_ha/DOCS.md','docs/README.md','docs/INSTALL.md','docs/REFERENCE.md','docs/STATUS.md','docs/en/README.md','docs/en/INSTALL.md','docs/en/REFERENCE.md','docs/en/STATUS.md'];
for(const file of published){
  const text=await read(file);
  if(/(tvly-[A-Za-z0-9]{8,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})/.test(text))fail(file+': sembra contenere una chiave');
  if(/\/Users\/[a-z]+/.test(text))fail(file+': contiene un percorso locale');
}

const tag=process.argv.indexOf('--tag');
if(tag!==-1){
  const value=process.argv[tag+1]||'';
  if(!version||value.replace(/^v/,'')!==version)fail('tag '+value+' diverso dalla versione '+(version||'assente'));
}

if(errors.length){
  for(const message of errors)console.error('✗ '+message);
  console.error('\n'+errors.length+' problema/i. Correggi prima del rilascio.');
  process.exit(1);
}
console.log('✓ versione '+version+' allineata, asset, traduzioni, immagini e note di rilascio a posto');
