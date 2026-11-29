import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {createModels} from '../models.mjs';

const tmp=await mkdtemp('/tmp/oc05-models-');
try{
  const options={allowed_models:['mock/vision'],providers:[{id:'mock',name:'Mock',type:'custom',api_key:'key',base_url:'https://example.test/v1',models:[{id:'vision',name:'Vision',image_input:true},{id:'text',name:'Text'}]}]};
  const models=await createModels({options,data:tmp,log:{warn(){}}});
  assert.equal(models.all.length,1);assert.equal(models.defaultModel,'mock/vision');assert.equal(models.get('mock/vision').image,true);assert.equal(models.get('mock/text'),null);
  assert.equal(models.get('mock/vision').kind,'compatible');
  const publicData=models.public();
  assert.deepEqual(publicData.providers.connected,['mock']);assert.equal(publicData.providers.all[0].models.vision.image,true);
  const all=await createModels({options:{providers:options.providers},data:tmp,log:{warn(){}}});
  assert.equal(all.all.length,2);assert.equal(all.defaultModel,'mock/vision');
  const empty=await createModels({options:{providers:[]},data:tmp,log:{warn(){}}});
  assert.equal(empty.all.length,0);assert.equal(empty.public().model,null);
  console.log('PASS: flat server-approved models, vision flags, allowed_models filtering, empty catalogue');
}finally{await rm(tmp,{recursive:true,force:true});}
