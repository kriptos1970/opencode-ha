import {problem} from './store.mjs';

const NAMED={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',hellip:'…',mdash:'—',ndash:'–',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',agrave:'à',egrave:'è',eacute:'é',igrave:'ì',ograve:'ò',ugrave:'ù'};
function decode(text){
  return String(text||'').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi,(all,name)=>{
    if(name[0]==='#'){const code=name[1].toLowerCase()==='x'?parseInt(name.slice(2),16):parseInt(name.slice(1),10);return Number.isFinite(code)&&code>0&&code<=0x10ffff?String.fromCodePoint(code):'';}
    return NAMED[name.toLowerCase()]??all;
  });
}
function clean(text,max){
  return decode(String(text||'').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim().slice(0,max);
}
function safeURL(value){
  try{const url=new URL(decode(value));if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null;return url.href;}
  catch{return null;}
}
function source(title,url,snippet){
  const href=safeURL(url);if(!href)return null;
  return {title:clean(title,200)||new URL(href).hostname,url:href,snippet:clean(snippet,700)};
}
function imageSource(item){
  const url=typeof item==='string'?item:item?.url,href=safeURL(url);if(!href)return null;
  return {url:href,title:clean(item?.title||item?.description,200),source:clean(item?.source||'',300)};
}
function ddgURL(href){
  try{
    const base=String(href).startsWith('//')?'https:'+href:/^https?:/i.test(href)?href:'https://html.duckduckgo.com'+href;
    const url=new URL(base);const target=url.searchParams.get('uddg');return target?decodeURIComponent(target):url.href;
  }catch{return href;}
}
function parseDuckDuckGo(html,max){
  const links=[...html.matchAll(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)],out=[];
  for(let index=0;index<links.length&&out.length<max;index++){
    const link=links[index],start=link.index??0,end=links[index+1]?.index??html.length,slice=html.slice(start,end);
    const snippet=slice.match(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|td)>/);
    const item=source(link[2],ddgURL(link[1]),snippet?.[1]);
    if(item&&!out.some(row=>row.url===item.url))out.push(item);
  }
  return out;
}

export function createSearch(options={}, {fetchImpl=fetch,now=Date.now}={}){
  const provider=String(options.web_search_provider||'none');
  const key=String(options.web_search_api_key||'').trim();
  const max=Math.max(1,Math.min(8,Number(options.web_search_results)||5));
  const supported=['none','tavily','brave','exa','duckduckgo'];
  const enabled=provider!=='none'&&supported.includes(provider)&&(provider==='duckduckgo'||!!key);
  const reason=!supported.includes(provider)?'Provider di ricerca non riconosciuto.':provider==='none'?'Ricerca web non configurata.':!enabled?'Manca la chiave del provider di ricerca.':'';
  let cooldownUntil=0;
  async function request(url,init,signal,redirect='error'){
    const timeout=AbortSignal.timeout(8000);
    const combined=signal?AbortSignal.any([signal,timeout]):timeout;
    return fetchImpl(url,{...init,signal:combined,redirect});
  }
  async function search(query,{signal}={}){
    const text=String(query||'').replace(/\s+/g,' ').trim().slice(0,300);
    if(!enabled)return {results:[],images:[],error:reason||'Ricerca web non disponibile.'};
    if(!text)return {results:[],images:[],error:'La ricerca è vuota.'};
    if(now()<cooldownUntil)return {results:[],images:[],error:'Troppe ricerche in poco tempo. Riprova tra un minuto.'};
    try{
      let results=[],images=[];
      if(provider==='tavily'){
        const response=await request('https://api.tavily.com/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:key,query:text,max_results:max,search_depth:'basic',include_answer:false,include_raw_content:false,include_images:true,include_image_descriptions:true})},signal);
        if(response.status===429){cooldownUntil=now()+60000;return {results:[],images:[],error:'Troppe ricerche in poco tempo. Riprova tra un minuto.'};}
        if(!response.ok)throw problem(response.status,response.status===401||response.status===403?'La chiave di ricerca non è valida.':'La ricerca web non è disponibile.');
        const data=await response.json();results=(data.results||[]).map(item=>source(item.title,item.url,item.content)).filter(Boolean);images=(data.images||[]).map(imageSource).filter(Boolean).slice(0,6);
      }else if(provider==='brave'){
        const url=new URL('https://api.search.brave.com/res/v1/web/search');url.searchParams.set('q',text);url.searchParams.set('count',String(max));
        const response=await request(url,{headers:{Accept:'application/json','X-Subscription-Token':key}},signal);
        if(response.status===429){cooldownUntil=now()+60000;return {results:[],images:[],error:'Troppe ricerche in poco tempo. Riprova tra un minuto.'};}
        if(!response.ok)throw problem(response.status,response.status===401||response.status===403?'La chiave di ricerca non è valida.':'La ricerca web non è disponibile.');
        const data=await response.json();results=(data.web?.results||[]).map(item=>source(item.title,item.url,item.description)).filter(Boolean);
      }else if(provider==='exa'){
        const response=await request('https://api.exa.ai/search',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':key},body:JSON.stringify({query:text,numResults:max,contents:{text:{maxCharacters:700}}})},signal);
        if(response.status===429){cooldownUntil=now()+60000;return {results:[],images:[],error:'Troppe ricerche in poco tempo. Riprova tra un minuto.'};}
        if(!response.ok)throw problem(response.status,response.status===401||response.status===403?'La chiave di ricerca non è valida.':'La ricerca web non è disponibile.');
        const data=await response.json();results=(data.results||[]).map(item=>source(item.title,item.url,item.text)).filter(Boolean);
      }else{
        const url=new URL('https://html.duckduckgo.com/html/');url.searchParams.set('q',text);url.searchParams.set('kl','it-it');
        const response=await request(url,{headers:{'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36','Accept-Language':'it-IT,it;q=0.9,en;q=0.7'}},signal,'follow');
        if(response.status===429){cooldownUntil=now()+60000;return {results:[],images:[],error:'Troppe ricerche in poco tempo. Riprova tra un minuto.'};}
        if(!response.ok)throw problem(response.status,'La ricerca web non è disponibile.');
        results=parseDuckDuckGo(await response.text(),max);
      }
      results=results.slice(0,max);
      return results.length||images.length?{results,images}:{results:[],images:[],error:'La ricerca non ha restituito risultati utili.'};
    }catch(error){
      if(error?.name==='AbortError')return {results:[],images:[],error:'Ricerca interrotta.'};
      return {results:[],images:[],error:error?.status===401||error?.status===403?'La chiave di ricerca non è valida.':'La ricerca web non è disponibile. Riprova.'};
    }
  }
  return {enabled,provider,max,search,info:()=>({provider,enabled,reason,max})};
}
