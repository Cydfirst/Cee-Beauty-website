(() => {
 const main=document.getElementById('ceeMainProductPhoto');
 if(!main)return;
 const links=[...document.querySelectorAll('[data-cee-product-photo]')];
 for(const link of links)link.addEventListener('click',event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();main.src=link.href;for(const item of links)item.removeAttribute('aria-current');link.setAttribute('aria-current','true');});
 links[0]?.setAttribute('aria-current','true');
})();
