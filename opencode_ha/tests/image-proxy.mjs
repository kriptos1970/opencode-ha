import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {createImageProxy} from '../image-proxy.mjs';

const tmp=await mkdtemp('/tmp/oc05-image-proxy-');
try{
  const proxy=await createImageProxy({data:tmp});
  for(const url of ['http://127.0.0.1/x.png','http://10.0.0.1/x.png','http://169.254.169.254/latest/meta-data','http://[::1]/x.png','ftp://example.test/x.png','javascript:alert(1)']){
    await assert.rejects(()=>proxy.get(url),/non valido|non consentito/);
  }
  await assert.rejects(()=>proxy.get('http://localhost/x.png'),/non consentito/);
  console.log('PASS: image proxy rejects loopback, private, link-local, IPv6 local, non-http and localhost');
}finally{await rm(tmp,{recursive:true,force:true});}
