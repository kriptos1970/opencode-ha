import http from 'node:http';
import {readFile,chmod,stat,mkdir} from 'node:fs/promises';
import {createStore} from './store.mjs';
import {createMessages} from './messages.mjs';
import {createMedia} from './media.mjs';
import {createSearch} from './search.mjs';
import {createModels} from './models.mjs';
import {createChatService} from './chat.mjs';
import {createApplication} from './application.mjs';
import {createImageProxy} from './image-proxy.mjs';
import {prepareFresh} from './fresh.mjs';

export function ingressIdentity(req,{supervisor='172.30.32.2'}={}){
  const address=req.socket.remoteAddress?.replace(/^::ffff:/,'');
  if(address!==supervisor)return null;
  const id=req.headers['x-remote-user-id'];
  if(typeof id!=='string'||!id.trim()||id.length>200)return null;
  return {id,name:req.headers['x-remote-user-display-name']||req.headers['x-remote-user-name']||'Utente Home Assistant'};
}
async function exists(file){try{await stat(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}

export async function createGateway({options,data='/data',store,messages,media,chat,search,models,imageProxy,supervisor='172.30.32.2',test=false,log=console}={}){
  if(!test){
    await chmod(data,0o711);
    await chmod(data+'/options.json',0o600).catch(error=>{if(error.code!=='ENOENT')throw error;});
    await prepareFresh(options,{data});
    const hasOld=await exists(data+'/ui-v04/state.json')||await exists(data+'/workers');
    const hasNew=await exists(data+'/ui-v05/state.json');
    if(!hasNew&&hasOld&&!['fresh_0_5_0','fresh_0_5_0_no_backup'].includes(options.installation_action))
      throw Error('Prima di aggiornare alla 0.5.x scegli installation_action fresh_0_5_0 (con backup) o fresh_0_5_0_no_backup. I dati della 0.4.x non vengono letti da questa versione.');
  }
  const storeData=data+'/ui-v05';
  await mkdir(storeData,{recursive:true,mode:0o700});
  store||=await createStore({data:storeData,adminIDs:options.admin_user_ids||[]});
  messages||=await createMessages({data:storeData});
  media||=await createMedia({data:storeData,store});
  search||=createSearch(options);
  models||=await createModels({options,data:storeData,log});
  chat||=createChatService({models,store,messages,media,search,maxConcurrent:options.max_concurrent_requests||1});
  imageProxy||=await createImageProxy({data:storeData});
  const app=createApplication({store,messages,media,chat,search,imageProxy,version:'0.7.1'});
  const names=['index.html','app.js','transport.js','session.js','view.js','images.js','style.css','viewport.js','controls.js','preferences.js','swipe.js'];
  const assets=new Map(await Promise.all(names.map(async name=>[name,await readFile(new URL('./mobile/'+name,import.meta.url))])));
  const server=http.createServer(async(req,res)=>{
    try{
      const identity=ingressIdentity(req,{supervisor});
      if(!identity){res.writeHead(403);res.end('Apri OpenCode da Home Assistant.');return;}
      const user=await store.identify(identity);
      res.setHeader('X-OpenCode-User',user.id);
      if(!['GET','HEAD'].includes(req.method)&&req.headers['x-opencode-expected-user']&&req.headers['x-opencode-expected-user']!==user.id){
        res.writeHead(409,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Utente cambiato. Riapri l’app.'}));return;
      }
      const url=new URL(req.url,'http://localhost'),base=req.headers['x-ingress-path'];
      // A Supervisor-owned path only. Never trust Host or forwarded headers.
      if(typeof base!=='string'||!/^\/api\/hassio_ingress\/[A-Za-z0-9_-]+\/?$/.test(base)){res.writeHead(403);res.end('Sessione Home Assistant non disponibile.');return;}
      if(!['GET','HEAD'].includes(req.method)){
        let origin;
        try{origin=new URL(req.headers.origin);}catch{}
        if(!origin||origin.host!==req.headers.host||!['http:','https:'].includes(origin.protocol)){res.writeHead(403,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Richiesta non autorizzata.'}));return;}
      }
      if(url.pathname.startsWith('/mobile/api/')){await app.handle(req,res,url,user);return;}
      if(url.pathname==='/'||url.pathname==='/mobile'){
        res.writeHead(302,{Location:base.replace(/\/$/,'')+'/mobile/','Cache-Control':'no-store'});res.end();return;
      }
      const file=url.pathname==='/mobile/'?'index.html':url.pathname.startsWith('/mobile/')?url.pathname.slice(8):'';
      if(!['GET','HEAD'].includes(req.method)||!assets.has(file)){res.writeHead(404);res.end('Pagina non disponibile.');return;}
      let content=assets.get(file);
      if(file==='index.html')content=Buffer.from(content.toString().replace('<head>','<head><base href="'+base.replace(/\/$/,'')+'/mobile/">'));
      const type=file.endsWith('.js')?'text/javascript; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8';
      res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'"});
      res.end(req.method==='HEAD'?undefined:content);
    }catch(error){
      if(!res.headersSent){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:error.status?error.message:'Il servizio non è disponibile. Contatta chi gestisce l’app.'}));}
      else res.end();
    }
  });
  server.on('upgrade',(req,socket)=>socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'));
  return {server,store,messages,media,chat,search,models,imageProxy,app,async close(){app.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await store.save();}};
}

if(process.argv[1]===new URL(import.meta.url).pathname){
  const options=JSON.parse(await readFile('/data/options.json','utf8'));
  const gateway=await createGateway({options});
  gateway.server.listen(4096,'0.0.0.0',()=>console.log('OpenCode HA 0.7.1: assistente pronto'));
  for(const signal of ['SIGTERM','SIGINT'])process.on(signal,async()=>{await gateway.close();process.exit(0);});
}
