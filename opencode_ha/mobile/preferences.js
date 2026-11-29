// Preferences and drafts are scoped to the Home Assistant identity on this device.
let userID;
export const preferences={bind(id){if(typeof id!=='string'||!id)throw Error('Identità non disponibile.');userID=id;},getItem(key){return userID?localStorage.getItem('oc.user:'+encodeURIComponent(userID)+':'+key):null;},setItem(key,value){if(userID)localStorage.setItem('oc.user:'+encodeURIComponent(userID)+':'+key,value);},removeItem(key){if(userID)localStorage.removeItem('oc.user:'+encodeURIComponent(userID)+':'+key);}};
