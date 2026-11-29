import assert from 'node:assert/strict';
import {markdown} from '../mobile/view.js';

class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.className='';this.parentNode=null;this.textContent='';}
 append(...items){for(const item of items){if(typeof item==='string'){this.children.push({textContent:item});continue;}if(item.tagName==='fragment'){this.append(...item.children);continue;}item.parentNode=this;this.children.push(item);}}
 setAttribute(){}
}
globalThis.document={createElement:tag=>new Element(tag),createDocumentFragment:()=>new Element('fragment'),createTextNode:text=>{const item=new Element('#text');item.textContent=text;return item;},getElementById:()=>new Element('dialog')};

const walk=(node,out=[])=>{out.push(node);for(const child of node.children||[])walk(child,out);return out;};
const all=text=>walk(markdown(text));
const textOf=node=>(node.textContent||'')+(node.children||[]).map(textOf).join('');

{
 const nodes=all('# Titolo\n\nTesto **grassetto** e *corsivo* con [link](https://example.test/a) e https://auto.test/b.\n\n- uno\n- due\n\n1. primo\n2. secondo\n\n> citazione\n\n```js\nconst x = 1;\n```\n\n| A | B |\n|---|---|\n| 1 | 2 |');
 assert.ok(nodes.some(n=>n.tagName==='h1'&&textOf(n)==='Titolo'));
 assert.ok(nodes.some(n=>n.tagName==='strong'&&textOf(n)==='grassetto'));
 assert.ok(nodes.some(n=>n.tagName==='em'&&textOf(n)==='corsivo'));
 const links=nodes.filter(n=>n.tagName==='a');
 assert.ok(links.some(n=>n.href==='https://example.test/a'&&n.target==='_blank'&&n.rel.includes('noopener')));
 assert.ok(links.some(n=>n.href==='https://auto.test/b'));
 assert.ok(nodes.some(n=>n.tagName==='ul'&&n.children.length===2));
 assert.ok(nodes.some(n=>n.tagName==='ol'&&n.children.length===2));
 assert.ok(nodes.some(n=>n.tagName==='blockquote'));
 assert.ok(nodes.some(n=>n.tagName==='pre'&&n.children[0]?.className==='language-js'));
 assert.ok(nodes.some(n=>n.tagName==='table'&&n.children.length===2));
}
{
 const nodes=all('[x](javascript:alert(1)) <script>alert(2)</script> ![img](data:image/png;base64,abc) [rotto](https://example.test');
 assert.equal(nodes.some(n=>n.tagName==='a'&&/^(javascript|data):/i.test(n.href||'')),false,'javascript/data links are not rendered as anchors');
 assert.equal(nodes.some(n=>n.tagName==='img'),false,'data images are rejected');
 assert.ok(textOf(nodes[0]).includes('<script>'));
 assert.ok(textOf(nodes[0]).includes('[rotto]'));
}
{
 const nodes=all('![pianta](https://example.test/pianta.jpg)');
 const image=nodes.find(n=>n.tagName==='img');
 assert.ok(image);assert.equal(image.src,'api/image?url=https%3A%2F%2Fexample.test%2Fpianta.jpg');assert.equal(image.alt,'pianta');
}
{
 const nodes=all('```js\nconst x = 1;');
 assert.ok(nodes.some(n=>n.tagName==='pre'),'unclosed code fence still renders');
}
console.log('PASS: Markdown headings, inline styles, links, autolinks, lists, quote, code, tables, images and XSS rejection');
