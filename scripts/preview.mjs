// Local preview: the real gateway modules with a simulated AI provider and
// demo data. No key, no network, no Home Assistant.
//
//   node scripts/preview.mjs
//   open http://127.0.0.1:4199/mobile/
//
// The demo archive lives in a temporary directory and is removed on exit.

import http from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createStore} from '../opencode_ha/store.mjs';
import {createMessages} from '../opencode_ha/messages.mjs';
import {createMedia} from '../opencode_ha/media.mjs';
import {createSearch} from '../opencode_ha/search.mjs';
import {createChatService} from '../opencode_ha/chat.mjs';
import {createApplication} from '../opencode_ha/application.mjs';

const root=fileURLToPath(new URL('../opencode_ha/mobile/',import.meta.url));
const port=Number(process.env.PREVIEW_PORT||4199);
const tmp=await mkdtemp('/tmp/opencode-ha-preview-');

const model={key:'mock/vision',providerID:'mock',modelID:'vision',providerName:'OpenCode Go',name:'DeepSeek V4.1 Flash',kind:'compatible',baseURL:'http://127.0.0.1:4198/v1',apiKey:'test',image:true,context:128000,output:16384,tools:true};

const ai=http.createServer(async(req,res)=>{
  for await(const chunk of req){void chunk;}
  res.writeHead(200,{'Content-Type':'text/event-stream'});
  const chunks=['La bolletta è del ', 'mercato libero. ', 'La voce più alta è il costo dell’energia.\n\n','Confronta il prezzo al kWh con l’offerta attuale: è il dato che conta.'];
  for(const text of chunks)res.write('data: '+JSON.stringify({id:'x',object:'chat.completion.chunk',created:0,model:'vision',choices:[{index:0,delta:{content:text},finish_reason:null}]})+'\n\n');
  res.write('data: '+JSON.stringify({id:'x',object:'chat.completion.chunk',created:0,model:'vision',choices:[{index:0,delta:{},finish_reason:'stop'}]})+'\n\n');
  res.write('data: [DONE]\n\n');res.end();
});
await new Promise(resolve=>ai.listen(4198,'127.0.0.1',resolve));

const store=await createStore({data:tmp,adminIDs:['preview']});
const messages=await createMessages({data:tmp});
const media=await createMedia({data:tmp,store});
const search=createSearch({web_search_provider:'tavily',web_search_api_key:'test'});
const models={get:key=>key===model.key?model:null,defaultModel:model.key,all:[model],public:()=>({providers:{all:[{id:'mock',name:'OpenCode Go',models:{vision:{name:'DeepSeek V4.1 Flash',image:true,tools:true},text:{name:'GLM 5.3',image:false,tools:true}}}],connected:['mock']},agents:[],model:model.key})};
const chat=createChatService({models,store,messages,media,search});
const chart=await readFile(new URL('./assets/consumi.jpg',import.meta.url));
const app=createApplication({store,messages,media,chat,search,version:'0.7.1',imageProxy:{get:async()=>({type:'image/jpeg',bytes:chart})}});

const user=await store.identify({id:'preview',name:'Maurizio'});

