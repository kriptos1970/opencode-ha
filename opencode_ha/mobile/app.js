import {attachChatSwipe,closeChatSwipes,openChatSwipeKey} from './swipe.js';
import {preferences} from './preferences.js';
import {installControls} from './controls.js';
import {installViewport} from './viewport.js';
import {api,apiBase,projectRoute,chatRoute,renewIngressSession,ingressSessionState} from './transport.js';
import {$,node,listTime,preview,createRenderer} from './view.js';
import {attachmentData} from './images.js';

const PROJECT='default';
const state={user:null,chats:[],chat:null,hasModel:false,messages:[],files:[],busy:false,sending:false,tab:'chats',settingsPage:'',hasMore:false,olderBusy:false,token:0,draftMemory:new Map()};
const renderer=createRenderer(),controls=installControls();
let stream,reconnectTimer,renderFrame,refreshTimer,noticeTimer,retryAction,authNotice=false;
const route=suffix=>projectRoute(PROJECT,suffix);
const chatPath=(id,suffix='')=>chatRoute(PROJECT,id,suffix);
const readonly=()=>!!state.chat?.trashedAt;
const guarded=fn=>async(...args)=>{try{await fn(...args);}catch(error){showError(error,()=>fn(...args));}};
function showError(error,retry){
  authNotice=error.status===401;clearTimeout(noticeTimer);
  for(const note of document.querySelectorAll('.dialog-notice'))note.remove();
  const openDialog=document.querySelector('dialog[open]');
  if(openDialog){const note=node('p','dialog-notice',error.message||'Non è stato possibile completare l’operazione.');note.setAttribute('role','alert');if(authNotice)note.dataset.auth='true';openDialog.append(note);}
  $('toast-text').textContent=error.status===401?'Accedi nuovamente per continuare.':error.message||'Non è stato possibile completare l’operazione.';
  $('toast').hidden=!!openDialog;$('retry').hidden=!retry||error.status===401;$('login-link').hidden=error.status!==401;$('error-detail').textContent=error.detail||error.message;retryAction=retry;
}
function clearAuthNotice(){if(authNotice){$('toast').hidden=true;for(const note of document.querySelectorAll('.dialog-notice[data-auth=true]'))note.remove();authNotice=false;}}
function inform(text){showError({message:text});clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('toast').hidden=true,4000);}
$('dismiss').onclick=()=>$('toast').hidden=true;
$('retry').onclick=guarded(async()=>{$('toast').hidden=true;await retryAction?.();});
for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>$(button.dataset.close).close();
for(const dialog of document.querySelectorAll('dialog:not(.menu-surface)'))dialog.addEventListener('close',()=>dialog.querySelector('.dialog-notice')?.remove());
$('image-viewer').addEventListener('close',()=>$('image-full').removeAttribute('src'));

function setTab(tab){
  closeChatSwipes();saveDraft();state.tab=tab;state.settingsPage='';
  $('app').dataset.tab=tab;$('app').dataset.conversation='false';
  $('section-title').textContent=tab==='trash'?'Cestino':tab==='settings'?'Impostazioni':'Chat';
  $('chats-panel').hidden=tab==='settings';$('settings-panel').hidden=tab!=='settings';
  $('section-back').hidden=tab==='chats';$('settings-open').hidden=tab!=='chats';$('compose').hidden=tab!=='chats';
  $('empty-trash').hidden=tab!=='trash';$('trash-filter').hidden=tab!=='chats';
  $('search').value='';$('search').placeholder=tab==='trash'?'Cerca nel cestino':'Cerca una chat';$('search').setAttribute('aria-label',$('search').placeholder);
  showSettingsPage('');$('prompt').blur();renderList();guarded(loadChatList)();
}
function showSettingsPage(page){
  state.settingsPage=page;$('settings-home').hidden=!!page;
  for(const id of ['appearance','access','advanced','users'])$(id).hidden=id!==page;
  if(state.tab==='settings')$('section-title').textContent={appearance:'Aspetto',access:'Accesso',advanced:'Avanzate',users:'Utenti'}[page]||'Impostazioni';
}
$('settings-open').onclick=()=>setTab('settings');
$('section-back').onclick=()=>state.tab==='settings'&&state.settingsPage?showSettingsPage(''):setTab('chats');
for(const button of document.querySelectorAll('[data-settings]'))button.onclick=()=>{showSettingsPage(button.dataset.settings);if(button.dataset.settings==='users')guarded(loadUsers)();if(button.dataset.settings==='advanced')guarded(loadPerformance)();};
$('check-access').onclick=()=>location.reload();

