// Keep keyboard geometry in sync without writing to window scroll position.
export function installViewport({window:win,document:doc,app,composer,prompt,resizePrompt}){
  app.dataset.embedded=String(win.self!==win.top);
  let frame,lastHeight,lastKeyboard,startY=0,startX=0;
  const viewport=()=>{
    win.cancelAnimationFrame(frame);
    frame=win.requestAnimationFrame(()=>{
      const visible=win.visualViewport;
      if(visible&&Math.abs(visible.scale-1)>.05)return;
      const height=Math.round(visible?.height||win.innerHeight),keyboard=!!visible&&win.innerHeight-visible.height>120;
      const transform='translate3d(0,'+Math.round(visible?.offsetTop||0)+'px,0)';
      if(app.style.height!==height+'px')app.style.height=height+'px';
      if(app.style.transform!==transform)app.style.transform=transform;
      if(app.dataset.keyboard!==String(keyboard))app.dataset.keyboard=String(keyboard);
      if(height!==lastHeight||keyboard!==lastKeyboard)resizePrompt();
      lastHeight=height;lastKeyboard=keyboard;
    });
  };
  // Do not cancel taps, pinch zoom, or scrolling inside a long message draft.
  app.addEventListener('touchstart',event=>{if(event.touches.length===1){startY=event.touches[0].clientY;startX=event.touches[0].clientX;}},{passive:true});
  app.addEventListener('touchmove',event=>{
    if(app.dataset.keyboard!=='true'||event.touches.length!==1||!event.cancelable)return;
    const delta=event.touches[0].clientY-startY;
    const horizontal=event.touches[0].clientX-startX;
    if(Math.abs(delta)<8||Math.abs(horizontal)>Math.abs(delta))return;
    if(event.target===prompt&&prompt.selectionStart!==prompt.selectionEnd)return;
    // Allow a vertical gesture only when an inner scrolling surface can consume it.
    // iOS may otherwise pan the visual viewport even with overflow:hidden on body.
    let surface=event.target;
    while(surface&&surface!==app){
      if(surface===prompt||surface.matches?.('#messages,.scroll-list,.settings')){
        const max=surface.scrollHeight-surface.clientHeight;
        if(max>1&&((delta<0&&surface.scrollTop<max-1)||(delta>0&&surface.scrollTop>1)))return;
      }
      surface=surface.parentElement;
    }
    event.preventDefault();
  },{passive:false});
  win.visualViewport?.addEventListener('resize',viewport);
  win.visualViewport?.addEventListener('scroll',viewport);
  win.addEventListener('resize',viewport);
  win.addEventListener('pageshow',viewport);
  doc.addEventListener('focusin',()=>{viewport();win.setTimeout(viewport,350);});
  doc.addEventListener('focusout',()=>{viewport();win.setTimeout(viewport,350);});
  viewport();return viewport;
}