const bill=await store.createChat(user);
await store.updateChat(user,bill.id,{title:'Bolletta della luce',preview:'La voce più alta è il costo dell’energia…'});
const photo=await media.save({user,chatID:bill.id,mime:'image/jpeg',bytes:await readFile(new URL('./assets/bolletta.jpg',import.meta.url)),filename:'bolletta.jpg'});
const now=Date.now();
await messages.append(bill.id,{info:{id:'msg-b1',sessionID:bill.id,role:'user',authorID:user.id,authorName:user.name,model:model.key,time:{created:now-900000}},parts:[{id:'p-b1',type:'text',text:'Mi spieghi questa bolletta? Quale voce pesa di più?'},{id:'p-b2',type:'file',mime:'image/jpeg',filename:'bolletta.jpg',mediaID:photo.id,url:photo.url,bytes:photo.bytes}]});
await messages.append(bill.id,{info:{id:'msg-b2',sessionID:bill.id,role:'assistant',model:model.key,time:{created:now-890000,completed:now-880000},sources:[{title:'Come leggere la bolletta della luce',url:'https://example.test/bolletta',snippet:'Le voci di spesa e il prezzo al kWh'}],images:[{url:'https://example.test/bolletta.jpg',title:'Esempio di bolletta'}]},parts:[{id:'p-b3',messageID:'msg-b2',sessionID:bill.id,type:'text',text:'## Le voci principali\n\n| Voce | Peso |\n|---|---|\n| Energia | 62% |\n| Reti e oneri | 24% |\n| Imposte | 14% |\n\nIl costo dell’**energia** è la voce che pesa di più.\n\n- Confronta il prezzo al kWh, non il totale\n- Controlla se la tariffa è monoraria o bioraria\n- Verifica la data di scadenza del contratto\n\n[Guida alla lettura della bolletta](https://example.test/bolletta) — utile per i termini.'}]});
await messages.append(bill.id,{info:{id:'msg-b3',sessionID:bill.id,role:'user',authorID:user.id,authorName:user.name,model:model.key,time:{created:now-88000}},parts:[{id:'p-b4',type:'text',text:'E il prezzo al kWh è nella media?'}]});
await messages.append(bill.id,{info:{id:'msg-b4',sessionID:bill.id,role:'assistant',model:model.key,time:{created:now-87000,completed:now-86000}},parts:[{id:'p-b5',messageID:'msg-b4',sessionID:bill.id,type:'text',text:'Il prezzo che vedo è **0,145 €/kWh** sulla componente energia. Per un contratto a prezzo fisso del mercato libero è nella parte bassa della fascia, ma il confronto va fatto con la tua zona e con la data di scadenza: un prezzo bloccato basso oggi può costare più caro tra dodici mesi.'}]});

const mqtt=await store.createChat(user);
await store.updateChat(user,mqtt.id,{title:'Mosquitto e Tasmota',preview:'Ecco i passaggi per collegare il sensore…'});
await messages.append(mqtt.id,{info:{id:'msg-m1',sessionID:mqtt.id,role:'user',authorID:user.id,authorName:user.name,model:model.key,time:{created:now-7200000}},parts:[{id:'p-m1',type:'text',text:'Come collego un sensore Tasmota a Mosquitto?'}]});
await messages.append(mqtt.id,{info:{id:'msg-m2',sessionID:mqtt.id,role:'assistant',model:model.key,time:{created:now-7190000,completed:now-7180000}},parts:[{id:'p-m2',messageID:'msg-m2',sessionID:mqtt.id,type:'text',text:'Serve un utente MQTT dedicato e il broker raggiungibile sulla rete locale.\n\n1. Crea l’utente nel broker\n2. Imposta host, porta, utente e password nel sensore\n3. Verifica il topic con `mosquitto_sub`\n\n```bash\nmosquitto_sub -h 192.168.1.10 -u tasmota -P segreto -t "tele/+/STATE"\n```'}]});

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  try{
    if(url.pathname.startsWith('/mobile/api/'))return await app.handle(req,res,url,user);
    const file=url.pathname==='/mobile/'?'index.html':url.pathname.startsWith('/mobile/')?url.pathname.slice(8):'';
    if(!file)throw Object.assign(Error('not found'),{status:404});
    let content=await readFile(path.join(root,file));
    if(file==='index.html')content=Buffer.from(content.toString().replace('<head>','<head><base href="/mobile/">'));
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(content);
  }catch(error){if(!res.headersSent){res.writeHead(error.status||404);res.end('Non trovato');}}
});
server.listen(port,'127.0.0.1',()=>console.log('Anteprima su http://127.0.0.1:'+port+'/mobile/'));

for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{
  server.close();ai.close();
  await rm(tmp,{recursive:true,force:true});
  process.exit(0);
});