async function bootstrap(){
  const data=await api('/bootstrap');state.user=data.user;preferences.bind(data.user.id);
  $('app').hidden=!data.user.enabled;$('access-gate').hidden=data.user.enabled;$('users-open').hidden=!data.user.admin;$('advanced-open').hidden=!data.user.admin;
  if(!data.user.enabled){$('access-gate-message').textContent='Accesso in attesa di autorizzazione. Chiedi a chi gestisce l’app di abilitarti.';return false;}
  $('access-status').textContent='Accesso come '+data.user.name+' tramite Home Assistant.';
  $('diagnostics').textContent='Assistente '+data.version+' · Home Assistant';
  for(const [id,key,allowed]of [['theme','oc.theme',['auto','light','dark']],['font','oc.chat-font',['16','18','20']]]){
    const saved=preferences.getItem(key);if(allowed.includes(saved))$(id).value=saved;
    const apply=()=>{if(id==='theme')document.documentElement.dataset.theme=$(id).value;else document.documentElement.style.setProperty('--font',$(id).value+'px');};
    apply();$(id).onchange=()=>{apply();preferences.setItem(key,$(id).value);};
  }
  void renewIngressSession().catch(()=>{});
  return true;
}
async function loadPerformance(){
  const metrics=await api('/admin/performance');
  const rss=Math.round((metrics.memory?.rss||0)/1048576),chat=metrics.chat||{},access=ingressSessionState();
  $('performance').textContent=`Memoria: ${rss} MB · Richieste AI: ${chat.requests||0} · Errori: ${chat.errors||0}`+
    `\nRicerca web: ${metrics.search?.enabled?metrics.search.provider+' attiva':'non configurata'} · ${metrics.search?.requests||0} ricerche · Chat: ${metrics.store?.chats||0}`+
    (metrics.search?.lastError?'\nUltimo errore ricerca: '+metrics.search.lastError:'')+
    `\nUltima risposta: ${chat.lastDuration?Math.round(chat.lastDuration/100)/10+' s':'—'} · Modello: ${chat.lastModel||'—'}`+
    `\nRinnovo accesso: ${access.lastValidated?'automatico attivo':access.available?'in attesa':'riapri da Home Assistant'}`;
}
async function loadUsers(){
  const rows=await api('/admin/users'),list=$('user-list');list.replaceChildren();
  for(const user of rows){
    const row=node('div','user-entry'),content=node('div','row-content');
    content.append(node('strong','',user.name),node('p','help',user.admin?'Amministratore':user.enabled?'Abilitato':'In attesa'));
    row.append(content);
    if(!user.admin){const button=node('button','secondary',user.enabled?'Disabilita':'Abilita');button.onclick=guarded(async()=>{button.disabled=true;try{await api('/admin/users/'+encodeURIComponent(user.id),{enabled:!user.enabled},'PATCH');await loadUsers();}finally{button.disabled=false;}});row.append(button);}
    list.append(row);
  }
}

