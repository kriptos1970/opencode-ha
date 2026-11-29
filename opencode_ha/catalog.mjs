import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import path from 'node:path';
const endpoints={
 'chat-completions':{type:'custom',npm:'@ai-sdk/openai-compatible',url:'https://opencode.ai/inference/go/openai/v1'},
 responses:{type:'openai',npm:'@ai-sdk/openai',url:'https://opencode.ai/inference/go/openai/v1'},
 messages:{type:'anthropic',npm:'@ai-sdk/anthropic',url:'https://opencode.ai/inference/go/anthropic/v1'},
 'generate-content':{type:'google',npm:'@ai-sdk/google',url:'https://opencode.ai/inference/go/google/v1beta'}
};
export function parseGoCatalog(catalog){
 if(!Array.isArray(catalog?.data)||catalog.data.length>2000)throw Error('Catalogo Go non valido.');
 const ids=new Set(),models=[];
 for(const m of catalog.data){if(m.type!=='chat'||!m.modalities?.output?.includes('text')||!/^[-a-zA-Z0-9_.]+$/.test(m.id||'')||ids.has(m.id))continue;
  const family=Object.keys(endpoints).find(key=>m.api?.[key]?.base_url===endpoints[key].url);if(!family)continue;ids.add(m.id);
  models.push({id:m.id,name:m.name||m.id,image_input:m.modalities.input?.some(t=>t==='image'||t.startsWith('image/'))||false,context_window:m.limit?.context||128000,max_output:m.limit?.output||16384,reasoning:!!m.capabilities?.reasoning?.supported,tools:!!m.capabilities?.tools?.supported,family,...endpoints[family]});
 }
 if(!models.length)throw Error('Nessun modello Go disponibile.');return models;
}
export async function resolveGoOptions(options,{cache,fetchImpl=fetch}={}){
 const old=(options.providers||[]).find(p=>/^https:\/\/opencode\.ai\/inference\/go\//.test(p.base_url||'')),key=options.opencode_go_api_key?.trim()||old?.api_key;
 if(!key)return options;
 let catalog;
 try{const response=await fetchImpl('https://opencode.ai/inference/go/v1/models',{signal:AbortSignal.timeout(10000),redirect:'error'});if(!response.ok)throw Error('Catalogo non disponibile');catalog=await response.json();parseGoCatalog(catalog);if(cache){await mkdir(path.dirname(cache),{recursive:true,mode:0o700});await writeFile(cache+'.tmp',JSON.stringify(catalog),{mode:0o600});await rename(cache+'.tmp',cache);}}
 catch{if(cache)try{catalog=JSON.parse(await readFile(cache,'utf8'));parseGoCatalog(catalog);}catch{}if(!catalog)throw Error('Impossibile caricare i modelli OpenCode Go. Verifica la connessione e riavvia.');}
 const models=parseGoCatalog(catalog),provider={id:'opencode-go',name:'OpenCode Go',type:'custom',api_key:key,base_url:'https://opencode.ai/inference/go/openai/v1',autoGo:true,models};
 const providers=[...(options.providers||[]).filter(p=>p!==old&&p.id!=='opencode-go'),provider];
 const requested=options.default_model,valid=providers.some(p=>p.models?.some(m=>p.id+'/'+m.id===requested));
 return {...options,providers,default_model:valid?requested:'opencode-go/'+(models.find(m=>m.id==='glm-5.3-flash')||models[0]).id};
}
