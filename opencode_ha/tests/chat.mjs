import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {createStore} from '../store.mjs';
import {createMessages} from '../messages.mjs';
import {createMedia} from '../media.mjs';
import {createChatService} from '../chat.mjs';

const PNG='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const chunk=(delta,finish=null)=>({id:'x',object:'chat.completion.chunk',created:0,model:'mock',choices:[{index:0,delta,finish_reason:finish}]});
function sse(res,parts){if(res.destroyed||res.writableEnded)return;res.writeHead(200,{'Content-Type':'text/event-stream'});for(const part of parts)res.write('data: '+JSON.stringify(part)+'\n\n');res.write('data: [DONE]\n\n');res.end();}
async function mock(handler){
  const server=http.createServer(async(req,res)=>{let body='';for await(const raw of req)body+=raw;await handler({req,res,body:body?JSON.parse(body):null});});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {server,url:'http://127.0.0.1:'+server.address().port+'/v1'};
}
const tmp=await mkdtemp('/tmp/oc05-chat-');
const services={search:{enabled:false,info:()=>({provider:'none',enabled:false,reason:''}),search:async()=>({results:[]})}};
try{
  const store=await createStore({data:tmp,adminIDs:['admin']});
  const messages=await createMessages({data:tmp});
  const media=await createMedia({data:tmp,store});
  const user=await store.identify({id:'admin',name:'Admin'});

  async function service(model,{search=services.search}={}){
    const models={get:key=>key===model.key?model:null,defaultModel:model.key,all:[model],public:()=>({providers:{all:[{id:model.providerID,name:'Mock',models:{[model.modelID]:{name:model.name,image:model.image}}}],connected:[model.providerID]},agents:[],model:model.key})};
    return {chat:createChatService({models,store,messages,media,search}),model};
  }
  let systemPrompt='';
  const textMock=await mock(({res,body})=>{systemPrompt=(body.messages||[]).find(item=>item.role==='system')?.content||''; sse(res,[chunk({content:'Ciao '}),chunk({content:'mondo'}),chunk({},'stop')]);});
  try{
    const {chat,model}=await service({key:'mock/fast',providerID:'mock',modelID:'fast',providerName:'Mock',name:'Fast',kind:'compatible',baseURL:textMock.url,apiKey:'test',image:true,context:128000,output:16384,tools:true});
    const row=await store.createChat(user),events=[];
    const done=new Promise(resolve=>{chat.start({user,chat:row,input:{parts:[{type:'text',text:'Ciao'}],model:model.key},onEvent:event=>{events.push(event);if(event.type==='session.idle')resolve();}}).catch(resolve);});
    await Promise.race([done,new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout testo')),5000))]);
    assert.match(systemPrompt,/non chiamare web_search per ogni domanda/);
    assert.match(systemPrompt,/chiedi prima se desidera una ricerca web/);
    const rows=await messages.all(row.id);
    assert.deepEqual(rows.map(item=>item.info.role),['user','assistant']);assert.equal(rows[1].parts[0].text,'Ciao mondo');
    assert.equal((await store.chat(user,row.id)).title,'Ciao');
    assert.ok(events.some(event=>event.type==='message.part.delta'));
    const defaultRow=await store.createChat(user);
    await new Promise(resolve=>{chat.start({user,chat:defaultRow,input:{parts:[{type:'text',text:'Senza modello'}]},onEvent:event=>{if(event.type==='session.idle')resolve();}}).catch(resolve);});
    const defaultRows=await messages.all(defaultRow.id);
    assert.equal(defaultRows.length,2);assert.equal(defaultRows[1].info.role,'assistant');
  }finally{textMock.server.close();}

  let captured=null;
  const imageMock=await mock(({res,body})=>{captured=body;sse(res,[chunk({content:'È un pixel.'}),chunk({},'stop')]);});
  try{
    const {chat,model}=await service({key:'mock/vision',providerID:'mock',modelID:'vision',providerName:'Mock',name:'Vision',kind:'compatible',baseURL:imageMock.url,apiKey:'test',image:true,context:128000,output:16384,tools:true});
    const row=await store.createChat(user);
    await new Promise(resolve=>{chat.start({user,chat:row,input:{parts:[{type:'text',text:'Che cos’è?'},{type:'file',mime:'image/png',filename:'pixel.png',url:'data:image/png;base64,'+PNG}],model:model.key},onEvent:event=>{if(event.type==='session.idle')resolve();}}).catch(resolve);});
    const content=captured.messages.find(item=>item.role==='user').content;
    assert.ok(content.some(part=>part.type==='image_url'&&part.image_url.url.startsWith('data:image/png;base64,')));
    assert.equal((await store.state.chats[row.id]).title,'Che cos’è?');
  }finally{imageMock.server.close();}

  let calls=0,toolBody=null;
  const toolMock=await mock(({res,body})=>{
    calls++;if(calls===1)toolBody=body;
    if(calls===1)sse(res,[chunk({tool_calls:[{index:0,id:'call_1',type:'function',function:{name:'web_search',arguments:'{"query":"prezzo latte"}'}}]}),chunk({},'tool_calls')]);
    else sse(res,[chunk({content:'Circa 1,50 €.'}),chunk({},'stop')]);
  });
  try{
    const search={enabled:true,info:()=>({provider:'mock',enabled:true,reason:''}),search:async()=>({results:[{title:'Latte',url:'https://example.test/latte',snippet:'1,50 €'}],images:[{url:'https://example.test/latte.jpg',title:'Latte',source:'https://example.test/latte'}]})};
    const {chat,model}=await service({key:'mock/tools',providerID:'mock',modelID:'tools',providerName:'Mock',name:'Tools',kind:'compatible',baseURL:toolMock.url,apiKey:'test',image:true,context:128000,output:16384,tools:true},{search});
    const row=await store.createChat(user),events=[];
    await new Promise(resolve=>{chat.start({user,chat:row,input:{parts:[{type:'text',text:'Quanto costa?'}],model:model.key,web:true},onEvent:event=>{events.push(event);if(event.type==='session.idle')resolve();}}).catch(resolve);});
    const rows=await messages.all(row.id);
    assert.equal(calls,2,'the model calls the search tool once and then answers');
    assert.match(toolBody.tools[0].function.description,/solo quando la risposta dipende da informazioni aggiornate/);
    assert.equal(rows.at(-1).info.sources[0].url,'https://example.test/latte');assert.equal(rows.at(-1).info.images[0].url,'https://example.test/latte.jpg');
    assert.equal(rows.at(-1).parts[0].text,'Circa 1,50 €.');
    assert.ok(events.some(event=>event.type==='chat.search'&&event.properties.state==='done'));
  }finally{toolMock.server.close();}

  {
    const {chat,model}=await service({key:'mock/textonly',providerID:'mock',modelID:'textonly',providerName:'Mock',name:'Text',kind:'compatible',baseURL:textMock.url,apiKey:'test',image:false,context:128000,output:16384,tools:true});
    const row=await store.createChat(user);
    await assert.rejects(()=>chat.start({user,chat:row,input:{parts:[{type:'file',mime:'image/png',filename:'pixel.png',url:'data:image/png;base64,'+PNG}],model:model.key}}),/non legge le immagini/);
  }

  const slowMock=await mock(({res})=>{res.writeHead(200,{'Content-Type':'text/event-stream'});setTimeout(()=>sse(res,[chunk({content:'tardi'}),chunk({},'stop')]),300);});
  try{
    const {chat,model}=await service({key:'mock/slow',providerID:'mock',modelID:'slow',providerName:'Mock',name:'Slow',kind:'compatible',baseURL:slowMock.url,apiKey:'test',image:true,context:128000,output:16384,tools:true});
    const row=await store.createChat(user);
    const done=new Promise(resolve=>{chat.start({user,chat:row,input:{parts:[{type:'text',text:'aspetta'}],model:model.key},onEvent:event=>{if(event.type==='session.idle')resolve();}}).catch(resolve);});
    await new Promise(resolve=>setTimeout(resolve,30));
    assert.equal(chat.abort(row.id,user.id),true);
    await Promise.race([done,new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout abort')),5000))]);
    assert.equal(chat.busy(row.id),false);
  }finally{slowMock.server.close();}

  console.log('PASS: streaming, title, vision payload, web tool loop, sources and images, vision guard, abort');
}finally{await rm(tmp,{recursive:true,force:true});}
