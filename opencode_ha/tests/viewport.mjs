import {installViewport} from '../mobile/viewport.js';
import assert from 'node:assert/strict';
const queue=new Map(),listeners={},touch={};let id=0,measures=0,scrollWrites=0;
const app={style:{},dataset:{},addEventListener:(n,f)=>touch[n]=f},prompt={scrollHeight:44,clientHeight:44,scrollTop:0,selectionStart:0,selectionEnd:0,parentElement:app};
const win={innerHeight:844,visualViewport:{height:460,offsetTop:0,scale:1,addEventListener:(n,f)=>listeners[n]=f},requestAnimationFrame:f=>{queue.set(++id,f);return id;},cancelAnimationFrame:i=>queue.delete(i),addEventListener:()=>{},setTimeout:()=>{},scrollTo:()=>scrollWrites++};
installViewport({window:win,document:{addEventListener:()=>{}},app,composer:{},prompt,resizePrompt:()=>measures++});
function flush(){for(const [key,f]of queue){queue.delete(key);f();}}flush();for(let i=0;i<200;i++){listeners.scroll();flush();}assert.equal(scrollWrites,0);assert.equal(measures,1);
function drag(target,delta=-60,{x=0,multiple=false}={}){let blocked=false;touch.touchstart({touches:[{clientY:300,clientX:0}]});touch.touchmove({touches:multiple?[{clientY:300+delta,clientX:x},{clientY:290,clientX:20}]:[{clientY:300+delta,clientX:x}],target,cancelable:true,preventDefault:()=>blocked=true});return blocked;}
assert.ok(drag(prompt));prompt.scrollHeight=200;assert.equal(drag(prompt),false);prompt.scrollTop=156;assert.ok(drag(prompt));assert.equal(drag(prompt,-60,{multiple:true}),false);assert.equal(drag(prompt,-10,{x:70}),false);prompt.selectionStart=1;prompt.selectionEnd=4;assert.equal(drag(prompt),false);
const list={scrollHeight:1000,clientHeight:400,scrollTop:300,matches:()=>true,parentElement:app};const child={parentElement:list};assert.equal(drag(child),false);list.scrollTop=600;assert.ok(drag(child));assert.equal(drag(child,60),false);list.scrollTop=0;assert.ok(drag(child,60));assert.equal(drag(child),false);
win.visualViewport.height=844;listeners.resize();flush();assert.equal(app.dataset.keyboard,'false');assert.equal(drag(child,60),false);
win.self=win;win.top={};installViewport({window:win,document:{addEventListener:()=>{}},app,composer:{},prompt,resizePrompt:()=>{}});assert.equal(app.dataset.embedded,'true');win.top=win;installViewport({window:win,document:{addEventListener:()=>{}},app,composer:{},prompt,resizePrompt:()=>{}});assert.equal(app.dataset.embedded,'false');
console.log('PASS: 200 viewport events without feedback; composer/list edges contained; normal scrolling, selection, horizontal gestures and pinch preserved');
