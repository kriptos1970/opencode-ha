import assert from 'node:assert/strict';
import {createRenderer} from '../mobile/view.js';
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.parentNode=null;this.className='';this.scrollHeight=200;this.scrollTop=0;this.clientHeight=100;this.hidden=false;}
 append(...items){for(const item of items){if(typeof item==='string')continue;if(item.tagName==='fragment'){this.append(...item.children);continue;}item.remove?.();item.parentNode=this;this.children.push(item);}}
 remove(){if(this.parentNode){const list=this.parentNode.children;list.splice(list.indexOf(this),1);this.parentNode=null;}}
 replaceChildren(...items){for(const child of this.children)child.parentNode=null;this.children=[];this.append(...items);}
 replaceWith(item){const p=this.parentNode,index=p.children.indexOf(this);item.remove();p.children[index]=item;item.parentNode=p;this.parentNode=null;}
 insertBefore(item,before){item.remove();const i=before?this.children.indexOf(before):this.children.length;item.parentNode=this;this.children.splice(i,0,item);}
 querySelector(selector){return this.children.find(child=>child.className===selector.slice(1))||null;}
 setAttribute(){}
}
const messages=new Element('main'),jump=new Element('button');let created=0;
globalThis.document={getElementById:id=>id==='messages'?messages:jump,createElement:tag=>{created++;return new Element(tag);},createDocumentFragment:()=>new Element('fragment'),createTextNode:text=>({textContent:text})};
const rows=Array.from({length:100},(_,i)=>({info:{id:'m'+i,role:i%2?'user':'assistant',time:{created:Date.now()}},parts:[{id:'p'+i,type:'text',text:'Messaggio '+i}]}));
const renderer=createRenderer();renderer.render(rows,'chat');const before=created,first=messages.children[1];for(let i=0;i<100;i++){rows[99].parts[0].text+='!';renderer.render(rows,'chat');}
assert.equal(messages.children[1],first);assert.ok(created-before<1000); // bounded work for the changed bubble, not 100 full histories
assert.equal(messages.scrollTop,0);assert.equal(jump.hidden,false);
messages.scrollTop=messages.scrollHeight-messages.clientHeight;renderer.render(rows,'chat');assert.equal(jump.hidden,true);
renderer.render(rows.slice(0,1),'other-chat');assert.equal(messages.children.length,2);
console.log('PASS: 100 streamed updates replace only the changed bubble, preserve scroll while reading, and reset on conversation switch');
