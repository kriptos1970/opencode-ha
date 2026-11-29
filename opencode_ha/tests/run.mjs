import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const here=path.dirname(fileURLToPath(import.meta.url));
const tests=[
  'store.mjs','messages.mjs','search.mjs','models.mjs','chat.mjs','gateway.mjs','e2e.mjs','fresh.mjs','markdown.mjs','image-proxy.mjs',
  'catalog.mjs','contrast.mjs','controls.mjs','ingress-session.mjs','preferences.mjs','renderer.mjs','swipe.mjs','transport-auth.mjs','viewport.mjs'
];
let failed=0;
for(const test of tests){
  process.stdout.write('\n▶ '+test+'\n');
  const result=spawnSync(process.execPath,[path.join(here,test)],{stdio:'inherit'});
  if(result.status!==0)failed++;
}
if(failed){console.error('\n'+failed+' test(s) failed.');process.exit(1);}
console.log('\nAll tests passed.');
