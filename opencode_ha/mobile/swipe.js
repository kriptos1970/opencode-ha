// A swipe only reveals actions. It never archives or deletes by itself.
let opened;const documents=new WeakSet();
export function swipeOffset(start,dx,width){return Math.max(-width,Math.min(0,start+dx));}
export function openChatSwipeKey(){return opened?.key;}
export function closeChatSwipes(){opened?.close();}
export function attachChatSwipe(row,content,actions,{key,open=false,document:doc=globalThis.document}={}){
 let offset=0,gesture,suppressClick=false;const width=()=>Math.min(actions.children.length*88,row.clientWidth*.65||176);
 function show(value){offset=value;content.style.transform=`translateX(${value}px)`;const visible=value<0;actions.inert=!visible;actions.setAttribute('aria-hidden',String(!visible));for(const b of actions.children)b.tabIndex=visible?0:-1;row.dataset.open=String(visible);}
 const api={key,close(){show(0);if(opened===api)opened=undefined;},open(){if(opened!==api)opened?.close();opened=api;show(-width());}};
 show(0);if(open)api.open();
 if(doc&&!documents.has(doc)){documents.add(doc);doc.addEventListener('pointerdown',event=>{if(opened&&!opened.row.contains(event.target))opened.close();},true);doc.addEventListener('keydown',event=>{if(event.key==='Escape'&&opened){const previous=opened;previous.close();previous.content.focus({preventScroll:true});}});}api.row=row;api.content=content;
 content.addEventListener('pointerdown',event=>{if(!['touch','pen'].includes(event.pointerType)||!event.isPrimary)return;suppressClick=false;gesture={id:event.pointerId,x:event.clientX,y:event.clientY,start:offset,locked:false};});
 content.addEventListener('pointermove',event=>{if(!gesture||event.pointerId!==gesture.id)return;const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  if(!gesture.locked){if(Math.max(Math.abs(dx),Math.abs(dy))<10)return;if(Math.abs(dy)>=Math.abs(dx)*.8||gesture.start===0&&dx>0){gesture=undefined;return;}gesture.locked=true;suppressClick=true;opened?.close();content.setPointerCapture?.(event.pointerId);row.classList.add('swiping');}
  if(event.cancelable)event.preventDefault();show(swipeOffset(gesture.start,dx,width()));
 });
 function finish(event,cancelled=false){if(!gesture||event.pointerId!==gesture.id)return;const g=gesture;gesture=undefined;row.classList.remove('swiping');if(!g.locked)return;if(content.hasPointerCapture?.(event.pointerId))content.releasePointerCapture?.(event.pointerId);if(cancelled?g.start<0:offset<-width()*.35)api.open();else api.close();}
 content.addEventListener('pointerup',event=>finish(event));content.addEventListener('pointercancel',event=>finish(event,true));
 content.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;return;}if(offset<0){event.preventDefault();event.stopImmediatePropagation();api.close();}},true);
 content.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();api.open();actions.children[0]?.focus({preventScroll:true});}else if(event.key==='Escape')api.close();});
 return api;
}
