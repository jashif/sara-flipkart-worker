import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalize,searchFlipkart,SEARCH_ENDPOINT} from '../flipkart.mjs';
const fixture={productBaseInfoV1:{productId:'PID',title:'Fixture product',productBrand:'Fixture',maximumRetailPrice:{amount:300,currency:'INR'},flipkartSellingPrice:{amount:250,currency:'INR'},flipkartSpecialPrice:{amount:180,currency:'INR'},productUrl:'https://www.flipkart.com/example/p/123?affid=demo',imageUrls:{'400x400':'http://img.fkcdn.com/example.jpg'},inStock:true},productShippingInfoV1:{shippingCharges:{amount:0,currency:'INR'}}};
test('mapping and exact INR discount',()=>{const p=normalize(fixture);assert.equal(p.price,180);assert.equal(p.discount,40);assert.equal(p.shipping,0);assert.equal(p.image,'https://img.fkcdn.com/example.jpg');});
test('search endpoint, URL encoding and auth headers',async()=>{const products=await searchFlipkart({query:'face wash & soap',id:'demo',token:'test-token',fetchImpl:async(u,o)=>{assert.equal(u.origin+u.pathname,SEARCH_ENDPOINT);assert.equal(u.searchParams.get('query'),'face wash & soap');assert.equal(u.searchParams.get('resultCount'),'10');assert.equal(o.headers['Fk-Affiliate-Id'],'demo');assert.equal(o.headers['Fk-Affiliate-Token'],'test-token');assert.equal(o.redirect,'error');return new Response(JSON.stringify({productInfoList:[fixture]}));}});assert.equal(products.length,1);assert.equal(products[0].tracked,true);assert.equal(JSON.stringify(products).includes('test-token'),false);});
test('tracking mismatch and hostile link',async()=>{const p=await searchFlipkart({query:'a',id:'other',token:'t',fetchImpl:async()=>new Response(JSON.stringify({productInfoList:[fixture,{productBaseInfoV1:{...fixture.productBaseInfoV1,productUrl:'https://evil.com/'}}]}))});assert.equal(p[0].tracked,false);assert.equal(p[1].productUrl,null);});
test('missing credentials',async()=>{await assert.rejects(searchFlipkart({query:'a'}),e=>e.status===503);});
test('invalid search',async()=>{await assert.rejects(searchFlipkart({query:' ',id:'demo',token:'t'}),e=>e.status===400);});
test('auth and rate errors',async()=>{for(const status of [403,429])await assert.rejects(searchFlipkart({query:'x',id:'demo',token:'t',fetchImpl:async()=>new Response('',{status})}),e=>e.status===status);});
test('empty versus invalid response',async()=>{assert.deepEqual(await searchFlipkart({query:'x',id:'demo',token:'t',fetchImpl:async()=>new Response(JSON.stringify({productInfoList:[]}))}),[]);await assert.rejects(searchFlipkart({query:'x',id:'demo',token:'t',fetchImpl:async()=>new Response('{}')}),e=>e.status===502);});

test('live products envelope reported by user returns renderable products',async()=>{
  const products=await searchFlipkart({query:'face wash',id:'demo',token:'t',fetchImpl:async()=>
    new Response(JSON.stringify({products:[fixture,{...fixture,productBaseInfoV1:{...fixture.productBaseInfoV1,productId:'PID2',title:'Second fixture'}}]}))});
  assert.equal(products.length,2);
  assert.equal(products[0].title,'Fixture product');
  assert.equal(products[1].id,'PID2');
  assert.equal(products[0].tracked,true);
});
test('empty live results and malformed item handling',async()=>{
  const mock=(products)=>async()=>new Response(JSON.stringify({products}));
  assert.deepEqual(await searchFlipkart({query:'x',id:'demo',token:'t',fetchImpl:mock([])}),[]);
  await assert.rejects(searchFlipkart({query:'x',id:'demo',token:'t',fetchImpl:mock([{}])}),e=>e.status===502);
});
