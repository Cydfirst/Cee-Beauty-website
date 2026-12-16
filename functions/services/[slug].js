
import {loadServiceCatalog,publicCatalog} from '../_shared/service-manager.js';
import {shell} from '../_shared/journal-render.js';
import {esc,origin} from '../_shared/journal-store.js';

export async function onRequestGet({env,params}){
 try{
 const s=publicCatalog(await loadServiceCatalog(env.DB)),c=s.categories.find(c=>c.id===params.slug);
 if(!c)return new Response('Service not found',{status:404});

 const rows=s.treatments.filter(r=>r.categoryId===c.id);

 const text=(label,v)=>v?`<section class="j-reading-section"><h2>${label}</h2>${v.split(/\n+/).map(p=>`<p>${esc(p)}</p>`).join('')}</section>`:'';

 const location=c.mode==='home'?'Home service only':c.mode==='studio'?'Studio appointments only':'Studio or home service, depending on the treatment';

 const body=`<main class="cee-service-guide j-wrap">
 <a class="j-link" href="/services">← All services</a>
 <div class="j-feature">
 <div class="j-feature-copy">
 <p class="j-meta">Cee Beauty Aesthetics · Igboefon, Lekki</p>
 <h1>${esc(c.title)}</h1>
 <p>${esc(c.intro)}</p>
 <p>${esc(location)}</p>
 <a class="j-btn" href="/services?category=${encodeURIComponent(c.id)}#booking">Book an appointment →</a>
 </div>
 ${c.image?`<img src="${esc(c.image)}" alt="${esc(c.name)}" loading="eager">`:''}
 </div>
 <section class="cee-service-prices">
 <h2>Treatments &amp; prices</h2>
 ${rows.length?rows.map(r=>`<article class="cee-service-row">
 ${r.image?`<img src="${esc(r.image)}" alt="${esc(r.name)}" loading="lazy">`:''}
 <div>
 <h3>${esc(r.name)}</h3>
 ${r.group?`<small>${esc(r.group)}</small>`:''}
 ${r.description?`<p>${esc(r.description)}</p>`:''}
 ${r.duration?`<p>Estimated treatment time: ${esc(r.duration)} · confirm with the studio</p>`:''}
 </div>
 <div>
 <b>${r.price===null?'Request a quote':'₦'+r.price.toLocaleString('en-NG')}</b><br>
 <a class="j-link" href="/services?category=${encodeURIComponent(c.id)}&amp;service=${encodeURIComponent(r.name)}#booking">Select treatment</a>
 </div>
 </article>`).join(''):'<p>Contact us for available treatments.</p>'}
 </section>
 <div class="cee-service-guide-notes">
 ${text('Before your appointment',c.preparation)}
 ${text('Frequently asked questions',c.faq)}
 ${text('Aftercare',c.aftercare)}
 <a class="j-btn" href="/services?category=${encodeURIComponent(c.id)}#booking">Request an appointment</a>
 <p>Appointments are subject to confirmation. See the <a href="/services#booking">appointment policy</a>.</p>
 </div>
 <p><a class="j-link" href="/journal">Explore beauty guides in the Journal</a></p>
 </main>`;

 return new Response(
 shell(
 c.seoTitle||c.title,
 c.seoDescription||c.intro,
 '/services/'+c.id,
 body,
 {
 '@context':'https://schema.org',
 '@type':'Service',
 name:c.name,
 description:c.intro,
 provider:{
 '@type':'Organization',
 name:'Cee Beauty Aesthetics',
 url:origin
 },
 areaServed:'Lekki, Lagos, Nigeria'
 }
 ),
 {
 headers:{
 'content-type':'text/html; charset=utf-8',
 'cache-control':'no-store'
 }
 }
 );
 }catch{
 return new Response('Service temporarily unavailable',{status:503});
 }
}
