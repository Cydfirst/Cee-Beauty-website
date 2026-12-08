import {ensureRecords,normalOrderWhere} from '../../_shared/record-store.js';
import { isAdmin, json } from '../../_shared/admin-auth.js';
import {getPickup} from '../../_shared/pickup-config.js';
import {ensureQuotes} from '../../_shared/route-pricing.js';
import { notifyOrderStatus } from '../../_shared/order-email.js';
const allowed=['order_received','processing_sourcing','packaged','dispatched','delivered','cancelled'];
export async function onRequest({request,env}){
 if(!await isAdmin(request,env))return json({error:'Please log in.'},401);
 if(!env.DB)return json({error:'D1 database binding DB is missing.'},503);
 if(request.method==='GET'){
  await ensureRecords(env.DB);
  const requestedId=new URL(request.url).searchParams.get('id');
  const r=requestedId?await env.DB.prepare('SELECT * FROM orders WHERE id=? LIMIT 1').bind(requestedId).all():await env.DB.prepare(`SELECT * FROM orders WHERE ${normalOrderWhere()} ORDER BY created_at DESC LIMIT 100`).all();
  const ids=(r.results||[]).map(x=>x.id);let items=[];if(ids.length){const marks=ids.map(()=>'?').join(',');const q=await env.DB.prepare(`SELECT order_id,item_name,quantity,unit_amount_kobo,item_data FROM order_items WHERE order_id IN (${marks})`).bind(...ids).all();items=q.results||[];}
  await ensureQuotes(env.DB);const plans=ids.length?(await env.DB.prepare(`SELECT order_id,plan FROM cee_private_order_routes WHERE order_id IN (${ids.map(()=>'?').join(',')})`).bind(...ids).all()).results:[];return json({orders:(r.results||[]).map(o=>({...o,route:JSON.parse(plans.find(p=>p.order_id===o.id)?.plan||'null'),items:items.filter(i=>i.order_id===o.id)}))});
 }
 if(request.method==='PUT'){try{const b=await request.json(),id=String(b.id||''),row=await env.DB.prepare('SELECT plan FROM cee_private_order_routes WHERE order_id=?').bind(id).first();if(!row)return json({error:'Route not found.'},404);const plan=JSON.parse(row.plan),stop=plan.stops?.find(x=>x.id===b.stop);const pickup=await getPickup(env.DB),branch=pickup.locations.find(x=>x.id===b.branch&&x.active);if(!stop||!branch)throw Error('Choose an active branch and an existing stop.');stop.override={id:branch.id,name:branch.name,address:branch.address,supplier:branch.supplier};await env.DB.prepare('UPDATE cee_private_order_routes SET plan=? WHERE order_id=?').bind(JSON.stringify(plan),id).run();return json({ok:true});}catch(e){return json({error:e.message},400);}}
 if(request.method==='PATCH'){
  const b=await request.json();if(!allowed.includes(b.status))return json({error:'Invalid order status.'},400);
  const r=await env.DB.prepare('UPDATE orders SET fulfilment_status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status=\'paid\'').bind(b.status,String(b.id)).run();
  if(Number(r.meta?.changes||0)!==1)return json({error:'Paid order not found.'},404);
  await notifyOrderStatus(env,String(b.id),b.status).catch(()=>{});return json({ok:true});
 }
 return json({error:'Method not allowed.'},405);
}
