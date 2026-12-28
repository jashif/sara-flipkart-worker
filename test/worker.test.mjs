import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../worker.mjs';
const site='https://shop-with-sara.alpineebony12.chatgpt.site';
const env={SARA_ORIGIN:site,FK_AFFILIATE_ID:'test-id',FK_AFFILIATE_TOKEN:'secret-token',
  SEARCH_PER_IP:{limit:async()=>({success:true})},SEARCH_GLOBAL:{limit:async()=>({success:true})},
  ASSETS:{fetch:async()=>new Response('index',{headers:{'Content-Type':'text/html'}})}};
const mock=async({query,id,token})=>{assert.equal(query,'face wash');assert.equal(id,'test-id');assert.equal(token,'secret-token');return [{id:'PID',title:'Fixture',price:199,tracked:true}];};
const worker=createWorker(mock);
const req=(path,origin=site)=>new Request('https://sara-worker.example'+path,{headers:{Origin:origin}});
test('worker passes search and allows exact Sara origin',async()=>{
  const res=await worker.fetch(req('/api/search?q=face%20wash'),env);
  assert.equal(res.status,200);assert.equal(res.headers.get('Access-Control-Allow-Origin'),site);
  const body=await res.text();assert.equal(JSON.parse(body).products[0].title,'Fixture');assert.ok(!body.includes('secret-token'));
});
test('reject unauthorized origin',async()=>{const res=await worker.fetch(req('/api/search?q=face%20wash','https://other.example'),env);assert.equal(res.status,403);assert.equal(res.headers.get('Access-Control-Allow-Origin'),null);});
test('missing token and invalid query',async()=>{assert.equal((await worker.fetch(req('/api/search?q=face%20wash'),{...env,FK_AFFILIATE_TOKEN:''})).status,503);assert.equal((await worker.fetch(req('/api/search?q='),env)).status,400);});
test('rate limiting blocks before API calls',async()=>{
  const w=createWorker(async()=>{throw Error('should not be called');});
  assert.equal((await w.fetch(req('/api/search?q=face%20wash'),{...env,SEARCH_PER_IP:{limit:async()=>({success:false})}})).status,429);
});
test('asset binding and status',async()=>{const r=await worker.fetch(req('/'),env);assert.equal(await r.text(),'index');assert.ok(r.headers.get('content-security-policy'));assert.deepEqual(await (await worker.fetch(req('/api/status'),env)).json(),{mode:'live'});});
test('CORS preflight',async()=>{let r=await worker.fetch(new Request('https://sara-worker.example/api/search',{method:'OPTIONS',headers:{Origin:site}}),env);assert.equal(r.status,204);assert.equal(r.headers.get('Access-Control-Allow-Origin'),site);});
