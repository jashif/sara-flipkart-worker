const $=id=>document.getElementById(id);
const money=n=>n===null||n===undefined?'Price unavailable':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
let products=[],mode='unconfigured',searched=false,request=0;
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x;};
function render(){
  const list=products.filter(p=>!$('stock').checked||p.inStock===true);
  const sort=$('sort').value;
  if(sort==='price')list.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity));
  if(sort==='discount')list.sort((a,b)=>(b.discount??-1)-(a.discount??-1));
  $('cards').replaceChildren();
  if(searched)$('summary').textContent=list.length?list.length+' matching '+(mode==='demo'?'sample':'')+' products.':'No matching products. Try another term or clear filters.';
  for(const p of list){
    const card=el('article',undefined,'card'), photo=el('div',undefined,'photo');
    if(p.image){let img=el('img');img.src=p.image;img.alt=p.title;img.loading='lazy';img.addEventListener('error',()=>photo.replaceChildren(el('span','Image unavailable')));photo.append(img);}
    else photo.append(el('span','No image available'));
    card.append(photo,el('div',p.brand||'Flipkart','brand'),el('h3',p.title));
    const price=el('div',money(p.price),'price');
    if(p.discount!==null&&p.mrp>p.price){price.append(el('del',money(p.mrp)),el('span',p.discount+'% off','discount'));}
    card.append(price,el('p',p.inStock===true?'In stock':p.inStock===false?'Out of stock':'Availability not provided','stock'));
    if(p.shipping!==null)card.append(el('p','Listed shipping: '+money(p.shipping),'stock'));
    const action=el('div',undefined,'action');
    if(p.productUrl&&p.tracked){const a=el('a','View on Flipkart');a.href=p.productUrl;a.target='_blank';a.rel='sponsored noopener noreferrer';action.append(a);}
    else action.append(el('small',mode==='demo'?'Demo only — no shopping link':'Tracking ID not verified — link withheld.'));
    card.append(action);$('cards').append(card);
  }
}
async function search(q){
  const seq=++request;$('submit').disabled=true;searched=false;products=[];render();$('summary').textContent='Searching…';
  try{const r=await fetch('/api/search?q='+encodeURIComponent(q));const body=await r.json();if(seq!==request)return;if(!r.ok)throw Error(body.error||'Search failed');products=body.products;mode=body.mode;searched=true;render();}
  catch(e){if(seq===request)$('summary').textContent=e.message;}
  finally{if(seq===request)$('submit').disabled=false;}
}
$('search').addEventListener('submit',e=>{e.preventDefault();search($('query').value.trim());});
document.querySelectorAll('[data-q]').forEach(b=>b.addEventListener('click',()=>{$('query').value=b.dataset.q;search(b.dataset.q);}));
$('stock').addEventListener('change',render);$('sort').addEventListener('change',render);
fetch('/api/status').then(r=>r.json()).then(s=>{mode=s.mode;$('mode').textContent=mode==='demo'?'Demo mode: sample products only, not real offers.':mode==='live'?'Credentials configured. Search to verify live access.':'API credentials not configured. Add your tracking ID and token to the server environment.';}).catch(()=>$('mode').textContent='Could not check connection.');
