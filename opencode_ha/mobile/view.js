import {imagePreviewUrl} from './images.js';
export const $=id=>document.getElementById(id);
export function node(tag,className,text){const item=document.createElement(tag);if(className)item.className=className;if(text!==undefined)item.textContent=text;return item;}
export function dateLabel(time){if(!time)return '';const date=new Date(time),today=new Date(),yesterday=new Date();yesterday.setDate(today.getDate()-1);if(date.toDateString()===today.toDateString())return 'Oggi';if(date.toDateString()===yesterday.toDateString())return 'Ieri';return date.toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'});}
export function timeLabel(time){return time?new Date(time).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):'';}
export function listTime(time){return dateLabel(time)==='Oggi'?timeLabel(time):dateLabel(time)==='Ieri'?'Ieri':new Date(time||Date.now()).toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit'});}
function safeURL(value){try{const url=new URL(String(value));return ['http:','https:'].includes(url.protocol)?url.href:null;}catch{return null;}}
function imageURL(value){const url=safeURL(value);return url?'api/image?url='+encodeURIComponent(url):null;}
function appendInline(parent,text){
 const pattern=/(!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\))|(\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\))|(`([^`]+)`)|(\*\*([^*]+)\*\*)|(\*([^*\n]+)\*)|(_([^_\n]+)_)|(https?:\/\/[^\s<>]+)/g;
 let last=0,match;
 const plain=value=>{if(value)parent.append(document.createTextNode(value));};
 while((match=pattern.exec(text))){
  plain(text.slice(last,match.index));last=pattern.lastIndex;
  if(match[1]){
   const url=imageURL(match[3]);
   if(url){const button=node('button','md-image-button');button.type='button';button.setAttribute('aria-label','Apri immagine: '+(match[2]||'immagine'));const img=node('img','md-image');img.src=url;img.alt=match[2]||'Immagine';img.loading='lazy';img.decoding='async';img.onerror=()=>button.replaceWith(node('span','','Immagine non disponibile'));button.append(img);button.onclick=()=>{$('image-caption').textContent=match[2]||'Immagine';$('image-full').src=url;$('image-full').alt=match[2]||'';$('image-viewer').showModal();};parent.append(button);}
   else plain(match[0]);
  }else if(match[4]){
   const url=safeURL(match[6]);
   if(url){const link=node('a','md-link',match[5]||url);link.href=url;link.target='_blank';link.rel='noopener noreferrer';parent.append(link);}
   else plain(match[0]);
  }else if(match[7])parent.append(node('code','',match[8]));
  else if(match[9]){const strong=node('strong');appendInline(strong,match[10]);parent.append(strong);}
  else if(match[11]){const em=node('em');appendInline(em,match[12]);parent.append(em);}
  else if(match[13]){const em=node('em');appendInline(em,match[14]);parent.append(em);}
  else if(match[15]){
   let url=match[15];const trimmed=url.replace(/[.,;:!?)]+$/,''),suffix=url.slice(trimmed.length);url=trimmed;
   const safe=safeURL(url);
   if(safe){const link=node('a','md-link',url);link.href=safe;link.target='_blank';link.rel='noopener noreferrer';parent.append(link);}
   else plain(url);
   plain(suffix);
  }
 }
 plain(text.slice(last));
}
function tableRow(line){return line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(cell=>cell.trim());}
function isSeparator(line){return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line);}
function isTableRow(line){return /^\s*\|.*\|\s*$/.test(line);}
function blockStart(lines,index){
 const line=lines[index]||'';
 return /^```/.test(line)||/^#{1,6}\s+/.test(line)||/^\s*>/.test(line)||/^\s*([-*+]|\d+\.)\s+/.test(line)||/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)||(isTableRow(line)&&isSeparator(lines[index+1]||''));
}
export function markdown(text){
 const fragment=document.createDocumentFragment();
 const lines=String(text??'').replace(/\r\n?/g,'\n').split('\n');
 let index=0;
 const blank=line=>!line.trim();
 while(index<lines.length){
  const line=lines[index];
  if(blank(line)){index++;continue;}
  if(/^```/.test(line)){
   const language=line.slice(3).trim(),code=[];
   index++;
   while(index<lines.length&&!/^```/.test(lines[index]))code.push(lines[index++]);
   if(index<lines.length)index++;
   const pre=node('pre'),codeNode=node('code','',code.join('\n'));
   if(language)codeNode.className='language-'+language.replace(/[^\w-]/g,'');
   pre.append(codeNode);fragment.append(pre);continue;
  }
  const heading=line.match(/^(#{1,6})\s+(.*)$/);
  if(heading){const h=node('h'+heading[1].length,'md-heading');appendInline(h,heading[2]);fragment.append(h);index++;continue;}
  if(/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)){fragment.append(node('hr'));index++;continue;}
  if(/^\s*>/.test(line)){
   const quote=[];
   while(index<lines.length&&/^\s*>/.test(lines[index]))quote.push(lines[index++].replace(/^\s*>\s?/,''));
   const box=node('blockquote');box.append(markdown(quote.join('\n')));fragment.append(box);continue;
  }
  if(isTableRow(line)&&isSeparator(lines[index+1]||'')){
   const header=tableRow(line),rows=[];index+=2;
   while(index<lines.length&&isTableRow(lines[index]))rows.push(tableRow(lines[index++]));
   const table=node('table','md-table'),head=node('thead'),headRow=node('tr');
   for(const cell of header){const th=node('th');appendInline(th,cell);headRow.append(th);}
   head.append(headRow);table.append(head);
   if(rows.length){const body=node('tbody');for(const row of rows){const tr=node('tr');for(const cell of row){const td=node('td');appendInline(td,cell);tr.append(td);}body.append(tr);}table.append(body);}
   fragment.append(table);continue;
  }
  const list=line.match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
  if(list){
   const ordered=/\d/.test(list[1]),listNode=node(ordered?'ol':'ul','md-list');
   while(index<lines.length){
    const item=lines[index].match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
    if(!item||(/\d/.test(item[1]))!==ordered)break;
    const li=node('li');appendInline(li,item[2]);listNode.append(li);index++;
    while(index<lines.length&&!blank(lines[index])&&!blockStart(lines,index)){li.append(node('br'));appendInline(li,lines[index++]);}
   }
   fragment.append(listNode);continue;
  }
  const paragraph=[];
  while(index<lines.length&&!blank(lines[index])&&!blockStart(lines,index))paragraph.push(lines[index++]);
  if(!paragraph.length)paragraph.push(lines[index++]);
  const p=node('p');
  paragraph.forEach((value,position)=>{if(position)p.append(node('br'));appendInline(p,value);});
  fragment.append(p);
 }
 return fragment;
}
export function preview(file){const url=imagePreviewUrl(file);if(!url)return node('span','', file.filename||'Allegato');const button=node('button','image-preview');button.type='button';button.setAttribute('aria-label','Apri immagine: '+(file.filename||'Allegato'));const img=node('img');img.src=url;img.alt=file.filename||'Immagine allegata';img.loading='lazy';img.decoding='async';img.onerror=()=>button.replaceWith(node('span','','Immagine non visualizzabile'));button.append(img);button.onclick=()=>{$('image-caption').textContent=img.alt;$('image-full').src=url;$('image-full').alt=img.alt;$('image-viewer').showModal();};return button;}
const tools={bash:'Esecuzione di un’attività',read:'Consultazione del progetto',edit:'Aggiornamento del progetto',write:'Aggiornamento del progetto',webfetch:'Consultazione di una risorsa',websearch:'Ricerca di informazioni',glob:'Ricerca nel progetto',grep:'Ricerca nel progetto'};
function bubble(message,advanced){const row=node('article','message '+(message.info.role==='user'?'user':'assistant'));if(message.info.role==='user'&&message.info.authorName)row.append(node('strong','message-author',message.info.authorName));for(const part of message.parts||[]){if(part.type==='text')row.append(markdown(part.text||''));if(part.type==='file')row.append(preview(part));if(part.type==='tool'){
  const detail=node('details','tool'),summary=node('summary','',tools[part.tool]||'Attività sul progetto');summary.append(document.createTextNode(part.state?.status==='completed'?' · Completata':part.state?.status==='error'?' · Non completata':' · In corso'));detail.append(summary,node('p','help',part.state?.status==='error'?'L’attività non è stata completata. Puoi chiedere all’assistente come continuare.':'L’assistente sta lavorando per la tua richiesta.'));if(advanced)detail.append(node('pre','',part.state?.output||part.state?.error||JSON.stringify(part.state?.input||{},null,2)));row.append(detail);
}}if(message.info.error)row.append(node('p','help','La risposta non è stata completata. Riprova o chiedi aiuto a chi gestisce l’app.'));if(message.info.interrupted)row.append(node('p','help','Risposta interrotta.'));if(message.info.sources?.length){const sources=node('div','sources');sources.append(node('p','sources-title','Fonti'));for(const item of message.info.sources){const link=node('a','',item.title||item.url);link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';sources.append(link);}row.append(sources);}if(message.info.images?.length){const gallery=node('div','image-gallery'),seen=new Set();for(const item of message.info.images){const url=imageURL(item.url);if(!url||seen.has(url))continue;seen.add(url);const card=node('div','image-card'),button=node('button','image-preview');button.type='button';button.setAttribute('aria-label','Apri immagine: '+(item.title||'immagine'));const img=node('img');img.src=url;img.alt=item.title||'Immagine dal web';img.loading='lazy';img.decoding='async';img.onerror=()=>card.remove();button.append(img);button.onclick=()=>{$('image-caption').textContent=item.title||'Immagine';$('image-full').src=url;$('image-full').alt=item.title||'';$('image-viewer').showModal();};card.append(button);if(item.title)card.append(node('p','image-caption-text',item.title));gallery.append(card);}if(gallery.children.length)row.append(gallery);}const time=message.info.time?.created;if(time)row.append(node('time','message-time',timeLabel(time)));return row;}
export function createRenderer(){let cache=new Map(),context='';return {reset(){context='';cache.clear();},render(messages,key,advanced=false){const list=$('messages'),nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<100;if(context!==key){list.replaceChildren();cache.clear();context=key;}if(!messages.length){if(!list.querySelector('.welcome')){const welcome=node('div','welcome');welcome.append(node('h2','','Che cosa vuoi sapere?'),node('p','','Scatta una foto a un prodotto, a una pianta o a un animale, oppure scrivi una domanda. Posso anche cercare sul web, se lo attivi.'));list.replaceChildren(welcome);}return;}list.querySelector('.welcome')?.remove();let lastDay='',position=0;const retained=new Set();
function place(id,signature,build){retained.add(id);let entry=cache.get(id);if(!entry||entry.signature!==signature){const el=build();entry?.element.replaceWith(el);entry={element:el,signature};cache.set(id,entry);}if(list.children[position]!==entry.element)list.insertBefore(entry.element,list.children[position]||null);position++;}
for(const message of messages){const day=dateLabel(message.info.time?.created);if(day&&day!==lastDay){lastDay=day;place('day:'+message.info.id,day,()=>node('div','day',day));}const signature=JSON.stringify({info:message.info,advanced,parts:(message.parts||[]).map(p=>p.type==='file'?{id:p.id,type:p.type,mime:p.mime,filename:p.filename,urlLength:p.url?.length}:p)});place(message.info.id,signature,()=>bubble(message,advanced));}
for(const [id,entry]of cache)if(!retained.has(id)){entry.element.remove();cache.delete(id);}if(nearBottom)list.scrollTop=list.scrollHeight;$('jump').hidden=nearBottom;
}};}