async function loadChatList(){
  state.chats=await api('/chats');
  const active=state.chat&&state.chats.find(chat=>chat.id===state.chat.id);
  if(state.chat&&!active){forgetChat(state.chat.id);cleanupStream();state.messages=[];state.files=[];$('prompt').value='';renderer.reset();state.chat=null;startDraft({focus:false});$('app').dataset.conversation='false';inform('Questa conversazione non è più disponibile.');return;}
  if(active){state.chat={...active};if($('app').dataset.conversation==='true')showConversation();}
  renderList();
}
function canDeleteChat(){return true;}
function renderList(){
  const openKey=openChatSwipeKey();closeChatSwipes();
  const trashed=state.chats.filter(chat=>chat.trashedAt);
  $('trash-count').textContent=String(trashed.length);$('empty-trash').disabled=!trashed.length;
  const target=$('chat-list'),search=$('search').value.toLocaleLowerCase();
  const rows=state.chats.filter(chat=>(state.tab==='trash'?!!chat.trashedAt:!chat.trashedAt)&&[chat.title,chat.preview].join(' ').toLocaleLowerCase().includes(search));
  target.replaceChildren();
  if(!rows.length){target.append(node('p','empty',search?'Nessuna chat trovata.':state.tab==='trash'?'Il cestino è vuoto. Le chat eliminate compariranno qui finché non deciderai di cancellarle definitivamente.':'Qui ritroverai le conversazioni. Inizia dalla barra in alto.'));return;}
  for(const chat of rows){
    const button=node('button','chat-row'+(state.chat?.id===chat.id?' active':''));
    if(state.chat?.id===chat.id)button.setAttribute('aria-current','true');
    const avatar=node('span','avatar',chat.title.trim().charAt(0).toUpperCase());avatar.setAttribute('aria-hidden','true');
    const content=node('span','row-content'),top=node('span','row-top');
    top.append(node('strong','',chat.title),node('time','',listTime(chat.updated)));
    content.append(top,node('div','row-preview',chat.preview||'Apri la conversazione'));
    button.append(avatar,content);button.onclick=guarded(()=>openChat(chat));
    const items=chat.trashedAt?[['restore','Ripristina','archive'],['purge','Elimina definitivamente','delete']]:[['trash','Elimina','delete']];
    const row=node('div','chat-swipe'),actions=node('div','chat-swipe-actions');
    for(const [type,label,kind]of items){
      const action=node('button','swipe-action '+kind);action.type='button';action.setAttribute('aria-label',label+' '+chat.title);
      action.append(svgIcon(kind==='delete'?'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6':'M4 8h16v12H4zM3 4h18v4H3zM10 12h4'),node('span','',label));
      action.onclick=()=>confirmChatAction(type,chat);actions.append(action);
    }
    row.append(actions,button);target.append(row);attachChatSwipe(row,button,actions,{key:chat.id,open:openKey===chat.id});
  }
}
function svgIcon(d){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);svg.append(path);return svg;}
$('search').oninput=renderList;$('trash-filter').onclick=()=>setTab('trash');

function draftKey(){return 'oc.draft:'+(state.chat?.id||'new');}
function saveDraft(){const key=draftKey();preferences.setItem(key,$('prompt').value);state.draftMemory.set(key,{files:[...state.files],scroll:$('messages').scrollTop});}
function restoreDraft(){const saved=state.draftMemory.get(draftKey());$('prompt').value=preferences.getItem(draftKey())||'';state.files=saved?.files?[...saved.files]:[];renderAttachments();resizePrompt();if(saved)requestAnimationFrame(()=>$('messages').scrollTop=saved.scroll);}
function setBusy(value,text='L’assistente sta lavorando…'){state.busy=value;$('activity').hidden=!value;$('activity').textContent=text;$('send').hidden=value;$('stop').hidden=!value;}
function showConversation(){
  if(readonly())$('prompt').blur();
  $('app').dataset.conversation='true';$('chat-footer').hidden=readonly();$('project-readonly').hidden=!readonly();
  $('project-readonly').textContent='Chat nel cestino · Sola lettura';
  $('chat-title').textContent=state.chat?.title||'Nuova chat';
  $('chat-subtitle').textContent=state.chat?'Assistente':'Foto, domande e ricerche';
  $('chat-avatar').textContent=($('chat-title').textContent[0]||'A').toUpperCase();
  $('chat-menu').hidden=!state.chat;
}
function cleanupStream(){clearTimeout(reconnectTimer);reconnectTimer=null;stream?.close();clearTimeout(refreshTimer);refreshTimer=null;}
async function openChat(chat){
  if(state.chat?.id===chat.id){showConversation();return;}
  saveDraft();cleanupStream();state.token++;const token=state.token;
  state.chat=chat;state.messages=[];state.hasMore=false;state.files=[];
  setBusy(false);showConversation();renderAttachments();renderMessages();restoreDraft();
  await loadMessages();
  if(token===state.token){restoreDraft();connect();}
}
$('back').onclick=()=>{saveDraft();$('app').dataset.conversation='false';$('prompt').blur();guarded(loadChatList)();};
function startDraft({focus=true}={}){
  saveDraft();cleanupStream();state.token++;
  state.chat=null;state.messages=[];state.hasMore=false;state.files=[];
  setBusy(false);renderer.reset();showConversation();renderMessages();renderAttachments();restoreDraft();
  connect();if(focus)$('prompt').focus();
}
$('compose').onclick=()=>startDraft();

