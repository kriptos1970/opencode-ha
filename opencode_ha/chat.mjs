import {streamText,stepCountIs,tool,jsonSchema} from 'ai';
import {createOpenAI} from '@ai-sdk/openai';
import {createOpenAICompatible} from '@ai-sdk/openai-compatible';
import {createAnthropic} from '@ai-sdk/anthropic';
import {createGoogleGenerativeAI} from '@ai-sdk/google';
import {randomUUID} from 'node:crypto';
import {problem} from './store.mjs';

const SYSTEM=`Sei un assistente personale italiano, concreto e conciso. Rispondi in italiano.
Quando ricevi una foto, descrivi prima ciò che vedi e poi rispondi alla domanda.
Per piante e animali indica il livello di certezza; non affermare mai che qualcosa è commestibile o sicuro da toccare.
Per confrontare prodotti usa una tabella breve con i criteri utili e segnala i dati mancanti.
La ricerca web non è il comportamento predefinito: non chiamare web_search per ogni domanda.
Cerca solo se l’utente chiede esplicitamente di cercare o verificare online, oppure se la risposta dipende da dati aggiornati che non puoi conoscere (notizie recenti, prezzi, disponibilità, meteo, eventi, versioni di software).
Per spiegazioni, definizioni, calcoli, codice, riassunti, testi forniti dall’utente, opinioni e conoscenze generali stabili rispondi direttamente, senza cercare e senza elencare fonti.
Nel dubbio, chiedi prima se desidera una ricerca web.
Quando usi la ricerca web, cita le fonti con i link forniti. Non inventare prezzi, disponibilità o notizie.
Se non sai qualcosa, dillo e proponi come verificarlo.`;
const MAX_TEXT=20000;
const MAX_FILES=4;
const MAX_TOTAL_BYTES=12*1024*1024;
const MAX_HISTORY_CHARS=30000;

function messageKey(input){
  if(typeof input==='string')return input;
  if(input&&typeof input.providerID==='string'&&typeof input.modelID==='string')return input.providerID+'/'+input.modelID;
  return '';
}
function languageModel(model,sessionID){
  const {baseURL,apiKey,modelID,kind}=model;
  const headers=model.autoGo&&sessionID?{'x-opencode-session':sessionID}:undefined;
  if(kind==='anthropic')return createAnthropic({baseURL,apiKey,...(headers?{headers}:{})})(modelID);
  if(kind==='google')return createGoogleGenerativeAI({baseURL,apiKey,...(headers?{headers}:{})})(modelID);
  if(kind==='openai-responses')return createOpenAI({baseURL,apiKey,...(headers?{headers}:{})}).responses(modelID);
  if(kind==='openai-chat')return createOpenAI({baseURL,apiKey,...(headers?{headers}:{})}).chat(modelID);
  return createOpenAICompatible({name:model.providerID,baseURL,apiKey,...(headers?{headers}:{})})(modelID);
}
function friendlyError(error){
  const status=error?.statusCode||error?.status||error?.cause?.statusCode||error?.cause?.status;
  if(error?.name==='AbortError'||error?.name==='AI_APICallError'&&/abort/i.test(error?.message||''))return null;
  if(status===401||status===403)return 'Il servizio AI ha rifiutato la chiave o il modello. Contatta chi gestisce l’app.';
  if(status===402)return 'La quota del servizio AI è esaurita. Scegli un altro modello o attendi il rinnovo.';
  if(status===429)return 'Il servizio AI sta limitando le richieste. Riprova tra poco.';
  if(status===413)return 'La richiesta è troppo grande. Riduci il numero o la dimensione delle foto.';
  return 'Il servizio AI non ha completato la risposta. Riprova o scegli un altro modello.';
}
function dataURL(value){
  const match=/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(value||''));
  if(!match)throw problem(400,'Sono supportate soltanto immagini JPEG, PNG, WebP o GIF.');
  return {mime:match[1],bytes:Buffer.from(match[2].replace(/\s+/g,''),'base64')};
}

