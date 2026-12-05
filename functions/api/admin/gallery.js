import {isAdmin,json} from '../../_shared/admin-auth.js';
import {MAX_GALLERY_PHOTOS,uploadedPhoto,safeGalleryPhoto,originalGallery,parseGallery} from '../../_shared/product-gallery.js';
export async function onRequestPut({request,env}){
 if(!await isAdmin(request,env))return json({error:'Please log in.'},401);
 if(!env.DB)return json({error:'D1 database binding is missing.'},503);
 const body=await request.json().catch(()=>null),id=body?.id,urls=body?.urls,expected=body?.expected;
 if(typeof id!=='string'||!/^[-a-zA-Z0-9]{1,100}$/.test(id)||!Array.isArray(urls)||urls.length>MAX_GALLERY_PHOTOS||new Set(urls).size!==urls.length||!urls.every(safeGalleryPhoto)||!(expected===null||typeof expected==='string')||(!urls.length&&body.restore!==true))return json({error:'Invalid product gallery.'},400);
 const {results:products=[]}=await env.DB.prepare("SELECT id,image_url,status FROM products WHERE (id=? OR substr(id,1,length(?)+1)=?||'~') AND status!='hidden'").bind(id,id,id).all();
 if(!products.length)return json({error:'Product not found.'},404);
 const key='gallery:'+id,existing=await env.DB.prepare('SELECT setting_value FROM site_settings WHERE setting_key=?').bind(key).first();
 const current=existing?.setting_value??null;
 if(expected!==current)return json({error:'This gallery changed elsewhere. Refresh Admin before editing again.'},409);
 const allowed=new Set([...originalGallery(id,products),...parseGallery(current)]);
 for(const u of urls){if(allowed.has(u))continue;if(!uploadedPhoto(u))return json({error:'Only existing catalogue photos or new uploads are allowed.'},400);const imageKey=new URL(u,'https://local.invalid').searchParams.get('key');if(!env.PRODUCT_IMAGES||!await env.PRODUCT_IMAGES.head(imageKey))return json({error:'An uploaded image is missing.'},400);}
 const raw=JSON.stringify(urls);
 const result=current===null?await env.DB.prepare('INSERT INTO site_settings(setting_key,setting_value) VALUES (?,?) ON CONFLICT(setting_key) DO NOTHING').bind(key,raw).run():await env.DB.prepare('UPDATE site_settings SET setting_value=?,updated_at=CURRENT_TIMESTAMP WHERE setting_key=? AND setting_value=?').bind(raw,key,current).run();
 if(Number(result.meta?.changes||0)!==1)return json({error:'This gallery changed elsewhere. Refresh Admin before editing again.'},409);
 return json({ok:true,raw});
}
