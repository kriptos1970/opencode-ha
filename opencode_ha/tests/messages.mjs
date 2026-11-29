import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {createMessages} from '../messages.mjs';

const tmp=await mkdtemp('/tmp/oc05-messages-');
try{
  const messages=await createMessages({data:tmp});
  for(let index=0;index<5;index++)await messages.append('chat-demo',{info:{id:'m'+index,role:index%2?'assistant':'user'},parts:[{type:'text',text:'testo '+index}]});
  let page=await messages.list('chat-demo',{limit:2});
  assert.deepEqual(page.messages.map(row=>row.info.id),['m3','m4']);assert.equal(page.hasMore,true);
  page=await messages.list('chat-demo',{limit:2,before:'m3'});
  assert.deepEqual(page.messages.map(row=>row.info.id),['m1','m2']);assert.equal(page.hasMore,true);
  page=await messages.list('chat-demo',{limit:10,before:'m1'});
  assert.deepEqual(page.messages.map(row=>row.info.id),['m0']);assert.equal(page.hasMore,false);
  assert.equal(await messages.count('chat-demo'),5);
  await messages.remove('chat-demo');
  assert.equal(await messages.exists('chat-demo'),false);
  console.log('PASS: append-only messages, pagination from the end, deletion');
}finally{await rm(tmp,{recursive:true,force:true});}
