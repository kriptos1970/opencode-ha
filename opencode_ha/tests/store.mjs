import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {createStore} from '../store.mjs';

const tmp=await mkdtemp('/tmp/oc05-store-');
try{
  const store=await createStore({data:tmp,adminIDs:['admin']});
  const admin=await store.identify({id:'admin',name:'Admin'});
  const alice=await store.identify({id:'alice',name:'Alice'});
  assert.equal(admin.admin,true);assert.equal(admin.enabled,true);
  assert.equal(alice.enabled,false);assert.equal(store.listChats(alice).length,0);
  await store.setEnabled(admin,'alice',true);
  const alice2=await store.identify({id:'alice',name:'Alice'});assert.equal(alice2.enabled,true);
  const chat=await store.createChat(alice2);
  assert.equal(chat.projectID,'default');assert.equal(chat.ownerID,'alice');
  assert.equal((await store.listChats(alice2)).length,1);
  assert.throws(()=>store.chat(admin,chat.id),/non disponibile/);
  await store.updateChat(alice2,chat.id,{title:'Foto della pianta',preview:'Una pianta'});
  assert.equal((await store.chat(alice2,chat.id)).title,'Foto della pianta');
  await store.updateChat(alice2,chat.id,{trashed:true});
  assert.ok((await store.chat(alice2,chat.id)).trashedAt);
  await store.updateChat(alice2,chat.id,{trashed:false});
  assert.equal((await store.chat(alice2,chat.id)).trashedAt,null);
  await store.addMedia({id:'m1',chatID:chat.id,ownerID:'alice',mime:'image/png',bytes:10,filename:'x.png',created:1});
  assert.ok(store.media(alice2,'m1'));assert.equal(store.media(admin,'m1'),null);
  await assert.rejects(()=>store.setEnabled(admin,'admin',false),/amministratori/);
  await store.removeChat(alice2,chat.id);
  assert.equal((await store.listChats(alice2)).length,0);
  assert.equal(store.state.media.m1,undefined,'media metadata is removed with the chat');
  assert.throws(()=>store.users(alice2),/amministratore/);
  console.log('PASS: private chats, admin admission, ownership, trash, media isolation, no projects');
}finally{await rm(tmp,{recursive:true,force:true});}
