import assert from 'node:assert/strict';
import {createSearch} from '../search.mjs';

const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
{
  const search=createSearch({web_search_provider:'none'});
  assert.equal(search.enabled,false);assert.match(search.info().reason,/non configurata/);
  assert.equal((await search.search('ciao')).results.length,0);
}
{
  const calls=[];
  const search=createSearch({web_search_provider:'tavily',web_search_api_key:'tvly-test',web_search_results:2},{fetchImpl:async(url,init)=>{calls.push({url:String(url),body:JSON.parse(init.body)});return response({results:[{title:'A',url:'https://example.test/a',content:'Primo risultato'},{title:'B',url:'https://example.test/b',content:'Secondo risultato'}],images:[{url:'https://example.test/a.jpg',title:'Foto A',description:'Una foto'}]});}});
  assert.equal(search.enabled,true);
  const outcome=await search.search('prezzo latte');
  assert.equal(outcome.results.length,2);assert.equal(outcome.images.length,1);assert.equal(outcome.images[0].title,'Foto A');assert.equal(outcome.results[0].title,'A');assert.equal(calls[0].body.query,'prezzo latte');assert.equal(calls[0].body.max_results,2);
  assert.equal(outcome.results[0].url,'https://example.test/a');
}
{
  let clock=1000,count=0;
  const search=createSearch({web_search_provider:'brave',web_search_api_key:'brave-test'},{now:()=>clock,fetchImpl:async()=>{count++;return response({error:'rate'},429);}});
  const first=await search.search('x');assert.match(first.error,/Troppe ricerche/);
  clock+=2000;const second=await search.search('x');assert.match(second.error,/Troppe ricerche/);assert.equal(count,1,'cooldown prevents a second upstream call');
}
{
  const html='<a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.test%2Fpianta">Come riconoscere &amp; curare</a><a class="result__snippet" href="#">Un <b>estratto</b> utile</a><a rel="nofollow" class="result__a" href="https://example.test/animale">Animali</a><a class="result__snippet">Secondo estratto</a>';
  const search=createSearch({web_search_provider:'duckduckgo',web_search_results:5},{fetchImpl:async()=>new Response(html,{status:200,headers:{'Content-Type':'text/html'}})});
  const outcome=await search.search('pianta');
  assert.equal(outcome.results.length,2);assert.equal(outcome.results[0].url,'https://example.test/pianta');assert.equal(outcome.results[0].title,'Come riconoscere & curare');assert.match(outcome.results[0].snippet,/estratto/);
}
{
  const search=createSearch({web_search_provider:'tavily',web_search_api_key:'bad'},{fetchImpl:async()=>response({error:'no'},401)});
  const outcome=await search.search('x');assert.match(outcome.error,/chiave/);
}
console.log('PASS: search disabled, Tavily results and images, rate-limit cooldown, DuckDuckGo parsing, invalid key');
