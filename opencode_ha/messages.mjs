import {mkdir,readFile,appendFile,unlink,stat} from 'node:fs/promises';
import path from 'node:path';

const safeID=id=>{const value=String(id||'').replace(/[^A-Za-z0-9_-]/g,'');if(!value)throw Error('Identificativo conversazione non valido.');return value;};

// Append-only JSON Lines keeps the gateway from loading every conversation in
// memory. A chat is read a page at a time, newest last.
export async function createMessages({data}){
  const dir=path.join(data,'chats');
  await mkdir(dir,{recursive:true,mode:0o700});
  const file=chatID=>path.join(dir,safeID(chatID)+'.jsonl');
  async function append(chatID,message){
    await appendFile(file(chatID),JSON.stringify(message)+'\n',{mode:0o600});
  }
  async function all(chatID){
    try{const text=await readFile(file(chatID),'utf8');return text.split('\n').filter(Boolean).map(line=>{try{return JSON.parse(line);}catch{return null;}}).filter(Boolean);}
    catch(e){if(e.code==='ENOENT')return [];throw e;}
  }
  async function list(chatID,{limit=50,before}={}){
    const rows=await all(chatID);
    let end=rows.length;
    if(before){const index=rows.findIndex(row=>row?.info?.id===before);if(index>=0)end=index;}
    const size=Math.max(1,Math.min(200,Number(limit)||50));
    const start=Math.max(0,end-size);
    return {messages:rows.slice(start,end),hasMore:start>0};
  }
  async function count(chatID){return (await all(chatID)).length;}
  async function exists(chatID){try{await stat(file(chatID));return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
  async function remove(chatID){await unlink(file(chatID)).catch(e=>{if(e.code!=='ENOENT')throw e;});}
  return {append,list,all,count,exists,remove};
}
