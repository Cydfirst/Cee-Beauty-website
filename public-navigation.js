(()=>{
const $=id=>document.getElementById(id);let ticket=0;
const visible=el=>!!el&&el.isConnected&&el.getClientRects().length>0&&!el.closest('[hidden]');
function land(el){if(!visible(el))return;const seq=++ticket;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(seq!==ticket||!visible(el))return;const header=document.querySelector('.site-header');const offset=header&&['fixed','sticky'].includes(getComputedStyle(header).position)?header.getBoundingClientRect().height:0;const top=Math.max(0,window.scrollY+el.getBoundingClientRect().top-offset-12);window.scrollTo({top,behavior:'instant'});}));}
window.ceeLand=land;
function cancel(){ticket++;}
window.addEventListener('wheel',cancel,{passive:true});window.addEventListener('touchstart',cancel,{passive:true});
function direct(){const d=$('directShop');if(!d)return;document.querySelector('[data-main-tab="direct"]')?.click();d.classList.remove('cee-feature-mode');const f=$('ceeDedicatedView');if(f)f.hidden=true;}
function route(hash){let key=hash.replace(/^#/,'');try{key=decodeURIComponent(key)}catch{return}if(!key)return;let target;
 if($('directShop')){
  if(key==='partnerShop'||key==='regirl'){document.querySelector('[data-main-tab="partners"]')?.click();target=$('partnerShop');}
  else if(['bag','cartPanel','wishlist','my-wishlist'].includes(key)){direct();const saved=key==='wishlist'||key==='my-wishlist';const p=$('cartPanel');p.hidden=false;if(window.ceeShowBagTab)window.ceeShowBagTab(saved?'saved':'bag',false);else $(saved?'ceeSavedTab':'ceeBagTab')?.click();if(!saved&&typeof cart!=='undefined')window.ceeAnalyticsViewCart?.(cart);target=p;}
  else if(['directShop','productSearch','ceeExperience'].includes(key)){direct();target=key==='directShop'&&new URLSearchParams(location.search).has('category')?($('productGrid')?.children.length?$('productGrid'):visible($('hairEditHeading'))?$('hairEditHeading'):$(key)):$(key);}
  else target=$(key);
 }else target=$(key);
 if(target)land(target);
}
window.ceeNavigateTo=key=>{const next='#'+key;if(location.hash!==next){history.pushState(null,'',next);window.dispatchEvent(new HashChangeEvent('hashchange'));}route(next);};
window.addEventListener('hashchange',()=>route(location.hash));
window.addEventListener('popstate',()=>route(location.hash));
document.addEventListener('click',event=>{const a=event.target.closest('a[href]');if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||a.target==='_blank'||a.hasAttribute('download'))return;let u;try{u=new URL(a.href,location.href)}catch{return}if(u.origin!==location.origin||u.pathname.replace(/\.html$/,'').replace(/\/$/,'')!==location.pathname.replace(/\.html$/,'').replace(/\/$/,'')||u.search!==location.search||!u.hash)return;const k=u.hash.slice(1);if(!$(k)&&!['bag','wishlist','my-wishlist','regirl'].includes(k))return;event.preventDefault();window.ceeNavigateTo(k);});
document.querySelectorAll('[data-main-tab]').forEach(b=>b.addEventListener('click',e=>{if(!e.isTrusted)return;const k=b.dataset.mainTab==='partners'?'partnerShop':'directShop';history.pushState(null,'','#'+k);window.dispatchEvent(new HashChangeEvent('hashchange'));route('#'+k);}));
let initial=location.hash;const settle=()=>{if(initial&&location.hash===initial&&!new URLSearchParams(location.search).has('product'))route(initial);};
settle();document.addEventListener('cee-catalog-ready',settle,{once:true});window.addEventListener('load',settle,{once:true});for(const type of ['wheel','touchstart','pointerdown','keydown'])window.addEventListener(type,()=>{initial='';},{once:true,passive:true});
})();
