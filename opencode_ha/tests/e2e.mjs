import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {createGateway} from '../gateway.mjs';

const tmp=await mkdtemp('/tmp/oc05-e2e-');
const ai=http.createServer(async(req,res)=>{
  let body='';for await(const chunk of req)body+=chunk;
  res.writeHead(200,{'Content-Type':'text/event-stream'});
  for(const text of ['Risposta ', 'di prova.']){
    res.write('data: '+JSON.stringify({id:'x',object:'chat.completion.chunk',created:0,model:'vision',choices:[{index:0,delta:{content:text},finish_reason:null}]})+'\n\n');
  }
  res.write('data: '+JSON.stringify({id:'x',object:'chat.completion.chunk',created:0,model:'vision',choices:[{index:0,delta:{},finish_reason:'stop'}]})+'\n\n');
  res.write('data: [DONE]\n\n');res.end();
});
await new Promise(resolve=>ai.listen(0,'127.0.0.1',resolve));
let gateway,origin;
try{
  gateway=await createGateway({
    options:{admin_user_ids:['admin'],installation_action:'ask',default_model:'mock/vision',allowed_models:['mock/vision'],web_search_provider:'none',providers:[{id:'mock',name:'Mock',type:'custom',api_key:'test',base_url:'http://127.0.0.1:'+ai.address().port+'/v1',models:[{id:'vision',name:'Vision',image_input:true},{id:'text',name:'Text'}]}]},
    data:tmp,test:true,supervisor:'127.0.0.1'
  });
  await new Promise(resolve=>gateway.server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+gateway.server.address().port;
  const headers={'X-Remote-User-Id':'admin','X-Ingress-Path':'/api/hassio_ingress/test'};
  const json=async(route,body)=>{const response=await fetch(origin+'/mobile/api'+route,{method:body===undefined?'GET':'POST',headers:{...headers,...(body===undefined?{}:{'Content-Type':'application/json',Origin:origin})},body:body===undefined?undefined:JSON.stringify(body)});return {status:response.status,data:await response.json()};};
  const assistant=await json('/projects/default/assistant');
  assert.equal(assistant.status,200);assert.equal(assistant.data.providers.all.length,1);assert.equal(assistant.data.providers.all[0].models.vision.image,true);assert.equal(assistant.data.providers.all[0].models.text,undefined,'allowed_models hides the other model');
  const chat=(await json('/projects/default/chats',{})).data;
  const sent=await json('/projects/default/chats/'+chat.id+'/send',{model:{providerID:'mock',modelID:'vision'},parts:[{type:'text',text:'Ciao'}]});
  assert.equal(sent.status,200);
  let rows=[];
  for(let attempt=0;attempt<50;attempt++){
    rows=(await json('/projects/default/chats/'+chat.id+'/messages')).data.messages;
    if(rows.some(row=>row.info.role==='assistant'))break;
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.equal(rows.length,2);assert.equal(rows[1].info.role,'assistant');assert.equal(rows[1].parts[0].text,'Risposta di prova.');
  console.log('PASS: end-to-end gateway with configured provider, allowed model filter, SSE chat persistence');
}finally{
  if(gateway)await gateway.close();
  await new Promise(resolve=>ai.close(resolve));
  await rm(tmp,{recursive:true,force:true});
}
