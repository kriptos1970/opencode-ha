import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('../mobile/style.css',import.meta.url),'utf8');
const luminance=hex=>{let h=hex.slice(1);if(h.length===3)h=[...h].map(c=>c+c).join('');const rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
for(const [theme,pattern] of [['light',/:root\{([^}]+)\}/],['dark',/:root\[data-theme=dark\]\{([^}]+)\}/]]){
 const colors=Object.fromEntries([...css.match(pattern)[1].matchAll(/--([\w-]+):(#[\da-f]+)(?=;|$)/gi)].map(m=>[m[1],m[2]]));
 for(const [fg,bg,min] of [['text','panel',4.5],['muted','panel',4.5],['muted','incoming',4.5],['muted','outgoing',4.5],['accent','tag',4.5],['on-accent','accent',4.5],['avatar-text','avatar',4.5],['header-text','header',4.5],['header-secondary','header',4.5],['text','selected',4.5],['line','panel',3],['line','soft',3],['accent','selected',3]]){
  const a=luminance(colors[fg]),b=luminance(colors[bg]),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  assert.ok(ratio>=min,`${theme}: ${fg}/${bg} ${ratio.toFixed(2)} < ${min}`);
 }
}
console.log('PASS: light and dark text contrast ≥4.5:1; essential control borders and selected indicators ≥3:1');
