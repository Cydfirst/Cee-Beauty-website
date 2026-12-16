import {categorySeed,treatmentSeed} from './service-seed.js';
import {experience} from './experience.js';
export const sourceOptions=['Google Search','Google Maps','Instagram','TikTok','Referral','Returning customer','Other'];
export const normalizeSource=v=>sourceOptions.includes(v)?v:'';
const clone=x=>JSON.parse(JSON.stringify(x));
const val=(v,max)=>String(v??'').trim().slice(0,max);
const slug=v=>/^[a-z0-9][a-z0-9_-]{0,99}$/.test(v);
export const safeServiceImage=v=>!v||/^\/(?:[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp)|api\/media\?key=products%2F[a-zA-Z0-9-]+\.(?:jpg|png|webp))$/.test(v)||/^https:\/\/images\.pexels\.com\/photos\/\d+\/pexels-photo-\d+\.jpeg\?auto=compress&cs=tinysrgb&w=800$/.test(v);
const mode=x=>['both','home','studio'].includes(x)?x:'both';
export async function ensureServiceStore(db){await db.prepare('CREATE TABLE IF NOT EXISTS cee_service_catalog (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, payload TEXT NOT NULL)').run();}
export async function loadServiceCatalog(db){
 const base={categories:clone(categorySeed),treatments:clone(treatmentSeed),revision:0};
 if(!db) return base;
 await ensureServiceStore(db);
 const saved=await db.prepare('SELECT revision,payload FROM cee_service_catalog WHERE id=1').first();
 if(saved)return {...JSON.parse(saved.payload),revision:saved.revision};
 const config=await experience(db);
 for(const r of base.treatments){const v=config.content[r.sharedPriceKey||r.key];if(v!==undefined&&v!==null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0)r.price=Number(v);}
 for(const [i,c] of base.categories.entries()){const image=config.content['service_'+String(i+1)+'_image'];if(image&&safeServiceImage('/'+image))c.image='/'+image;}
 return base;
}
export function validateCatalog(b){
 if(!Array.isArray(b.categories)||!Array.isArray(b.treatments)||b.categories.length>200||b.treatments.length>2000)throw Error('Invalid service catalogue.');
 const ids=new Set(),names=new Set(),tids=new Set(),tnames=new Set();
 const categories=b.categories.map(x=>{
  const id=val(x.id,100),name=val(x.name,120);if(!slug(id)||ids.has(id)||!name||names.has(name.toLowerCase()))throw Error('Category names and IDs must be unique.');
  ids.add(id);names.add(name.toLowerCase());const image=val(x.image,300);if(!safeServiceImage(image))throw Error('Invalid category image.');if(x.visible===true&&!val(x.intro,4000))throw Error('Write a short public introduction before publishing a category.');
  return {id,name,title:val(x.title,180)||name+' in Lekki',image,intro:val(x.intro,4000),preparation:val(x.preparation,4000),faq:val(x.faq,6000),aftercare:val(x.aftercare,4000),seoTitle:val(x.seoTitle,180),seoDescription:val(x.seoDescription,320),mode:mode(x.mode),visible:x.visible===true,order:Number.isFinite(Number(x.order))?Number(x.order):0};
 });
 const treatments=b.treatments.map(x=>{
  const id=val(x.id,100),categoryId=val(x.categoryId,100),name=val(x.name,100),price=x.price===null||x.price===''?null:Number(x.price),image=val(x.image,300);
  if(!slug(id)||tids.has(id)||!ids.has(categoryId)||!name||tnames.has(name.toLowerCase()))throw Error('Each treatment must have a unique name and valid category.');
  if(price!==null&&(!Number.isFinite(price)||price<0||price>100000000||Math.abs(price*100-Math.round(price*100))>.001))throw Error('Enter a valid price, or leave it blank for a quotation.');
  if(!safeServiceImage(image))throw Error('Invalid treatment image.');
  tids.add(id);tnames.add(name.toLowerCase());
  return {id,key:id,categoryId,name,price,group:val(x.group,120),description:val(x.description,3000),duration:val(x.duration,80),image,mode:mode(x.mode),visible:x.visible===true,order:Number.isFinite(Number(x.order))?Number(x.order):0};
 });
 if(JSON.stringify({categories,treatments}).length>1000000)throw Error('Catalogue too large.');
 return {categories,treatments};
}
export function publicCatalog(state){
 const categories=state.categories.filter(c=>c.visible).sort((a,b)=>a.order-b.order);
 const treatments=state.treatments.filter(r=>r.visible&&categories.some(c=>c.id===r.categoryId)).sort((a,b)=>a.order-b.order).map(r=>{const c=categories.find(c=>c.id===r.categoryId);return {...r,key:r.id,category:c.name,mode:c.mode==='both'?r.mode:c.mode};});
 return {categories,treatments,revision:state.revision};
}
export async function saveServiceCatalog(db,b){const payload=validateCatalog(b),current=await loadServiceCatalog(db);if(Number(b.revision)!==current.revision)throw Error('The catalogue changed in another session. Reload before saving.');
 const revision=current.revision+1;
 const result=await db.prepare('INSERT INTO cee_service_catalog (id,revision,payload) VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,payload=excluded.payload WHERE cee_service_catalog.revision=?').bind(revision,JSON.stringify(payload),current.revision).run();
 if(Number(result.meta?.changes)!==1)throw Error('The catalogue changed in another session. Reload before saving.');
 return {...payload,revision};
}
export async function ensureSources(db){await db.prepare('CREATE TABLE IF NOT EXISTS cee_appointment_sources (appointment_id TEXT PRIMARY KEY, source TEXT NOT NULL)').run();}
