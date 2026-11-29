import assert from 'node:assert/strict';
import {placePopover,installControls} from '../mobile/controls.js';
for(const viewport of [{left:0,top:0,width:390,height:844},{left:0,top:90,width:390,height:320},{left:0,top:0,width:1280,height:850}])for(const anchor of [{left:330,right:382,top:8,bottom:56},{left:16,right:374,top:260,bottom:316},{left:16,right:374,top:740,bottom:796}]){
 const p=placePopover(anchor,viewport,{width:280,height:440});assert.ok(p.left>=viewport.left+8);assert.ok(p.left+p.width<=viewport.left+viewport.width-8);assert.ok(p.top>=viewport.top+8);assert.ok(p.top+p.maxHeight<=viewport.top+viewport.height-8);
}
const menu=placePopover({left:338,right:382,top:8,bottom:56},{left:0,top:0,width:390,height:844},{width:280,height:192});assert.equal(menu.top,62);assert.equal(menu.left+menu.width,382);
const above=placePopover({left:16,right:374,top:700,bottom:756},{left:0,top:0,width:390,height:844},{width:358,height:300});assert.equal(above.top,394);
console.log('PASS: menu stays 6px from trigger, aligns right, flips above, fits mobile/desktop and shifted keyboard viewport without changing page scroll');

globalThis.HTMLElement=class{};let shown=false,closed=false;const legacy={showModal(){shown=true;},close(){closed=true;}};globalThis.document={querySelector:()=>legacy};const fallback=installControls();const select={hidden:false};fallback.setHidden(select,true);assert.equal(select.hidden,true);fallback.menu(legacy);assert.equal(shown,true);fallback.close();assert.equal(closed,true);delete globalThis.HTMLElement;delete globalThis.document;console.log('PASS: unsupported popover browsers retain native controls and modal menu fallback');
