import {isAdmin,json} from '../../_shared/admin-auth.js';
import {hair} from '../../_shared/hair-variant-tools.js';
import {safeGalleryPhoto,uploadedPhoto,MAX_GALLERY_PHOTOS} from '../../_shared/product-gallery.js';
export async function onRequest({request,env}){
 if(!await isAdmin(request,env))return json({error:'Please log in.'},401);
 if(!env.DB)return json({error:'Database unavailable.'},503);
 if(request.method!=='PUT'&&request.method!=='POST')return json({error:'Method not allowed.'},405);
 const b=await request.json().catch(()=>null);if(!b||typeof b.group!=='string'||!/^[-a-zA-Z0-9]{1,100}$/.test(b.group))return json({error:'Invalid hair product.'},400);
 const {results:dbRows=[]}=await env.DB.prepare("SELECT * FROM products WHERE delivery_group='hair' AND status!='hidden' AND (id=? OR substr(id,1,length(?)+1)=?||'~')").bind(b.group,b.group,b.group).all();
 const pixie=b.group==='hair-pixie';const rows=pixie?Array.from({length:12},(_,i)=>({id:'hair-pixie~'+(8+i*2),description:'Colour: Black'})):dbRows;
 if(!rows.length)return json({error:'Hair product not found.'},404);
 if(request.method==='POST'){
  if(pixie)return json({error:'Use the existing Pixie Curl price editor for builder prices.'},400);
  const base=rows.find(r=>r.id===b.id),label=String(b.label||'').trim(),price=Number(b.price),status=String(b.status||'pre_order');
  if(!base||!label||label.length>100||!Number.isFinite(price)||price<=0||!['in_stock','pre_order','out_of_stock','available_on_request'].includes(status))return json({error:'Enter the exact option name, price and availability.'},400);
  const name=base.name.split(' — ')[0]+' — '+label;if(name.length>180||rows.some(r=>r.name===name))return json({error:'This option already exists or its name is too long.'},400);
  const {results:all=[]}=await env.DB.prepare("SELECT id FROM products WHERE id=? OR substr(id,1,length(?)+1)=?||'~'").bind(b.group,b.group,b.group).all();const next=Math.max(0,...all.map(r=>Number(r.id.split('~')[1])||0))+1,id=b.group+'~'+next;
  const desc=typeof b.description==='string'?b.description:base.description;if(desc.length>1000)return json({error:'Description is too long.'},400);
  try{await env.DB.prepare('INSERT INTO products (id,name,category_id,description,price_naira,status,image_url,delivery_group) VALUES (?,?,?,?,?,?,?,?)').bind(id,name,base.category_id,desc,price,status,'','hair').run();}catch{return json({error:'Could not create option. Refresh and try again.'},409);}return json({ok:true,id});
 }
 if(b.action!=='gallery')return json({error:'Invalid action.'},400);
 const ids=b.ids,colour=String(b.colour||'').trim(),urls=b.urls;
 if(!Array.isArray(ids)||!ids.length||ids.length>rows.length+1||new Set(ids).size!==ids.length||!Array.isArray(urls)||urls.length>MAX_GALLERY_PHOTOS||new Set(urls).size!==urls.length||!urls.every(safeGalleryPhoto)||!(b.expected===null||typeof b.expected==='string')||(b.restore!==true&&!urls.length))return json({error:'Invalid gallery selection.'},400);
 if(ids.includes('*')&&ids.length!==1)return json({error:'Choose one gallery scope.'},400);
 const targets=ids[0]==='*'?rows:ids.map(id=>rows.find(r=>r.id===id));
 if(targets.some(r=>!r)||!targets.some(r=>hair.colours(r).length?!!hair.colourFor(r,colour):!colour)||ids[0]!=='*'&&targets.some(r=>hair.colours(r).length?!hair.colourFor(r,colour):!!colour))return json({error:'Colour does not match the selected product options.'},400);
 const setting='hairvariants:'+b.group,existing=await env.DB.prepare('SELECT setting_value FROM site_settings WHERE setting_key=?').bind(setting).first(),current=existing?.setting_value??null;
 if(current!==b.expected)return json({error:'Gallery changed elsewhere. Refresh Admin and retry.'},409);
 const map=hair.parse(current),allowed=new Set(Object.values(map).filter(Array.isArray).flat());
 for(const u of urls){if(allowed.has(u))continue;if(!uploadedPhoto(u)||!env.PRODUCT_IMAGES||!await env.PRODUCT_IMAGES.head(new URL(u,'https://local.invalid').searchParams.get('key')))return json({error:'Use a genuine uploaded product photo.'},400);}
 for(const id of ids){const k=hair.key(id,colour);if(b.restore)delete map[k];else map[k]=urls;}
 const raw=JSON.stringify(map);if(raw.length>300000)return json({error:'Gallery limit reached.'},400);
 const result=current===null?await env.DB.prepare('INSERT INTO site_settings(setting_key,setting_value) VALUES (?,?) ON CONFLICT(setting_key) DO NOTHING').bind(setting,raw).run():await env.DB.prepare('UPDATE site_settings SET setting_value=?,updated_at=CURRENT_TIMESTAMP WHERE setting_key=? AND setting_value=?').bind(raw,setting,current).run();
 if(Number(result.meta?.changes||0)!==1)return json({error:'Gallery changed elsewhere. Refresh Admin and retry.'},409);return json({ok:true,raw});
}