async function loadAssistant(){
  const data=await api(route('assistant'));
  state.hasModel=!!data.model;
  if(!state.hasModel)inform('Nessun modello disponibile. Contatta chi gestisce l’app.');
}

function renderMessages(){renderer.render(state.messages,state.chat?.id||'draft',false);$('load-older').hidden=!state.hasMore;}
function scheduleRender(){if(!renderFrame)renderFrame=setTimeout(()=>{renderFrame=null;renderMessages();},50);}
async function loadMessages({older=false}={}){
  if(!state.chat)return;
  if(older&&(!state.hasMore||state.olderBusy))return;
  const before=older?state.messages[0]?.info?.id:undefined;
  const query='?limit=50'+(before?'&before='+encodeURIComponent(before):'');
  state.olderBusy=true;
  try{
    const data=await api(chatPath(state.chat.id,'messages')+query);const list=Array.isArray(data)?data:data.messages||[];
    state.hasMore=!!data.hasMore;
    if(older){const box=$('messages'),height=box.scrollHeight,top=box.scrollTop;state.messages=[...list,...state.messages];renderMessages();box.scrollTop=top+(box.scrollHeight-height);}
    else state.messages=list;
    renderMessages();
  }finally{state.olderBusy=false;}
}
$('load-older').onclick=guarded(()=>loadMessages({older:true}));
function queueRefresh(){if(!refreshTimer)refreshTimer=setTimeout(()=>{refreshTimer=null;guarded(loadMessages)();},250);}

function connect(){
  cleanupStream();if(document.hidden)return;
  const token=state.token;stream=new EventSource(apiBase+route('events'));let resync=false;
  stream.onopen=()=>{$('connection').textContent='Connesso';if(resync&&state.chat){resync=false;guarded(loadMessages)();}};
  stream.onerror=()=>{resync=true;$('connection').textContent='Riconnessione in corso…';if(stream.readyState===2){reconnectTimer=setTimeout(()=>{if(token===state.token&&!document.hidden)guarded(async()=>{await renewIngressSession();connect();if(state.chat)await loadMessages();})();},2000);}};
  stream.onmessage=event=>{
    if(token!==state.token)return;
    let data;try{data=JSON.parse(event.data);}catch{return;}
    const props=data.properties||{},sid=props.sessionID||props.part?.sessionID||props.info?.sessionID;
    if(sid&&sid!==state.chat?.id)return;
    if(data.type==='server.connected')return;
    if(data.type==='gateway.access'){saveDraft();cleanupStream();state.chat=null;state.messages=[];state.files=[];renderer.reset();if(props.disabled){$('app').hidden=true;$('access-gate').hidden=false;$('access-gate-message').textContent='Il tuo accesso è stato disabilitato. Contatta chi gestisce l’app.';}else{guarded(async()=>{await bootstrap();startDraft({focus:false});await loadChatList();})();}return;}
    if(data.type==='gateway.error'){inform(props.message);return;}
    if(data.type==='chat.search'){setBusy(true,props.state==='running'?'Cerco sul web…':props.count?`Ho trovato ${props.count} fonti, preparo la risposta…`:'Ricerca non disponibile, rispondo con le mie conoscenze…');return;}
    if(data.type==='project.updated'){guarded(loadChatList)();return;}
    if(data.type==='chat.deleted'){if(state.chat?.id===props.chatID){startDraft({focus:false});$('app').dataset.conversation='false';}guarded(loadChatList)();return;}
    if(data.type==='chat.trashed'||data.type==='chat.restored'){guarded(loadChatList)();return;}
    if(data.type==='session.status'){if(props.status?.type==='busy')setBusy(true);else if(props.status?.type==='idle'){setBusy(false);queueRefresh();guarded(loadChatList)();}return;}
    if(data.type==='session.idle'){setBusy(false);queueRefresh();guarded(loadChatList)();return;}
    if(data.type==='session.error'){setBusy(false);inform(props.message||'La risposta non è stata completata. Riprova.');queueRefresh();guarded(loadChatList)();return;}
    if(data.type==='message.updated'){const info=props.info;if(info?.sessionID!==state.chat?.id)return;const found=state.messages.find(message=>message.info.id===info.id);if(found)found.info=info;else state.messages.push({info,parts:[]});scheduleRender();return;}
    if(data.type==='message.part.updated'){const part=props.part,message=state.messages.find(row=>row.info.id===part?.messageID);if(message){const index=message.parts.findIndex(item=>item.id===part.id);if(index<0)message.parts.push(part);else message.parts[index]=part;scheduleRender();}return;}
    if(data.type==='message.part.delta'){const part=state.messages.find(row=>row.info.id===props.messageID)?.parts.find(item=>item.id===props.partID);if(part&&props.field==='text'){part.text=(part.text||'')+props.delta;scheduleRender();}return;}
    if(data.type.startsWith('message.'))queueRefresh();
  };
}

