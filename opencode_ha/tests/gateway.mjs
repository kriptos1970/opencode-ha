import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {createGateway} from '../gateway.mjs';

const PNG='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const tmp=await mkdtemp('/tmp/oc05-gateway-');
const fakeChat={
  publicModels:()=>({providers:{all:[{id:'mock',name:'Mock',models:{fast:{name:'Fast',image:true}}}],connected:['mock']},agents:[],model:'mock/fast',web:{provider:'none',enabled:false,reason:'Ricerca web non configurata.'}}),
  start:async({chat})=>({ok:true,chatID:chat.id}),
  abort:()=>true,busy:()=>false,status:()=>({type:'idle'}),stats:()=>({requests:0,errors:0,active:0})
};
let gateway,origin;
try{
  gateway=await createGateway({options:{admin_user_ids:['admin'],installation_action:'ask',web_search_provider:'none'},data:tmp,test:true,supervisor:'127.0.0.1',chat:fakeChat,imageProxy:{get:async()=>({type:'image/png',bytes:Buffer.from(PNG,'base64')})}});
  await new Promise(resolve=>gateway.server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+gateway.server.address().port;
  async function call(user,route,body,method='GET',headers={}){
    const options={method,headers:{'X-Remote-User-Id':user,'X-Remote-User-Display-Name':user,'X-Ingress-Path':'/api/hassio_ingress/test',...(body===undefined?{}:{'Content-Type':'application/json'}),...(method==='GET'?{}:{Origin:origin}),...headers}};
    if(body!==undefined)options.body=JSON.stringify(body);
    const response=await fetch(origin+'/mobile/api'+route,options);
    let data=null;try{data=await response.json();}catch{}
    return {status:response.status,data,headers:response.headers};
  }
  assert.equal((await fetch(origin+'/mobile/api/bootstrap')).status,403,'direct requests without Supervisor identity are rejected');
  let response=await call('admin','/bootstrap');
  assert.equal(response.status,200);assert.equal(response.data.user.admin,true);assert.equal(response.data.user.enabled,true);
  assert.equal(response.data.projects.length,1);assert.equal(response.data.projects[0].id,'default');assert.equal(response.data.web.enabled,false);
  response=await call('alice','/bootstrap');assert.equal(response.data.user.enabled,false);
  assert.equal((await call('alice','/chats')).status,403);
  assert.equal((await call('admin','/admin/users/alice',{enabled:true},'PATCH')).status,200);
  await call('alice','/bootstrap');
  const created=await call('alice','/projects/default/chats',{},'POST');assert.equal(created.status,201);assert.equal(created.data.projectID,'default');
  assert.equal((await call('alice','/projects/default/chats/'+created.data.id)).status,404,'GET on a chat is not a route');
  assert.equal((await call('alice','/projects/default/chats/'+created.data.id+'/send',{model:'mock/fast',parts:[{type:'text',text:'ciao'}]},'POST')).status,200);
  assert.equal((await call('alice','/projects/default/chats/'+created.data.id+'/messages')).status,200);
  assert.equal((await call('admin','/projects/default/chats/'+created.data.id+'/messages')).status,404,'another user cannot read the chat');
  assert.equal((await call('alice','/projects/default/chats/'+created.data.id+'/send',{model:'mock/fast',parts:[{type:'text',text:'ciao'}]},'POST',{'X-OpenCode-Expected-User':'admin'})).status,409,'stale tab cannot act as another user');
  assert.equal((await call('alice','/projects/default/chats/'+created.data.id,{trashed:true},'PATCH')).status,200);
  assert.equal((await call('alice','/projects/default/chats/'+created.data.id,{title:'Rinominata'},'PATCH')).status,200);
  assert.equal((await call('alice','/trash/empty',{chatIDs:[created.data.id]},'POST')).data.deleted,1);
  assert.equal((await call('alice','/projects/default/chats/'+created.data.id+'/messages')).status,404);
  assert.equal((await call('admin','/admin/performance')).status,200);
  assert.equal((await call('alice','/admin/performance')).status,403);

  const adminUser=await gateway.store.identify({id:'admin',name:'Admin'});
  const chatRow=await gateway.store.createChat(adminUser);
  const saved=await gateway.media.save({user:adminUser,chatID:chatRow.id,mime:'image/png',bytes:Buffer.from(PNG,'base64'),filename:'pixel.png'});
  let mediaResponse=await fetch(origin+'/mobile/api/media/'+saved.id,{headers:{'X-Remote-User-Id':'admin','X-Ingress-Path':'/api/hassio_ingress/test'}});
  assert.equal(mediaResponse.status,200);assert.equal(mediaResponse.headers.get('content-type'),'image/png');assert.equal((await mediaResponse.arrayBuffer()).byteLength,70);
  mediaResponse=await fetch(origin+'/mobile/api/media/'+saved.id,{headers:{'X-Remote-User-Id':'alice','X-Ingress-Path':'/api/hassio_ingress/test'}});
  assert.equal(mediaResponse.status,404,'media is private to its owner');
  const proxied=await fetch(origin+'/mobile/api/image?url='+encodeURIComponent('https://example.test/x.png'),{headers:{'X-Remote-User-Id':'admin','X-Ingress-Path':'/api/hassio_ingress/test'}});
  assert.equal(proxied.status,200);assert.equal(proxied.headers.get('content-type'),'image/png');
  assert.equal((await fetch(origin+'/mobile/api/image',{headers:{'X-Remote-User-Id':'admin','X-Ingress-Path':'/api/hassio_ingress/test'}})).status,400);

  const abort=new AbortController();
  const events=await fetch(origin+'/mobile/api/projects/default/events',{headers:{'X-Remote-User-Id':'admin','X-Ingress-Path':'/api/hassio_ingress/test'},signal:abort.signal});
  assert.equal(events.status,200);const reader=events.body.getReader();const first=await reader.read();
  assert.match(Buffer.from(first.value).toString(),/server\.connected/);abort.abort();await reader.cancel().catch(()=>{});

  console.log('PASS: Supervisor identity, admission, private chats, mutations, trash, admin, private media, SSE');
}finally{
  if(gateway)await gateway.close();
  await rm(tmp,{recursive:true,force:true});
}
