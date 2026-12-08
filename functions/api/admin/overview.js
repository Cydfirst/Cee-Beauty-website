import {ensureRecords,realOrderWhere} from '../../_shared/record-store.js';
import {isAdmin,json} from '../../_shared/admin-auth.js';
export async function onRequestGet({request,env}){
 if(!await isAdmin(request,env))return json({error:'Please log in.'},401);
 if(!env.DB)return json({error:'Database not connected.'},503);
 try{await ensureRecords(env.DB);const [orders,appointments,products,categories]=await Promise.all([
  env.DB.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN payment_status='paid' THEN amount_kobo ELSE 0 END),0) AS paid_kobo, COALESCE(SUM(CASE WHEN payment_status='paid' THEN 1 ELSE 0 END),0) AS paid_count FROM orders WHERE ${realOrderWhere()}`).first(),
  env.DB.prepare('SELECT COUNT(*) AS total FROM appointments').first(),env.DB.prepare("SELECT COUNT(*) AS total FROM products WHERE status!='hidden'").first(),env.DB.prepare('SELECT COUNT(*) AS total FROM product_categories WHERE active=1').first()]);
  return json({orders:Number(orders.total),paidOrders:Number(orders.paid_count),paidKobo:Number(orders.paid_kobo),appointments:Number(appointments.total),products:Number(products.total),categories:Number(categories.total),test:env.CEE_PREVIEW_TEST==='yes'});
 }catch{return json({error:'Business statistics are unavailable.'},503)}
}
