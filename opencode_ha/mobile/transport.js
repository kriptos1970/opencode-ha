import {createIngressSession} from './session.js';
export class APIError extends Error{constructor(message,status,detail){super(message);this.status=status;this.detail=detail;}}
export function createAPI({base,fetchImpl=fetch,recover=async()=>false,onIdentityChange=()=>{}}){
 let identity,verification;
 const changed=()=>{onIdentityChange();throw new APIError('Utente cambiato. Riapri l’app.',401);};
 const check=response=>{const user=response.headers.get('X-OpenCode-User');if(user&&identity&&user!==identity)changed();if(user)identity=user;return user;};
 async function verify(){if(verification)return verification;verification=(async()=>{const response=await fetchImpl(base+'/bootstrap',{cache:'no-store'});if(!response.ok||!check(response))return false;return true;})().finally(()=>{verification=null;});return verification;}
 async function renew(force=false){try{return await recover(identity,{force});}catch(e){if(e?.code==='identity_changed')changed();return false;}}
 async function api(route,body,method){const options={method:method||(body===undefined?'GET':'POST'),headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)};if(identity&&!['GET','HEAD'].includes(options.method))options.headers['X-OpenCode-Expected-User']=identity;let response=await fetchImpl(base+route,options);const user=check(response);
  // Missing gateway identity proves the request was rejected before reaching our API.
  if([401,403].includes(response.status)&&!user&&await renew(true)&&await verify()){response=await fetchImpl(base+route,options);check(response);}
  let data;try{data=await response.json();}catch{data={error:'Il servizio non risponde. Riprova tra poco.'};}if(!response.ok){const expired=[401,403].includes(response.status)&&!response.headers.get('X-OpenCode-User');throw new APIError(expired?'Riapri l’app da Home Assistant per accedere.':data.error||'Non è stato possibile completare l’operazione.',expired?401:response.status);}return data;
 }
 return {api,renew};
}
export const apiBase=new URL('api',document.baseURI).pathname;
const session=createIngressSession();
const transport=createAPI({base:apiBase,recover:session.renew,onIdentityChange:()=>{window.dispatchEvent(new Event('oc-auth-user-changed'));location.reload();}});
export const api=transport.api;
export const renewIngressSession=transport.renew;
export const ingressSessionState=()=>session.status();
export const projectRoute=(id,suffix)=>'/projects/'+encodeURIComponent(id)+'/'+suffix;
export const chatRoute=(projectID,id,suffix='')=>'/projects/'+encodeURIComponent(projectID)+'/chats/'+encodeURIComponent(id)+(suffix?'/'+suffix:'');
