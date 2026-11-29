import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,stat,rm} from 'node:fs/promises';
import path from 'node:path';
import {prepareFresh} from '../fresh.mjs';

const root=await mkdtemp('/tmp/oc05-fresh-');
const exists=async file=>{try{await stat(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
async function seed(){
  await mkdir(path.join(root,'data','ui-v04'),{recursive:true});await writeFile(path.join(root,'data','ui-v04','state.json'),'old');
  await mkdir(path.join(root,'data','workers','project-1'),{recursive:true});await writeFile(path.join(root,'data','workers','project-1','x'),'x');
  await mkdir(path.join(root,'data','chats'),{recursive:true});await writeFile(path.join(root,'data','chats','a.jsonl'),'a');
  await mkdir(path.join(root,'workspace','project-1'),{recursive:true});await writeFile(path.join(root,'workspace','project-1','f'),'f');
}
try{
  await seed();
  await prepareFresh({installation_action:'fresh_0_5_0'},{data:path.join(root,'data'),workspace:path.join(root,'workspace'),backup:path.join(root,'share-backup')});
  assert.ok(await exists(path.join(root,'data','backups','fresh-0.5.0','ui-v04','state.json')));
  assert.ok(await exists(path.join(root,'data','backups','fresh-0.5.0','workers','project-1','x')));
  assert.ok(await exists(path.join(root,'share-backup','workspaces','project-1','f')));
  assert.ok(await exists(path.join(root,'data','fresh-0.5.0-complete')));
  assert.ok(await exists(path.join(root,'data','ui-v05')));assert.ok(await exists(path.join(root,'data','ui-v05','chats')));assert.ok(await exists(path.join(root,'data','ui-v05','media')));
  await prepareFresh({installation_action:'fresh_0_5_0'},{data:path.join(root,'data'),workspace:path.join(root,'workspace'),backup:path.join(root,'share-backup')});

  await seed();await rm(path.join(root,'data','backups'),{recursive:true,force:true});await rm(path.join(root,'data','fresh-0.5.0-complete'));
  await prepareFresh({installation_action:'fresh_0_5_0_no_backup'},{data:path.join(root,'data'),workspace:path.join(root,'workspace'),backup:path.join(root,'share-backup')});
  assert.equal(await exists(path.join(root,'data','ui-v04')),false);assert.equal(await exists(path.join(root,'data','workers')),false);assert.equal(await exists(path.join(root,'workspace')),false);

  await mkdir(path.join(root,'data','ui-v04'),{recursive:true});await prepareFresh({installation_action:'fresh_0_4_7_no_backup'},{data:path.join(root,'data'),workspace:path.join(root,'workspace'),backup:path.join(root,'share-backup')});
  assert.ok(await exists(path.join(root,'data','ui-v04')),'old modes are a no-op for 0.5.0');
  console.log('PASS: 0.5.0 backup rename, idempotence, no-backup deletion, old modes ignored');
}finally{await rm(root,{recursive:true,force:true});}
