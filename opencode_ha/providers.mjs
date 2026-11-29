const defaults={
  openai:'https://api.openai.com/v1',
  anthropic:'https://api.anthropic.com/v1',
  google:'https://generativelanguage.googleapis.com/v1beta',
  openrouter:'https://openrouter.ai/api/v1',
  custom:''
};

// Only the server owns provider definitions and keys. The browser receives a
// filtered catalogue, never credentials.
export function validateProviders(input=[],defaultModel=''){
  const ids=new Set();
  const providers=input.map(provider=>{
    if(!/^[a-z][a-z0-9_-]{0,39}$/.test(provider.id||'')||ids.has(provider.id))throw Error('Configurazione dei servizi AI non valida.');
    if(!defaults.hasOwnProperty(provider.type))throw Error('Tipo di servizio AI non valido.');
    if(typeof provider.api_key!=='string'||!provider.api_key.trim())throw Error('Ogni servizio AI richiede una API key.');
    ids.add(provider.id);
    const raw=provider.base_url||defaults[provider.type];
    if(!raw)throw Error('Il servizio personalizzato richiede un indirizzo.');
    let url;
    try{url=new URL(raw);}catch{throw Error('Indirizzo del servizio AI non valido.');}
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash)throw Error('Indirizzo del servizio AI non valido.');
    if(!Array.isArray(provider.models)||!provider.models.length)throw Error('Specificare i modelli disponibili per ogni servizio AI.');
    if(provider.models.some(model=>!model.id||typeof model.id!=='string'||/[\x00-\x20]/.test(model.id)))throw Error('Identificativo di modello non valido.');
    return {...provider,name:provider.name||provider.id,url:url.href.replace(/\/$/,'')};
  });
  if(providers.length&&defaultModel&&!providers.some(provider=>provider.models.some(model=>provider.id+'/'+model.id===defaultModel)))throw Error('Il modello predefinito non è tra quelli configurati.');
  return providers;
}
