import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {parseGoCatalog,resolveGoOptions} from '../catalog.mjs';
import {validateProviders} from '../providers.mjs';
const base='https://opencode.ai/inference/go/',secret='sk-test-only-catalog';
const families=[['chat-completions','openai/v1','custom'],['responses','openai/v1','openai'],['messages','anthropic/v1','anthropic'],['generate-content','google/v1beta','google']];
const catalog={data:families.map(([family,endpoint],i)=>({id:'model-'+i,name:'Modello '+i,type:'chat',capabilities:{tools:{supported:true}},modalities:{input:['text','image/png'],output:['text']},limit:{context:200000,output:32000},api:{[family]:{base_url:base+endpoint}}}))};
const tmp=await mkdtemp('/tmp/oc-go-catalog-');let calls=0;
try{
  const resolved=await resolveGoOptions({opencode_go_api_key:secret,providers:[],default_model:''},{cache:tmp+'/catalog.json',fetchImpl:async(url,options)=>{calls++;assert.equal(url,base+'v1/models');assert.equal(options.headers,undefined);return Response.json(catalog);}});
  assert.equal(calls,1);assert.equal(resolved.providers[0].models.length,4);assert.equal(resolved.default_model,'opencode-go/model-0');assert.ok(!(await readFile(tmp+'/catalog.json','utf8')).includes(secret));
  const cached=await resolveGoOptions({opencode_go_api_key:secret,providers:[]},{cache:tmp+'/catalog.json',fetchImpl:async()=>{throw Error('offline');}});assert.equal(cached.providers[0].models.length,4);
  const legacy=await resolveGoOptions({providers:[{id:'opencode-go',type:'custom',api_key:secret,base_url:base+'openai/v1',models:[{id:'old'}]}],default_model:'opencode-go/removed'},{fetchImpl:async()=>Response.json(catalog)});assert.equal(legacy.providers.length,1);assert.equal(legacy.providers[0].models.length,4);assert.equal(legacy.default_model,'opencode-go/model-0');
  assert.throws(()=>parseGoCatalog({data:[{...catalog.data[0],api:{'chat-completions':{base_url:'https://evil.test'}}}]}));
  const validated=validateProviders(resolved.providers,resolved.default_model);assert.equal(validated.length,1);assert.equal(validated[0].models.length,4);assert.equal(validated[0].type,'custom');
  console.log('PASS: API-key-only Go setup, automatic catalog, legacy settings, cache and validation without secrets, safe endpoints, four SDK families');
}finally{await rm(tmp,{recursive:true,force:true});}
