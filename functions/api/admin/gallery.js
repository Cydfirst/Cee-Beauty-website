import {isAdmin,json} from '../../_shared/admin-auth.js';
export async function onRequestPut({request,env}){
 if(!await isAdmin(request,env))return json({error:'Please log in.'},401);
 if(!env.DB)return json({error:'D1 database binding is missing.'},503);
 const body=await request.json().catch(()=>null), id=body?.id, urls=body?.urls;
 if(typeof id!=='string'||!/^[-a-zA-Z0-9]{1,100}$/.test(id)||!Array.isArray(urls)||urls.length>4||urls.some(u=>typeof u!=='string'||!/^\/api\/media\?key=products%2F[a-zA-Z0-9-]+\.(jpg|png|webp)$/.test(u)))return json({error:'Invalid product gallery.'},400);
 const product=await env.DB.prepare("SELECT id FROM products WHERE (id=? OR substr(id,1,length(?)+1)=?||'~') AND status!='hidden' LIMIT 1").bind(id,id,id).first();
 if(!product)return json({error:'Product not found.'},404);
 for(const u of urls){const key=new URL(u,'https://local.invalid').searchParams.get('key');if(!env.PRODUCT_IMAGES||!await env.PRODUCT_IMAGES.head(key))return json({error:'An uploaded image is missing.'},400);}
 await env.DB.prepare('INSERT INTO site_settings (setting_key,setting_value) VALUES (?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=CURRENT_TIMESTAMP').bind('gallery:'+id,JSON.stringify([...new Set(urls)])).run();
 return json({ok:true});
}
