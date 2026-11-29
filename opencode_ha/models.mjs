import {resolveGoOptions} from './catalog.mjs';
import {validateProviders} from './providers.mjs';

function kindOf(provider,model){
  if(provider.autoGo){
    if(model.type==='openai')return 'openai-responses';
    if(model.type==='anthropic')return 'anthropic';
    if(model.type==='google')return 'google';
    return 'compatible';
  }
  if(provider.type==='anthropic')return 'anthropic';
  if(provider.type==='google')return 'google';
  if(provider.type==='openai')return 'openai-chat';
  return 'compatible';
}

// Builds the flat, server-approved model list shown to users.
export async function createModels({options,data,log=console}){
  let resolved=options;
  try{resolved=await resolveGoOptions(options,{cache:data+'/go-models.json'});}
  catch(error){log.warn?.('Catalogo OpenCode Go non disponibile: '+error.message);resolved={...options,providers:options.providers||[]};}
  const requestedDefault=resolved.default_model==='auto'?'':(resolved.default_model||'');
  let providers=[];
  try{providers=validateProviders(resolved.providers||[],requestedDefault);}
  catch(error){log.warn?.(error.message);providers=[];}
  const models=[];
  for(const provider of providers)for(const model of provider.models||[]){
    models.push({
      key:provider.id+'/'+model.id,
      providerID:provider.id,
      modelID:model.id,
      providerName:provider.name||provider.id,
      name:model.name||model.id,
      kind:kindOf(provider,model),
      baseURL:provider.autoGo?model.url:provider.url,
      apiKey:provider.api_key,
      image:!!model.image_input,
      context:Number(model.context_window)||128000,
      output:Number(model.max_output)||16384,
      tools:model.tools!==false,
      free:provider.id==='opencode-free',
      family:model.family||'',
      autoGo:!!provider.autoGo
    });
  }
  const allowed=new Set((options.allowed_models||[]).map(value=>String(value).trim()).filter(Boolean));
  const visible=allowed.size?models.filter(model=>allowed.has(model.key)):models;
  const preferred=requestedDefault;
  const defaultModel=visible.some(model=>model.key===preferred)?preferred:visible[0]?.key||'';
  const byKey=new Map(visible.map(model=>[model.key,model]));
  function publicProviders(){
    const groups=new Map();
    for(const model of visible){
      if(!groups.has(model.providerID))groups.set(model.providerID,{id:model.providerID,name:model.providerName,models:Object.create(null)});
      groups.get(model.providerID).models[model.modelID]={name:model.name,image:model.image,tools:model.tools,lastResult:null,quota:null,free:model.free};
    }
    const all=[...groups.values()];
    return {providers:{all,connected:all.map(provider=>provider.id)},agents:[{name:'assistant',mode:'primary'}],model:defaultModel||null};
  }
  return {
    all:visible,byKey,defaultModel,
    get:key=>byKey.get(key)||null,
    public:publicProviders,
    stats:()=>({configured:models.length,visible:visible.length,providers:[...new Set(models.map(model=>model.providerID))]}),
    errors:visible.length?[]:['Nessun modello disponibile. Controlla la chiave OpenCode Go o i servizi configurati.']
  };
}
