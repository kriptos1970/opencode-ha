import {mkdir,readFile,writeFile,chmod} from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import dns from 'node:dns/promises';
import {createHash} from 'node:crypto';
import {problem} from './store.mjs';

const MAX_BYTES=5*1024*1024;
const TIMEOUT=8000;
const TYPES={'image/jpeg':'.jpg','image/jpg':'.jpg','image/png':'.png','image/webp':'.webp','image/avif':'.avif','image/gif':'.gif'};

function privateIP(value){
  const version=net.isIP(value);
  if(version===4){
    const [a,b]=value.split('.').map(Number);
    return a===0||a===10||a===127||a>=224||
      (a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||
      (a===100&&b>=64&&b<=127)||(a===192&&b===0)||(a===198&&(b===18||b===19||b===51))||
      (a===203&&b===0);
  }
  if(version===6){
    const lower=value.toLowerCase();
    if(lower==='::'||lower==='::1')return true;
    if(lower.startsWith('::ffff:'))return privateIP(lower.slice(7));
    return lower.startsWith('fc')||lower.startsWith('fd')||lower.startsWith('fe8')||lower.startsWith('fe9')||lower.startsWith('fea')||lower.startsWith('feb')||lower.startsWith('ff');
  }
  return true;
}
async function checkedURL(value){
  let url;
  try{url=new URL(String(value));}catch{throw problem(400,'Indirizzo immagine non valido.');}
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw problem(400,'Indirizzo immagine non valido.');
  const addresses=await dns.lookup(url.hostname,{all:true,verbatim:true}).catch(()=>[]);
  if(!addresses.length||addresses.some(item=>privateIP(item.address)))throw problem(400,'Indirizzo immagine non consentito.');
  return url;
}

// Fetches only public images, follows a bounded redirect chain and caches them
// same-origin so the browser never loads third-party content directly.
export async function createImageProxy({data}){
  const dir=path.join(data,'images');
  await mkdir(dir,{recursive:true,mode:0o700});await chmod(dir,0o700);
  const key=url=>createHash('sha256').update(url).digest('hex');
  async function download(url,{signal,redirects=2}={}){
    await checkedURL(url);
    const timeout=AbortSignal.timeout(TIMEOUT);
    const response=await fetch(url,{redirect:'manual',signal:signal?AbortSignal.any([signal,timeout]):timeout,headers:{'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36 OpenCode-HA/0.6.0','Accept':'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*'}});
    if([301,302,303,307,308].includes(response.status)){
      if(redirects<=0)throw problem(404,'Immagine non disponibile.');
      const location=response.headers.get('location');
      if(!location)throw problem(404,'Immagine non disponibile.');
      return download(new URL(location,url).href,{signal,redirects:redirects-1});
    }
    if(!response.ok)throw problem(404,'Immagine non disponibile.');
    const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    if(!TYPES[type])throw problem(415,'Formato immagine non supportato.');
    const length=Number(response.headers.get('content-length')||0);
    if(length>MAX_BYTES)throw problem(413,'Immagine troppo grande.');
    const reader=response.body.getReader(),chunks=[];let total=0;
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      total+=value.length;
      if(total>MAX_BYTES){await reader.cancel().catch(()=>{});throw problem(413,'Immagine troppo grande.');}
      chunks.push(Buffer.from(value));
    }
    const bytes=Buffer.concat(chunks);
    if(!bytes.length)throw problem(404,'Immagine non disponibile.');
    return {type,bytes};
  }
  async function get(value,{signal}={}){
    const url=await checkedURL(value),hash=key(url.href);
    try{
      const meta=JSON.parse(await readFile(path.join(dir,hash+'.json'),'utf8'));
      if(meta?.type&&TYPES[meta.type])return {type:meta.type,bytes:await readFile(path.join(dir,hash+TYPES[meta.type])),cached:true};
    }catch(error){if(error.code!=='ENOENT')throw error;}
    const image=await download(url.href,{signal}),ext=TYPES[image.type];
    await writeFile(path.join(dir,hash+ext),image.bytes,{mode:0o600});
    await writeFile(path.join(dir,hash+'.json'),JSON.stringify({type:image.type,url:url.href,created:Date.now()}),{mode:0o600});
    return {...image,cached:false};
  }
  return {get};
}