export function createChatService({models,store,messages,media,search,maxConcurrent=1,now=Date.now}){
  const active=new Map();
  let requests=0,errors=0,lastDuration=0,lastModel='',lastError='',searchRequests=0,lastSearchError='',lastSearchImages=0;
  const publicModels=()=>({...models.public(),web:search.info()});

  function historyFor(chatID){
    return messages.list(chatID,{limit:40}).then(({messages:rows})=>{
      const userIndexes=rows.map((row,index)=>row.info?.role==='user'?index:-1).filter(index=>index>=0);
      const withImages=new Set(userIndexes.slice(-2));
      const selected=[];
      let chars=0;
      for(let index=rows.length-1;index>=0&&selected.length<24;index--){
        const row=rows[index],role=row.info?.role;
        if(role!=='user'&&role!=='assistant')continue;
        const text=(row.parts||[]).filter(part=>part.type==='text').map(part=>part.text||'').join('\n').trim();
        const files=(row.parts||[]).filter(part=>part.type==='file');
        if(!text&&!files.length)continue;
        const imageFiles=withImages.has(index)?files.slice(-2):[];
        if(!text&&!imageFiles.length)continue;
        if(text&&chars+text.length>MAX_HISTORY_CHARS&&selected.length)break;
        chars+=text.length;
        selected.push({row,role,text,imageFiles});
      }
      selected.reverse();
      return selected;
    });
  }

  async function toModelMessages(rows){
    const out=[];
    for(const {row,role,text,imageFiles}of rows){
      if(role==='assistant'){if(text)out.push({role:'assistant',content:text});continue;}
      const content=[];
      if(text)content.push({type:'text',text});
      for(const part of imageFiles){
        const bytes=await media.readBuffer(part.mediaID).catch(()=>null);
        if(bytes)content.push({type:'file',data:new Uint8Array(bytes),mediaType:part.mime});
      }
      if(content.length)out.push({role:'user',content});
    }
    return out;
  }

  function validateParts(input){
    const parts=Array.isArray(input)?input:[];
    if(!parts.length||parts.length>10)throw problem(400,'Scrivi un messaggio o aggiungi una foto.');
    const text=parts.filter(part=>part.type==='text').map(part=>String(part.text||'')).join('\n').trim();
    const files=parts.filter(part=>part.type==='file');
    if(text.length>MAX_TEXT)throw problem(413,'Il messaggio è troppo lungo. Riducilo e riprova.');
    if(files.length>MAX_FILES)throw problem(400,'Puoi allegare al massimo 4 foto per messaggio.');
    if(!text&&!files.length)throw problem(400,'Scrivi un messaggio o aggiungi una foto.');
    if(parts.some(part=>!['text','file'].includes(part.type)))throw problem(400,'Messaggio o allegato non valido.');
    return {text,files};
  }

  async function prepare(user,chat,input){
    const {text,files}=validateParts(input.parts);
    let model=input.model?models.get(messageKey(input.model)):models.get(models.defaultModel);
    if(!model&&!input.model&&models.all?.length)model=models.all[0];
    if(!model)throw problem(503,'Nessun modello configurato. Contatta chi gestisce l’app.');
    if(!model.apiKey)throw problem(503,'Il modello non ha una chiave configurata.');
    if(text===''&&!files.length)throw problem(400,'Scrivi un messaggio o aggiungi una foto.');
    if(files.length&&!model.image){
      if(input.model)throw problem(400,'Il modello scelto non legge le immagini.');
      const fallback=models.all.find(item=>item.image);
      if(!fallback)throw problem(400,'Nessun modello che legge le immagini è disponibile. Contatta chi gestisce l’app.');
      model=fallback;
    }
    const stored=[];
    let total=0;
    try{
      if(text)stored.push({id:'part-'+randomUUID(),type:'text',text});
      for(const file of files){
        const decoded=dataURL(file.url);
        total+=decoded.bytes.length;
        if(total>MAX_TOTAL_BYTES)throw problem(413,'Le foto superano il limite complessivo di 12 MB.');
        const saved=await media.save({user,chatID:chat.id,mime:decoded.mime,bytes:decoded.bytes,filename:file.filename});
        stored.push({id:'part-'+randomUUID(),type:'file',mime:saved.mime,filename:saved.filename,mediaID:saved.id,url:saved.url,bytes:saved.bytes});
      }
    }catch(error){
      for(const part of stored)if(part.mediaID)await media.remove([part.mediaID]).catch(()=>{});
      throw error;
    }
    return {text,files,stored,model};
  }

  async function start({user,chat,input,onEvent=()=>{}}){
    if(active.has(chat.id))throw problem(409,'Attendi la fine della risposta in corso.');
    if(active.size>=Math.max(1,Math.min(4,Number(maxConcurrent)||1)))throw problem(409,'L’assistente è occupato con un’altra richiesta. Riprova tra poco.');
    const prepared=await prepare(user,chat,input);
    const message={info:{id:'msg-'+randomUUID(),sessionID:chat.id,role:'user',authorID:user.id,authorName:user.name,model:prepared.model.key,time:{created:now()}},parts:prepared.stored};
    await messages.append(chat.id,message);
    const preview=(prepared.text||'Foto').replace(/\s+/g,' ').slice(0,160);
    const title=chat.title&&chat.title!=='Nuova chat'?chat.title:(prepared.text||'Foto').replace(/\s+/g,' ').slice(0,60)||'Foto';
    await store.updateChat(user,chat.id,{title,preview,model:prepared.model.key});
    onEvent({type:'message.updated',properties:{info:message.info}});
    for(const part of message.parts)onEvent({type:'message.part.updated',properties:{part:{...part,messageID:message.info.id,sessionID:chat.id}}});
    const controller=new AbortController();
    active.set(chat.id,{controller,userID:user.id,started:now(),model:prepared.model.key});
    requests++;
    void run({user,chat,input,prepared,message,onEvent,controller}).catch(error=>{
      errors++;lastError=friendlyError(error)||'Errore inatteso.';
      try{onEvent({type:'session.error',properties:{sessionID:chat.id,message:lastError}});}catch{}
    }).finally(()=>active.delete(chat.id));
    return {ok:true,message:message.info};
  }

  async function run({user,chat,input,prepared,message,onEvent,controller}){
    const {model}=prepared;
    const rows=await historyFor(chat.id);
    const conversation=await toModelMessages(rows);
    const assistantID='msg-'+randomUUID(),partID='part-'+randomUUID(),started=now();
    const sources=[],images=[];
    let text='';
    let toolUsed=false;
    try{
      onEvent({type:'message.updated',properties:{info:{id:assistantID,sessionID:chat.id,role:'assistant',model:model.key,time:{created:started},pending:true}}});
      onEvent({type:'message.part.updated',properties:{part:{id:partID,messageID:assistantID,sessionID:chat.id,type:'text',text:''}}});
      onEvent({type:'session.status',properties:{sessionID:chat.id,status:{type:'busy'}}});
      const useTools=search.enabled&&model.tools;
      const tools=useTools?{
        web_search:tool({
          description:'Cerca sul web solo quando la risposta dipende da informazioni aggiornate o quando l’utente chiede esplicitamente di cercare. Non usarlo per spiegazioni, definizioni, calcoli, codice, riassunti, testi forniti dall’utente o conoscenze generali stabili.',
          inputSchema:jsonSchema({type:'object',properties:{query:{type:'string',description:'Domanda di ricerca breve, in italiano o inglese.'}},required:['query'],additionalProperties:false}),
          execute:async ({query})=>{
            const clean=String(query||'').trim().slice(0,300);
            onEvent({type:'chat.search',properties:{sessionID:chat.id,state:'running',query:clean}});
            const outcome=await search.search(clean,{signal:controller.signal});
            toolUsed=true;searchRequests++;lastSearchError=outcome.error||'';lastSearchImages=outcome.images?.length||0;
            if(outcome.results.length)for(const item of outcome.results)if(!sources.some(source=>source.url===item.url))sources.push(item);
            if(outcome.images?.length)for(const image of outcome.images)if(images.length<6&&image?.url&&!images.some(item=>item.url===image.url))images.push(image);
            onEvent({type:'chat.search',properties:{sessionID:chat.id,state:'done',query:clean,count:outcome.results.length,imageCount:outcome.images?.length||0,error:outcome.error||''}});
            return outcome.error?{error:outcome.error,results:[],images:outcome.images||[]}:{results:outcome.results,images:outcome.images||[]};
          }
        })
      }:undefined;
      const result=streamText({
        model:languageModel(model,chat.id),
        system:SYSTEM,
        messages:conversation,
        ...(tools?{tools,stopWhen:stepCountIs(2)}:{}),
        abortSignal:controller.signal,
        maxRetries:1
      });
      for await(const part of result.fullStream){
        if(part.type==='text-delta'){
          text+=part.text;
          onEvent({type:'message.part.delta',properties:{sessionID:chat.id,messageID:assistantID,partID,field:'text',delta:part.text}});
        }else if(part.type==='error'){
          throw part.error;
        }
      }
      if(!text.trim())text=toolUsed?'Non ho trovato una risposta utile con la ricerca. Prova a riformulare la domanda.':'Non ho ricevuto una risposta dal modello. Riprova.';
      const info={id:assistantID,sessionID:chat.id,role:'assistant',model:model.key,time:{created:started,completed:now()},...(sources.length?{sources}:{}),...(images.length?{images}:{})};
      const stored={info,parts:[{id:partID,messageID:assistantID,sessionID:chat.id,type:'text',text}]};
      await messages.append(chat.id,stored);
      await store.updateChat(user,chat.id,{preview:text.replace(/\s+/g,' ').slice(0,160)});
      lastDuration=now()-started;lastModel=model.key;
      onEvent({type:'message.part.updated',properties:{part:stored.parts[0]}});
      onEvent({type:'message.updated',properties:{info}});
      active.delete(chat.id);
      onEvent({type:'session.idle',properties:{sessionID:chat.id}});
    }catch(error){
      if(controller.signal.aborted){
        if(text.trim()){
          const info={id:assistantID,sessionID:chat.id,role:'assistant',model:model.key,time:{created:started,completed:now()},interrupted:true,...(sources.length?{sources}:{}),...(images.length?{images}:{})};
          await messages.append(chat.id,{info,parts:[{id:partID,messageID:assistantID,sessionID:chat.id,type:'text',text}]}).catch(()=>{});
        }
        active.delete(chat.id);
        onEvent({type:'session.idle',properties:{sessionID:chat.id}});
        return;
      }
      const message=friendlyError(error);
      lastError=message||'Errore inatteso.';
      if(text.trim()){
        const info={id:assistantID,sessionID:chat.id,role:'assistant',model:model.key,time:{created:started,completed:now()},error:true,...(sources.length?{sources}:{}),...(images.length?{images}:{})};
        await messages.append(chat.id,{info,parts:[{id:partID,messageID:assistantID,sessionID:chat.id,type:'text',text}]}).catch(()=>{});
        onEvent({type:'message.part.updated',properties:{part:{id:partID,messageID:assistantID,sessionID:chat.id,type:'text',text}}});
      }
      active.delete(chat.id);
      if(message)onEvent({type:'session.error',properties:{sessionID:chat.id,message}});
    }
  }

  function abort(chatID,userID){
    const current=active.get(chatID);
    if(!current||current.userID!==userID)return false;
    current.controller.abort();
    return true;
  }
  function busy(chatID){return active.has(chatID);}
  function status(chatID){const current=active.get(chatID);return current?{type:'busy',model:current.model,started:current.started}:{type:'idle'};}
  function stats(){
    const memory=process.memoryUsage();
    return {requests,errors,active:active.size,lastDuration,lastModel,lastError,model:models.defaultModel,rss:memory.rss,heapUsed:memory.heapUsed,search:{...search.info(),requests:searchRequests,lastError:lastSearchError,lastImages:lastSearchImages}};
  }
  return {start,abort,busy,status,stats,publicModels};
}
