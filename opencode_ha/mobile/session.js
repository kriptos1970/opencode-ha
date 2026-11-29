// Uses the authenticated HA parent connection. No access/refresh tokens are read or stored.
export function createIngressSession({window:win=globalThis.window,document:doc=globalThis.document,now=Date.now,slug='local_opencode_ha'}={}){
 let pending,lastAttempt=-Infinity,lastValidated=-Infinity,failed=false;
 function parentHass(){try{let frame=win;for(let i=0;i<4&&frame?.parent&&frame.parent!==frame;i++){frame=frame.parent;if(frame.location.origin!==win.location.origin)return;const root=frame.document.querySelector('home-assistant'),hass=root?.hass;if(typeof hass?.callWS==='function'&&hass.user?.id)return hass;}}catch{} }
 async function ws(hass,message){let timer;try{return await Promise.race([hass.callWS(message),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Connessione Home Assistant non disponibile.')),8000);})]);}finally{clearTimeout(timer);}}
 async function command(hass,type,payload,endpoint){try{return await ws(hass,{type,...payload});}catch(e){if(e?.code!=='unknown_command')throw e;return ws(hass,{type:'supervisor/api',method:'POST',endpoint,data:endpoint.endsWith('validate_session')?{session:payload.session}:{}});}}
 async function renew(expected,{force=false}={}){
  const hass=parentHass();if(!hass)return false;if(expected&&expected!==hass.user.id)throw Object.assign(Error('Utente Home Assistant cambiato.'),{code:'identity_changed'});
  if(pending)return pending;if(!force&&now()-lastValidated<45000)return true;if(failed&&now()-lastAttempt<30000)return false;
  const actorID=hass.user.id;lastAttempt=now();pending=(async()=>{try{
   const existing=doc.cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith('ingress_session='))?.slice(16);let valid=false;
   if(existing&&/^[A-Za-z0-9_-]{16,512}$/.test(existing)){try{await command(hass,'supervisor/ingress/validate_session',{session:existing},'/ingress/validate_session');valid=true;}catch(e){if(['unauthorized','forbidden','not_allowed'].includes(e?.code))throw e;}}
   if(!valid){const result=await command(hass,'supervisor/ingress/session',{slug},'/ingress/session'),session=result?.session;if(typeof session!=='string'||!/^[A-Za-z0-9_-]{16,512}$/.test(session))throw Error('Sessione non disponibile.');if(parentHass()?.user.id!==actorID)throw Object.assign(Error('Utente cambiato.'),{code:'identity_changed'});doc.cookie=`ingress_session=${session};path=/api/hassio_ingress/;SameSite=Strict${win.location.protocol==='https:'?';Secure':''}`;}
   if(parentHass()?.user.id!==actorID)throw Object.assign(Error('Utente cambiato.'),{code:'identity_changed'});lastValidated=now();failed=false;return true;
  }catch(e){failed=true;if(e?.code==='identity_changed')throw e;return false;}finally{pending=null;}})();return pending;
 }
 return {renew,status:()=>({available:!!parentHass(),lastValidated:Number.isFinite(lastValidated)?lastValidated:null})};
}
