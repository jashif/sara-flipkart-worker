import {searchFlipkart, APIError} from './flipkart.mjs';
const securityHeaders={
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'self'; img-src 'self' https:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};
function responseHeaders(req,env) {
  const headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin',...securityHeaders});
  const origin=req.headers.get('Origin');
  if (origin && (origin===env.SARA_ORIGIN || origin===new URL(req.url).origin)){
    headers.set('Access-Control-Allow-Origin',origin);
    headers.set('Access-Control-Allow-Methods','GET, OPTIONS');
    headers.set('Access-Control-Allow-Headers','Accept');
  }
  return headers;
}
function reply(req,env,body,status=200){
  return new Response(JSON.stringify(body),{status,headers:responseHeaders(req,env)});
}
export function createWorker(search=searchFlipkart){
  return {async fetch(req,env){
    const u=new URL(req.url);
    const api=u.pathname.startsWith('/api/');
    if(!api){
      const asset=await env.ASSETS.fetch(req);
      const headers=new Headers(asset.headers);
      Object.entries(securityHeaders).forEach(([k,v])=>headers.set(k,v));
      return new Response(asset.body,{status:asset.status,statusText:asset.statusText,headers});
    }
    const origin=req.headers.get('Origin');
    if(origin && origin!==env.SARA_ORIGIN && origin!==u.origin) return reply(req,env,{error:'Origin not allowed'},403);
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:responseHeaders(req,env)});
    if(req.method!=='GET')return reply(req,env,{error:'GET only'},405);
    if(u.pathname==='/api/status')return reply(req,env,{mode:env.FK_AFFILIATE_ID&&env.FK_AFFILIATE_TOKEN?'live':'unconfigured'});
    if(u.pathname!=='/api/search')return reply(req,env,{error:'Unknown endpoint'},404);
    const query=(u.searchParams.get('q')||'').trim();
    if(!query||query.length>120)return reply(req,env,{error:'Enter a search term between 1 and 120 characters.'},400);
    if(!env.FK_AFFILIATE_ID||!env.FK_AFFILIATE_TOKEN)return reply(req,env,{error:'Server credentials are not configured.'},503);
    try{
      // Two approximate per-location Cloudflare limits. Never log IPs or tokens.
      const perIP=await env.SEARCH_PER_IP.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'});
      if(!perIP.success)return reply(req,env,{error:'Too many searches. Wait a minute and retry.'},429);
      const overall=await env.SEARCH_GLOBAL.limit({key:'catalog-search'});
      if(!overall.success)return reply(req,env,{error:'Search is busy. Wait a minute and retry.'},429);
      const products=await search({query,id:env.FK_AFFILIATE_ID,token:env.FK_AFFILIATE_TOKEN});
      return reply(req,env,{mode:'live',products});
    }catch(e){
      return reply(req,env,{error:e instanceof APIError?e.message:'Search temporarily unavailable.'},e instanceof APIError?e.status:502);
    }
  }};
}
export default createWorker();
