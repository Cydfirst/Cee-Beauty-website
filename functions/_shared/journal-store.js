import {seed,editorialBaselines} from './journal-seed.js';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const origin='https://ceebeautyaesthetics.com.ng';
export const slugOk=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=100;
export const minutes=a=>Math.max(1,Math.ceil(a.sections.map(x=>x.heading+' '+x.body).join(' ').trim().split(/\s+/).length/220));
export const published=a=>a.status==='published'&&Date.parse(a.publishedAt)<=Date.now();
export const defaults={adsEnabled:false,categories:[...new Set(seed.map(x=>x.category))],homeSlugs:['skin','lashes','hair']};
export async function ensureJournal(db){if(!db)throw Error('Database unavailable');await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS cee_journal_articles (slug TEXT PRIMARY KEY, payload TEXT NOT NULL)'),db.prepare('CREATE TABLE IF NOT EXISTS cee_journal_settings (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL)')]);}
// Match prior published copy exactly; do not overwrite edits made by the owner.
// The new seed is already used for articles without a D1 override.
async function hashText(value){
 const bytes=new TextEncoder().encode(value);
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
const contentHash=a=>hashText(JSON.stringify((a.sections||[]).map(s=>[s.heading,s.body])));
export async function applyEditorialRevision(a){
 const base=editorialBaselines[a.slug],next=seed.find(x=>x.slug===a.slug);
 if(!base||!next||!Array.isArray(a.sections))return a;
 const current=await contentHash(a);
 if(current===await contentHash(next))return a;
 // Replace a legacy illustration only when it exactly matches the known old illustration.
 const refreshed=await Promise.all(a.sections.map(async s=>{
   const replacement=next.sections.find(x=>x.heading===s.heading);
   const fingerprint=base.diagramHashes?.[s.heading];
   if(replacement&&fingerprint&&s.diagram&&await hashText(s.diagram)===fingerprint)return {...s,diagram:replacement.diagram||''};
   return s;
 }));
 const cover=a.cover===base.cover?next.cover:a.cover;
 if(current!==base.contentHash)return {...a,cover,sections:refreshed,editorialReviewNeeded:true};
 const sections=next.sections.map((s,i)=>{
   const previous=refreshed[i];
   if(!previous||previous.heading!==s.heading)return s;
   return {...previous,heading:s.heading,body:s.body,diagram:previous.diagram??s.diagram??'',table:previous.table?.length?previous.table:s.table||[]};
 });
 const refs=new Map(next.references.map(r=>[r.url,r]));
 for(const r of a.references||[])if(!base.references.includes(r.url))refs.set(r.url,r);
 return {...a,sections,cover,references:[...refs.values()],updatedAt:Date.parse(a.updatedAt)>Date.parse(next.updatedAt)?a.updatedAt:next.updatedAt};
}
export async function journal(db){if(!db)throw Error('Database unavailable');await ensureJournal(db);const [rows,settings]=await Promise.all([db.prepare('SELECT slug,payload FROM cee_journal_articles').all(),db.prepare('SELECT payload FROM cee_journal_settings WHERE id=1').first()]);const map=new Map(seed.map(x=>[x.slug,x]));for(const r of rows.results||[]){const v=JSON.parse(r.payload);if(v.status==='deleted')map.delete(r.slug);else map.set(r.slug,await applyEditorialRevision(v));}return {articles:[...map.values()],settings:{...defaults,...(settings?JSON.parse(settings.payload):{})}};}
export function safeImage(s){s=String(s||'');return /^\/journal-images\/journal-[a-z0-9-]+\.jpg$/.test(s)||/^\/api\/media\?key=products%2F[a-zA-Z0-9-]+\.(jpg|png|webp)$/.test(s)?s:'';}
export function safeInternal(s){try{const u=new URL(s,origin);return u.origin===origin&&/^\/(?:shop|services|journal|studio-rental)(?:\/|$)/.test(u.pathname)?u.pathname+u.search+u.hash:'/journal';}catch{return '/journal';}}
export function validateArticle(b,existing){const limit=(v,n)=>String(v??'').trim().slice(0,n);const slug=limit(b.slug,100);if(!slugOk(slug))throw Error('Use a unique lowercase URL slug with hyphens.');const title=limit(b.title,180),description=limit(b.description,500),category=limit(b.category,80),cover=safeImage(b.cover);if(!title||!description||!category||!cover)throw Error('Title, description, category and valid cover photo are required.');if(!Array.isArray(b.sections)||!b.sections.length||b.sections.length>70)throw Error('Add between 1 and 70 sections.');const sections=b.sections.map(x=>{const heading=limit(x.heading,180),body=limit(x.body,18000);if(!heading||!body)throw Error('Each section needs a heading and text.');const old=existing?.sections?.find(y=>y.heading===heading&&y.diagram);const table=Array.isArray(x.table)?x.table.slice(0,30).map(r=>Array.isArray(r)?r.slice(0,8).map(c=>limit(c,400)):[]):[];return {heading,body,image:safeImage(x.image),caption:limit(x.caption,500),diagram:x.keepDiagram===false?'':old?.diagram||'',table};});const status=['draft','published'].includes(b.status)?b.status:'draft';const publishedAt=b.publishedAt?new Date(b.publishedAt):new Date();if(!Number.isFinite(publishedAt.getTime()))throw Error('Invalid publication date.');const references=(Array.isArray(b.references)?b.references:[]).slice(0,40).map(x=>{try{const u=new URL(x.url);return u.protocol==='https:'?{label:limit(x.label,180)||u.hostname,url:u.href}:null;}catch{return null;}}).filter(Boolean);return {slug,title,description,category,cover,sections,status,publishedAt:publishedAt.toISOString(),updatedAt:new Date().toISOString(),author:limit(b.author,100)||'Cee Beauty Editorial Team',featured:b.featured===true,adsEnabled:b.adsEnabled===true,adCount:Math.max(0,Math.min(3,Math.floor(Number(b.adCount)||0))),related:(Array.isArray(b.related)?b.related:[]).filter(slugOk).filter(x=>x!==slug).slice(0,6),references,seoTitle:limit(b.seoTitle,180)||title,seoDescription:limit(b.seoDescription,300)||description,ctaUrl:safeInternal(b.ctaUrl),ctaLabel:limit(b.ctaLabel,100)||'Explore Cee Beauty'};}
