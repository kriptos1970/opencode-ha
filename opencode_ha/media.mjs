import {mkdir,readFile,writeFile,unlink,chmod} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {problem} from './store.mjs';

const TYPES={
  'image/jpeg':{ext:'.jpg',test:b=>b.length>3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff},
  'image/png':{ext:'.png',test:b=>b.length>8&&b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47},
  'image/webp':{ext:'.webp',test:b=>b.length>12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'},
  'image/gif':{ext:'.gif',test:b=>b.length>6&&b.toString('ascii',0,6).startsWith('GIF8')}
};
const MAX_BYTES=5*1024*1024;

export async function createMedia({data,store}){
  const dir=path.join(data,'media');
  await mkdir(dir,{recursive:true,mode:0o700});await chmod(dir,0o700);
  const publicUrl=id=>'api/media/'+encodeURIComponent(id);
  async function save({user,chatID,mime,bytes,filename}){
    const type=TYPES[mime];
    if(!type)throw problem(400,'Sono supportate soltanto immagini JPEG, PNG, WebP o GIF.');
    if(!Buffer.isBuffer(bytes)||!bytes.length)throw problem(400,'Immagine non valida.');
    if(bytes.length>MAX_BYTES)throw problem(413,'L’immagine supera 5 MB. Scegline una più piccola.');
    if(!type.test(bytes))throw problem(400,'Il contenuto dell’immagine non corrisponde al formato.');
    const id=randomUUID();
    await writeFile(path.join(dir,id+type.ext),bytes,{mode:0o600});
    await store.addMedia({id,chatID,ownerID:user.id,mime,bytes:bytes.length,filename:(filename||'immagine').slice(0,200),created:Date.now()});
    return {id,mime,filename:(filename||'immagine').slice(0,200),url:publicUrl(id),bytes:bytes.length};
  }
  async function read(user,id){
    const meta=store.media(user,id);
    if(!meta)return null;
    const ext=TYPES[meta.mime]?.ext;
    if(!ext)return null;
    try{return {meta,data:await readFile(path.join(dir,id+ext))};}
    catch(e){if(e.code==='ENOENT')return null;throw e;}
  }
  async function readBuffer(id){
    const meta=store.state.media[id];
    if(!meta)return null;
    const ext=TYPES[meta.mime]?.ext;
    if(!ext)return null;
    try{return await readFile(path.join(dir,id+ext));}catch{return null;}
  }
  async function remove(ids=[]){
    for(const id of ids){
      const meta=store.state.media[id],ext=meta&&TYPES[meta.mime]?.ext;
      if(ext)await unlink(path.join(dir,id+ext)).catch(e=>{if(e.code!=='ENOENT')throw e;});
    }
    await store.removeMedia(ids);
  }
  async function removeChat(chatID){
    const ids=store.mediaForChat(chatID).map(item=>item.id);
    await remove(ids);
  }
  return {save,read,readBuffer,remove,removeChat,publicUrl,types:Object.keys(TYPES),maxBytes:MAX_BYTES};
}