$('composer').onsubmit=guarded(async event=>{
  event.preventDefault();
  if(readonly()||state.busy||state.sending)return;
  const text=$('prompt').value.trim();
  if(!text&&!state.files.length)return;
  if(!state.hasModel){inform('L’assistente non è ancora pronto. Contatta chi gestisce l’app.');return;}
  const token=state.token;state.sending=true;setBusy(true,'Invio…');
  try{
    if(!state.chat){const created=await api(route('chats'),{});if(token!==state.token)return;state.chat={...created,title:'Nuova chat'};showConversation();connect();}
    const parts=[...(text?[{type:'text',text}]:[]),...state.files.map(file=>({type:'file',mime:file.mime,url:file.url,filename:file.filename}))];
    await api(chatPath(state.chat.id,'send'),{parts});
    $('prompt').value='';preferences.removeItem(draftKey());state.draftMemory.delete(draftKey());state.files=[];renderAttachments();resizePrompt();
    await loadChatList();
  }catch(error){setBusy(false);throw error;}
  finally{state.sending=false;}
});
$('stop').onclick=guarded(async()=>{if(!state.chat)return;await api(chatPath(state.chat.id,'abort'),{});setBusy(false);await loadMessages();});

function resizePrompt(){const input=$('prompt');input.style.height='auto';input.style.height=Math.min(input.scrollHeight,parseFloat(getComputedStyle(input).maxHeight)||140)+'px';}
function renderAttachments(){
  const target=$('attachments');target.replaceChildren();
  document.querySelector('.attach').dataset.count=String(state.files.length);
  state.files.forEach((file,index)=>{
    const card=node('div','attachment'),remove=node('button');const name=node('span','',file.filename||'Allegato');remove.append(name);
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','m6 6 12 12M6 18 18 6');icon.append(path);remove.append(icon);
    remove.type='button';remove.setAttribute('aria-label','Rimuovi '+file.filename);
    remove.onclick=()=>{state.files.splice(index,1);renderAttachments();};
    card.append(preview(file),remove);target.append(card);
  });
}
async function addFiles(input){
  try{for(const file of input.files){if(file.size>5*1024*1024)throw Error('Scegli un allegato più piccolo di 5 MB.');state.files.push({type:'file',...await attachmentData(file)});}renderAttachments();}
  finally{input.value='';}
}
$('file').onchange=guarded(()=>addFiles($('file')));
document.querySelector('.attach').onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();$('file').click();}};
$('prompt').oninput=()=>{resizePrompt();saveDraft();};
$('prompt').onkeydown=event=>{if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();$('composer').requestSubmit();}};
$('messages').onscroll=()=>{$('jump').hidden=$('messages').scrollHeight-$('messages').scrollTop-$('messages').clientHeight<100;};
$('jump').onclick=()=>{$('messages').scrollTop=$('messages').scrollHeight;$('jump').hidden=true;};

