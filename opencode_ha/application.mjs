import {problem} from './store.mjs';

const DEFAULT_PROJECT={id:'default',name:'Personale',personal:true,owned:true,archived:false,shared:false,ownerName:''};

export function createApplication({store,messages,media,chat,search,imageProxy,version='0.7.0',startedAt=Date.now()}){
  const clients=new Set();
  const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
  function send(client,event){try{client.res.write('data: '+JSON.stringify(event)+'\n\n');}catch{clients.delete(client);try{client.res.end();}catch{}}}
  function announce(userID,event){for(const client of [...clients])if(client.userID===userID)send(client,event);}
  function refreshAccess(){
    for(const client of [...clients]){
      const user=store.state.users[client.userID];
      if(!user?.enabled){send(client,{type:'gateway.access',properties:{disabled:true}});try{client.res.end();}catch{}clients.delete(client);}
    }
  }
  async function body(req){
    let text='';
    for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>12*1024*1024)throw problem(413,'La richiesta è troppo grande. Riduci le foto e riprova.');}
    try{return JSON.parse(text||'{}');}catch{throw problem(400,'Richiesta non valida.');}
  }
  function project(user,id){
    if(id!=='default')throw problem(404,'Funzione non disponibile.');
    if(!store.enabled(user))throw problem(403,'Accesso in attesa di autorizzazione.');
    return {...DEFAULT_PROJECT,ownerName:user.name};
  }
  async function purge(user,id){
    const row=store.chat(user,id);
    if(!row.trashedAt)throw problem(409,'Sposta prima la chat nel cestino.');
    if(chat.busy(id))throw problem(409,'Attendi la fine della risposta prima di eliminare la chat.');
    await messages.remove(id);await media.removeChat(id);await store.removeChat(user,id);
    announce(user.id,{type:'chat.deleted',properties:{chatID:id}});
    announce(user.id,{type:'project.updated',properties:{}});
  }
  async function dispatch(req,res,url,user){
    const route=url.pathname.slice('/mobile/api'.length);
    try{
      if(route==='/bootstrap')return json(res,200,{user:{id:user.id,name:user.name,admin:user.admin,enabled:user.enabled},projects:user.enabled?[{...DEFAULT_PROJECT,ownerName:user.name}]:[],version,features:{permissions:false,questions:false,moveSession:false},server:'Home Assistant',remembered:true,web:search.info()});
      if(!user.enabled)throw problem(403,'Accesso in attesa di autorizzazione.');
      if(route==='/admin/performance'&&req.method==='GET'){
        if(!user.admin)throw problem(403,'Solo chi gestisce l’app può consultare la diagnostica.');
        return json(res,200,{chat:chat.stats(),store:store.stats(),search:search.info(),memory:process.memoryUsage(),uptime:Date.now()-startedAt,version});
      }
      if(route==='/admin/users'&&req.method==='GET')return json(res,200,store.users(user));
      const um=route.match(/^\/admin\/users\/([^/]+)$/);
      if(um&&req.method==='PATCH'){const input=await body(req);await store.setEnabled(user,decodeURIComponent(um[1]),input.enabled);refreshAccess();return json(res,200,{ok:true});}
      if(route==='/image'&&['GET','HEAD'].includes(req.method)){
        const source=url.searchParams.get('url');
        if(!source)throw problem(400,'Immagine non indicata.');
        const image=await imageProxy.get(source);
        res.writeHead(200,{'Content-Type':image.type,'Content-Length':image.bytes.length,'Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff'});
        return res.end(req.method==='HEAD'?undefined:image.bytes);
      }
      const mediaMatch=route.match(/^\/media\/([^/]+)$/);
      if(mediaMatch&&['GET','HEAD'].includes(req.method)){
        const found=await media.read(user,decodeURIComponent(mediaMatch[1]));
        if(!found)throw problem(404,'Immagine non disponibile.');
        const name=String(found.meta.filename||'immagine').replace(/[^\x20-\x7e]/g,'_').replace(/["\\\r\n]/g,'');
        res.writeHead(200,{'Content-Type':found.meta.mime,'Content-Length':found.data.length,'Cache-Control':'private, max-age=604800','X-Content-Type-Options':'nosniff','Content-Disposition':'inline; filename="'+name+'"'});
        return res.end(req.method==='HEAD'?undefined:found.data);
      }
      if(route==='/projects'&&req.method==='GET')return json(res,200,[{...DEFAULT_PROJECT,ownerName:user.name}]);
      if(route==='/chats'&&req.method==='GET')return json(res,200,store.listChats(user));
      if(route==='/trash/empty'&&req.method==='POST'){
        const input=await body(req);
        if(!Array.isArray(input.chatIDs)||input.chatIDs.length>5000||input.chatIDs.some(id=>typeof id!=='string'))throw problem(400,'Richiesta non valida.');
        let deleted=0;
        try{
          for(const id of [...new Set(input.chatIDs)]){
            const row=store.chat(user,id);
            if(!row.trashedAt)throw problem(409,'Il cestino è cambiato. Controlla le chat e riprova.');
            await purge(user,id);deleted++;
          }
          return json(res,200,{deleted});
        }catch(error){return json(res,207,{deleted,incomplete:true,error:error.status?error.message:'Alcune chat non sono state eliminate. Riprova.'});}
      }
      const match=route.match(/^\/projects\/([^/]+)(?:\/(.*))?$/);
      if(!match)throw problem(404,'Funzione non disponibile.');
      const id=decodeURIComponent(match[1]),action=match[2]||'';
      project(user,id);
      if(action==='assistant'&&req.method==='GET'){
        const data=chat.publicModels();
        return json(res,200,{...data,errors:data.providers.all.length?[]:['Nessun modello disponibile. Controlla la chiave OpenCode Go o i servizi configurati.']});
      }
      if(action==='events'&&req.method==='GET'){
        res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store','Connection':'keep-alive','X-Accel-Buffering':'no'});
        res.write('data: '+JSON.stringify({type:'server.connected'})+'\n\n');
        const client={res,userID:user.id};clients.add(client);
        const heartbeat=setInterval(()=>{try{res.write(': heartbeat\n\n');}catch{clearInterval(heartbeat);clients.delete(client);}},20000);heartbeat.unref();
        res.on('close',()=>{clearInterval(heartbeat);clients.delete(client);});
        return;
      }
      if(action==='requests'&&req.method==='GET')return json(res,200,{permissions:[],questions:[],status:chat.status((url.searchParams.get('chat')||'')),features:{permissions:false,questions:false}});
      if(action==='queue/cancel'&&req.method==='POST')return json(res,200,{ok:true});
      if(action==='chats'&&req.method==='POST'){
        const row=await store.createChat(user,{});
        announce(user.id,{type:'project.updated',properties:{}});
        return json(res,201,row);
      }
      const chatMatch=action.match(/^chats\/([^/]+)(?:\/(messages|send|abort|diff|move))?$/);
      if(chatMatch){
        const chatID=decodeURIComponent(chatMatch[1]),suffix=chatMatch[2]||'',row=store.chat(user,chatID);
        if(suffix==='move'&&req.method==='POST')throw problem(409,'Lo spostamento tra progetti non è disponibile in questa versione.');
        if(suffix==='diff'&&req.method==='GET')return json(res,200,[]);
        if(suffix==='messages'&&req.method==='GET'){
          const before=url.searchParams.get('before')||undefined,limit=Number(url.searchParams.get('limit'))||50;
          return json(res,200,await messages.list(chatID,{before,limit}));
        }
        if(suffix==='send'&&req.method==='POST'){
          if(row.trashedAt)throw problem(409,'Questa chat è nel cestino. Ripristinala prima di scrivere.');
          const input=await body(req);
          const result=await chat.start({user,chat:row,input,onEvent:event=>announce(user.id,event)});
          announce(user.id,{type:'project.updated',properties:{}});
          return json(res,200,result);
        }
        if(suffix==='abort'&&req.method==='POST'){
          chat.abort(chatID,user.id);
          return json(res,200,{ok:true});
        }
        if(!suffix&&req.method==='PATCH'){
          const input=await body(req);
          if(input.trashed!==undefined){
            if(typeof input.trashed!=='boolean'||Object.keys(input).length!==1)throw problem(400,'Richiesta non valida.');
            if(chat.busy(chatID))throw problem(409,'Attendi la fine della risposta.');
            const updated=await store.updateChat(user,chatID,{trashed:input.trashed});
            announce(user.id,{type:input.trashed?'chat.trashed':'chat.restored',properties:{chatID}});
            announce(user.id,{type:'project.updated',properties:{}});
            return json(res,200,updated);
          }
          if(input.title!==undefined){
            const updated=await store.updateChat(user,chatID,{title:input.title});
            announce(user.id,{type:'project.updated',properties:{}});
            return json(res,200,updated);
          }
          throw problem(400,'Richiesta non valida.');
        }
        if(!suffix&&req.method==='DELETE'){
          await purge(user,chatID);
          return json(res,200,{ok:true});
        }
      }
      if(/^(permission|question)\//.test(action))throw problem(404,'Questa versione non usa conferme.');
      throw problem(404,'Funzione non disponibile.');
    }catch(error){
      if(!res.headersSent)return json(res,error.status||503,{error:error.status?error.message:'Non è stato possibile completare l’operazione. Riprova.'});
      res.end();
    }
  }
  return {
    handle(req,res,url,user){return dispatch(req,res,url,user);},
    announce,refreshAccess,
    close(){for(const client of clients){try{client.res.end();}catch{}}clients.clear();}
  };
}
