// Capture the README screenshots from the local preview.
//
//   1. node scripts/preview.mjs            (in another shell)
//   2. node scripts/capture-screenshots.mjs
//
// It drives headless Chrome over the DevTools protocol, so no browser
// extension or manual step is involved. The output goes to
// docs/screenshots/readme/ and is converted to JPEG when `sips` is available.

import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,rm,writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir=path.join(root,'docs','screenshots','readme');
const chrome=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base=process.env.PREVIEW_URL||'http://127.0.0.1:4199/mobile/';
const debugPort=Number(process.env.CHROME_PORT||9333);

const shots=[
  {name:'desktop-conversation',width:1440,height:900,dpr:1,mobile:false,openChat:true},
  {name:'phone-conversation',width:390,height:844,dpr:2,mobile:true,openChat:true},
  {name:'phone-chats',width:390,height:844,dpr:2,mobile:true,openChat:false}
];

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function waitFor(fn,{timeout=15000,interval=200}={}){
  const end=Date.now()+timeout;
  for(;;){
    try{const value=await fn();if(value)return value;}catch{}
    if(Date.now()>end)throw Error('timeout');
    await sleep(interval);
  }
}

class Session{
  constructor(ws){this.ws=ws;this.id=0;this.pending=new Map();ws.addEventListener('message',event=>{const data=JSON.parse(event.data);if(data.id&&this.pending.has(data.id)){const {resolve,reject}=this.pending.get(data.id);this.pending.delete(data.id);data.error?reject(Error(data.error.message)):resolve(data.result);}});}
  send(method,params={}){const id=++this.id;return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.ws.send(JSON.stringify({id,method,params}));});}
}

const profile=await mkdtemp(path.join(os.tmpdir(),'opencode-ha-chrome-'));
const browser=spawn(chrome,['--headless=new','--disable-gpu','--hide-scrollbars','--no-first-run','--no-default-browser-check',
  '--remote-debugging-port='+debugPort,'--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});

try{
  const version=await waitFor(async()=>{
    const response=await fetch('http://127.0.0.1:'+debugPort+'/json/version');
    return response.ok?response.json():null;
  });
  const target=await (await fetch('http://127.0.0.1:'+debugPort+'/json/new?'+encodeURIComponent(base),{method:'PUT'})).json();
  const ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve);ws.addEventListener('error',reject);});
  const session=new Session(ws);
  await session.send('Page.enable');
  await session.send('Runtime.enable');

  await mkdir(outDir,{recursive:true});
  console.log('Chrome',version.Browser);

  for(const shot of shots){
    await session.send('Emulation.setDeviceMetricsOverride',{width:shot.width,height:shot.height,deviceScaleFactor:shot.dpr,mobile:shot.mobile});
    await session.send('Page.navigate',{url:base});
    await sleep(1500);
    if(shot.openChat){
      await session.send('Runtime.evaluate',{expression:"[...document.querySelectorAll('.chat-row')].find(row=>row.textContent.includes('Bolletta'))?.click()",awaitPromise:true});
      await sleep(1200);
      await session.send('Runtime.evaluate',{expression:"const box=document.getElementById('messages');if(box)box.scrollTop=0;window.scrollTo(0,0)"});
      await sleep(400);
    }else{
      await session.send('Runtime.evaluate',{expression:"document.getElementById('back')?.click()",awaitPromise:true});
      await sleep(600);
    }
    await session.send('Runtime.evaluate',{expression:"const jump=document.getElementById('jump');if(jump){jump.hidden=true;jump.style.display='none'}"});
    const {data}=await session.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    const png=path.join(outDir,shot.name+'.png');
    await writeFile(png,Buffer.from(data,'base64'));
    const jpg=path.join(outDir,shot.name+'.jpg');
    const converted=spawnSync('sips',['-s','format','jpeg','-s','formatOptions','82',png,'--out',jpg],{stdio:'ignore'});
    if(converted.status===0){await rm(png);console.log('written',path.relative(root,jpg));}
    else console.log('written',path.relative(root,png));
  }
  ws.close();
}finally{
  browser.kill();
  await new Promise(resolve=>browser.once('exit',resolve));
  await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}