let pendingChatAction,chatActionBusy=false;
function forgetChat(id){preferences.removeItem('oc.draft:'+id);preferences.removeItem('oc.chat-model:'+id);preferences.removeItem('oc.web:'+id);state.draftMemory.delete('oc.draft:'+id);}
function confirmChatAction(type,chat){
  controls.close(false);closeChatSwipes();pendingChatAction={type,chat:chat?{...chat}:null};
  const labels={trash:'Elimina',restore:'Ripristina',purge:'Elimina definitivamente',empty:'Svuota cestino'},label=labels[type];
  if(type==='empty'){pendingChatAction.targets=state.chats.filter(row=>row.trashedAt).map(row=>({...row}));if(!pendingChatAction.targets.length)return;}
  $('chat-action-title').textContent=type==='empty'?'Svuotare il cestino?':label+' “'+chat.title+'”?';
  $('confirm-chat-action').textContent=label;$('confirm-chat-action').className=['purge','empty'].includes(type)?'primary destructive':'primary';
  $('chat-action-description').textContent=({trash:'La chat sarà spostata nel Cestino. Potrai ripristinarla oppure eliminarla definitivamente.',restore:'La chat tornerà nell’elenco Chat, mantenendo tutti i messaggi e le foto.',purge:'Messaggi e foto della chat saranno eliminati definitivamente. Questa operazione non è reversibile.',empty:'Saranno eliminate definitivamente '+(pendingChatAction.targets?.length||0)+' chat dal tuo cestino, con messaggi e foto. Questa operazione non è reversibile.'})[type];
  $('chat-action-dialog').showModal();$('cancel-chat-action').focus();
}
$('empty-trash').onclick=()=>confirmChatAction('empty');
$('chat-action-dialog').addEventListener('cancel',event=>{if(chatActionBusy)event.preventDefault();});
$('chat-action-form').onsubmit=guarded(async event=>{
  event.preventDefault();if(chatActionBusy||!pendingChatAction)return;
  chatActionBusy=true;$('confirm-chat-action').disabled=true;$('cancel-chat-action').disabled=true;
  const {type,chat,targets}=pendingChatAction;
  try{
    let result;
    if(type==='empty')result=await api('/trash/empty',{chatIDs:targets.map(row=>row.id)});
    else if(type==='purge')await api(chatPath(chat.id),undefined,'DELETE');
    else await api(chatPath(chat.id),{trashed:type==='trash'},'PATCH');
    await loadChatList();
    if(type==='purge')forgetChat(chat.id);
    if(type==='empty')for(const row of targets)if(!state.chats.some(item=>item.id===row.id))forgetChat(row.id);
    if(result?.incomplete){$('chat-action-dialog').close();inform('Eliminate '+result.deleted+' chat. '+result.error);return;}
    $('chat-action-dialog').close();
    if(chat&&state.chat?.id===chat.id&&(type==='trash'||type==='purge')){startDraft({focus:false});$('app').dataset.conversation='false';}
    inform(({trash:'Chat spostata nel cestino.',restore:'Chat ripristinata.',purge:'Chat eliminata definitivamente.',empty:'Cestino svuotato.'})[type]);
  }finally{chatActionBusy=false;$('confirm-chat-action').disabled=false;$('cancel-chat-action').disabled=false;}
});

$('chat-menu').setAttribute('aria-haspopup','menu');$('chat-menu').setAttribute('aria-expanded','false');
$('chat-menu').onclick=()=>{
  if(!state.chat)return;
  const trashed=!!state.chat.trashedAt;
  $('rename-chat').hidden=trashed;$('purge-chat').hidden=!trashed;$('trash-chat').querySelector('span').textContent=trashed?'Ripristina':'Elimina';
  controls.menu($('menu-dialog'),$('chat-menu'));
};
$('rename-chat').onclick=()=>{controls.close(false);$('rename-title').value=state.chat.title;$('rename-dialog').showModal();$('rename-title').focus();};
$('rename-form').onsubmit=guarded(async event=>{event.preventDefault();const updated=await api(chatPath(state.chat.id),{title:$('rename-title').value},'PATCH');state.chat={...state.chat,...updated};showConversation();$('rename-dialog').close();await loadChatList();});
$('trash-chat').onclick=()=>confirmChatAction(state.chat.trashedAt?'restore':'trash',state.chat);
$('purge-chat').onclick=()=>confirmChatAction('purge',state.chat);

installViewport({window,document,app:$('app'),composer:$('composer'),prompt:$('prompt'),resizePrompt});
window.addEventListener('pagehide',()=>{saveDraft();cleanupStream();});
window.addEventListener('pageshow',()=>guarded(async()=>{await renewIngressSession();if(state.chat)connect();})());
document.addEventListener('visibilitychange',()=>{if(document.hidden)cleanupStream();else guarded(async()=>{if(await renewIngressSession())clearAuthNotice();connect();await loadChatList();})();});
window.addEventListener('oc-auth-user-changed',()=>saveDraft());
window.setInterval?.(()=>{if(!document.hidden)void renewIngressSession().then(ok=>{if(ok){clearAuthNotice();if(stream?.readyState===2)connect();}}).catch(()=>{});},60000);

guarded(async()=>{
  if(!await bootstrap())return;
  startDraft({focus:false});
  await loadChatList();await loadAssistant();
  renderMessages();connect();
})();
