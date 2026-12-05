import {isAdmin,json} from '../../_shared/admin-auth.js';
import {ensureIdentifiers,identifierRows,identity,validGtin} from '../../_shared/product-identifiers.js';
export async function onRequest({request,env}){
 if(!await isAdmin(request,env))return json({error:'Please log in.'},401);
 if(!env.DB)return json({error:'Database unavailable.'},503);
 if(!['GET','PUT'].includes(request.method))return json({error:'Method not allowed.'},405);
 try{
  await ensureIdentifiers(env.DB);
  if(request.method==='GET'){
   const [p,rows]=await Promise.all([env.DB.prepare("SELECT id,name,status FROM products WHERE status!='hidden' ORDER BY name").all(),identifierRows(env.DB)]);
   return json({products:(p.results||[]).map(x=>({...x,...identity(x,rows),ownerSaved:rows.has(x.id)}))});
  }
  const b=await request.json();
  if(typeof b.id!=='string'||b.id.length>180)return json({error:'Choose a product.'},400);
  const field=(v,max)=>{if(typeof v!=='string'||v.trim().length>max)throw Error('Invalid identifier.');return v.trim();};
  const brand=field(b.brand,100),gtin=field(b.gtin,14),mpn=field(b.mpn,100);
  if(gtin&&!validGtin(gtin))return json({error:'Enter the genuine 8, 12, 13 or 14 digit barcode with a valid check digit, or leave blank.'},400);
  const p=await env.DB.prepare("SELECT id FROM products WHERE id=? AND status!='hidden'").bind(b.id).first();if(!p)return json({error:'Product not found.'},404);
  await env.DB.prepare('INSERT INTO cee_product_identifiers(product_id,brand,gtin,mpn) VALUES(?,?,?,?) ON CONFLICT(product_id) DO UPDATE SET brand=excluded.brand,gtin=excluded.gtin,mpn=excluded.mpn').bind(b.id,brand,gtin,mpn).run();
  return json({ok:true});
 }catch(e){return json({error:'Could not read or save product identifiers.'},400);}
}
