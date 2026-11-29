import {mkdir,readFile,writeFile,rename,chmod} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

export function problem(status,message){return Object.assign(Error(message),{status});}

// Home Assistant identity is the only source of truth. Chats belong to one
// private, implicit collection per user: there are no projects to manage.
export async function createStore({data,adminIDs}){
  if(!adminIDs.length||adminIDs.some(id=>!id||typeof id!=='string'))throw Error('Configurare almeno un identificativo amministratore Home Assistant.');
  await mkdir(data,{recursive:true,mode:0o700});await chmod(data,0o700);
  const file=path.join(data,'state.json');let state;
  try{state=JSON.parse(await readFile(file,'utf8'));if(state.version!==5)throw Error('Versione dei metadati non supportata');}
  catch(e){if(e.code!=='ENOENT')throw e;state={version:5,users:{},chats:{},media:{},migration:{complete:false}};}
  state.users||={};state.chats||={};state.media||={};
  let writes=Promise.resolve();
  const save=()=>{const snapshot=JSON.stringify(state);writes=writes.catch(()=>{}).then(async()=>{await writeFile(file+'.tmp',snapshot,{mode:0o600});await rename(file+'.tmp',file);});return writes;};
  const admin=id=>adminIDs.includes(id);
  const enabled=user=>!!user&&!!state.users[user.id]?.enabled;
  const publicChat=chat=>({...chat,projectID:'default',projectName:'Personale',canDelete:true,canMove:false});
  function chat(user,id){
    const row=state.chats[id];
    if(!enabled(user)||!row||row.ownerID!==user.id)throw problem(404,'Conversazione non disponibile.');
    return row;
  }
  return {state,save,admin,enabled,
    listChats(user){if(!enabled(user))return [];return Object.values(state.chats).filter(c=>c.ownerID===user.id).map(publicChat).sort((a,b)=>b.updated-a.updated);},
    chat,
    publicChat,
    async createChat(user,input={}){
      if(!enabled(user))throw problem(403,'Accesso in attesa di autorizzazione.');
      const id='chat-'+randomUUID(),now=Date.now();
      const row={id,ownerID:user.id,title:'Nuova chat',model:'',preview:'',created:now,updated:now,trashedAt:null};
      state.chats[id]=row;await save();return publicChat(row);
    },
    async updateChat(user,id,patch={}){
      const row=chat(user,id),now=Date.now();
      if(patch.title!==undefined){const title=String(patch.title).trim();if(!title||title.length>100)throw problem(400,'Scegli un titolo da 1 a 100 caratteri.');row.title=title;}
      if(patch.model!==undefined){if(typeof patch.model!=='string'||!patch.model)throw problem(400,'Modello non valido.');row.model=patch.model;}
      if(patch.preview!==undefined)row.preview=String(patch.preview).slice(0,160);
      if(patch.trashed!==undefined){if(typeof patch.trashed!=='boolean'||Object.keys(patch).length!==1)throw problem(400,'Richiesta non valida.');row.trashedAt=patch.trashed?(row.trashedAt||now):null;}
      row.updated=now;await save();return publicChat(row);
    },
    async removeChat(user,id){
      const row=chat(user,id);
      for(const [mediaID,item]of Object.entries(state.media))if(item.chatID===id)delete state.media[mediaID];
      delete state.chats[id];await save();return row;
    },
    async identify(identity){
      let user=state.users[identity.id],changed=!user||user.name!==identity.name||(admin(identity.id)&&!user.enabled);
      if(!user)user=state.users[identity.id]={id:identity.id,name:identity.name||'Utente Home Assistant',enabled:admin(identity.id),requested:Date.now()};
      if(identity.name)user.name=identity.name;
      if(admin(user.id))user.enabled=true;
      if(changed)await save();
      return {...user,admin:admin(user.id)};
    },
    users(user){if(!admin(user.id)||!enabled(user))throw problem(403,'Questa funzione è riservata all’amministratore.');return Object.values(state.users).map(u=>({id:u.id,name:u.name,enabled:u.enabled,admin:admin(u.id)}));},
    async setEnabled(actor,id,value){
      if(!admin(actor.id)||!enabled(actor))throw problem(403,'Questa funzione è riservata all’amministratore.');
      if(typeof value!=='boolean'||!state.users[id])throw problem(400,'Utente non disponibile.');
      if(admin(id)&&!value)throw problem(409,'Gli amministratori configurati non possono essere disabilitati.');
      state.users[id].enabled=value;await save();
    },
    addMedia(item){state.media[item.id]=item;return save();},
    media(user,id){const item=state.media[id];if(!enabled(user)||!item||item.ownerID!==user.id)return null;return item;},
    async removeMedia(ids=[]){for(const id of ids)delete state.media[id];await save();},
    mediaForChat(chatID){return Object.values(state.media).filter(m=>m.chatID===chatID);},
    stats(){return {users:Object.keys(state.users).length,chats:Object.keys(state.chats).length,media:Object.keys(state.media).length};}
  };
}
