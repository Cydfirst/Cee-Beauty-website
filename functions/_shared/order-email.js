const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function send(env,to,subject,html){
 if(!env.RESEND_API_KEY||!to)return false;
 try{const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.EMAIL_FROM||'Cee Beauty <orders@ceebeautyaesthetics.com.ng>',to:[to],subject,html})});
 return r.ok;}catch{return false;}
}
export async function notifyPaidOrder(env,orderId,payment={}){
 if(!env.DB||!env.RESEND_API_KEY||env.CEE_PREVIEW_TEST==='yes'||String(env.PAYSTACK_SECRET_KEY||'').startsWith('sk_test_'))return;
 const order=await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(orderId).first();if(!order||order.payment_status!=='paid')return;
 const items=await env.DB.prepare('SELECT item_name,quantity,unit_amount_kobo,item_data FROM order_items WHERE order_id=?').bind(orderId).all();
 const allItems=items.results||[];const isDelivery=x=>{try{return JSON.parse(x.item_data||'{}').kind==='delivery'}catch{return false}};const shipping=allItems.find(isDelivery);const rows=allItems.filter(x=>!isDelivery(x)).map(x=>{let meta={};try{meta=JSON.parse(x.item_data||'{}')}catch{}const extras=(meta.products||[]).map(p=>`<li>${esc(p.name)} × ${p.qty}</li>`).join('')+(meta.packaging?`<li>Packaging: ${esc(meta.packaging.name)} — ₦${(meta.packaging.price_kobo/100).toLocaleString('en-NG')}</li>`:'')+(meta.message?`<li>Message card — ₦${(meta.card_kobo/100).toLocaleString('en-NG')}: ${esc(meta.message)}</li>`:'');const delivery=meta.delivery_group==='hair'?'Estimated delivery: 1–3 days':'Estimated delivery: 1–2 days';return `<li>${esc(x.item_name)} × ${x.quantity} — ₦${(x.unit_amount_kobo/100).toLocaleString('en-NG')}<br><small>${delivery}</small>${extras?`<ul>${extras}</ul>`:''}</li>`}).join('');
 const gross=Number(payment.gross_kobo), base=Number(order.amount_kobo);
 const money=kobo=>'₦'+(kobo/100).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2});
 const deliveryLine=shipping?`<p>Product subtotal: ${money(base-Number(shipping.unit_amount_kobo))}<br>${esc(shipping.item_name)}: ${money(Number(shipping.unit_amount_kobo))}<br>Delivery included in your order total.</p>`:'';
 const feeLine=Number.isSafeInteger(gross)&&gross>base?`<p>Paystack processing fee: ${money(gross-base)}<br><strong>Total charged: ${money(gross)}</strong></p>`:'';
 const tracking=`https://ceebeautyaesthetics.com.ng/order-status.html`;
 const body=`<h2>Order ${esc(order.order_number)} received</h2><p>Customer: ${esc(order.customer_name)}<br>Phone: ${esc(order.customer_phone)}<br>Email: ${esc(order.customer_email)}<br>Delivery address: ${esc(order.delivery_address)}</p><ul>${rows}</ul>${deliveryLine}<p><strong>Order total: ${money(base)}</strong></p>${feeLine}<p>Payment confirmed. <a href="${tracking}">Track your order</a> using your order number and checkout email.</p>${shipping?'':'<p>Delivery was not included in this order total.</p>'}<p>Payment reference: ${esc(order.payment_reference)}</p>`;
 const owner=env.OWNER_NOTIFICATION_EMAIL||'orders@ceebeautyaesthetics.com.ng';
 const events=[['customer_paid',order.customer_email,`Cee Beauty order ${order.order_number} confirmed`,body],['owner_paid',owner,`New paid Cee Beauty order ${order.order_number}`,body]];
 for(const [event,to,subject,html] of events){if(!to)continue;const claim=await env.DB.prepare('INSERT OR IGNORE INTO order_notifications (order_id,event_key) VALUES (?,?)').bind(orderId,event).run();if(Number(claim.meta?.changes||0)===1){const ok=await send(env,to,subject,html);if(!ok)await env.DB.prepare('DELETE FROM order_notifications WHERE order_id=? AND event_key=?').bind(orderId,event).run();}}
}
export async function notifyOrderStatus(env,orderId,status){
 if(!env.DB||!env.RESEND_API_KEY||env.CEE_PREVIEW_TEST==='yes'||String(env.PAYSTACK_SECRET_KEY||'').startsWith('sk_test_'))return;
 const order=await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(orderId).first();if(!order)return;
 const labels={order_received:'Order received',processing_sourcing:'Processing / sourcing',packaged:'Packaged',dispatched:'Dispatched',delivered:'Delivered',cancelled:'Cancelled'};
 const label=labels[status]||status;const html=`<h2>Your Cee Beauty order is ${esc(label.toLowerCase())}</h2><p>Hello ${esc(order.customer_name)},</p><p>Your order <strong>${esc(order.order_number)}</strong> is now: <strong>${esc(label)}</strong>.</p><p>Thank you for shopping with The Cee Beauty Shop.</p>`;
 const event='status_'+status;const recipients=[['customer',order.customer_email],['owner',env.OWNER_NOTIFICATION_EMAIL||'orders@ceebeautyaesthetics.com.ng']];
 for(const [who,to] of recipients){if(!to)continue;const claim=await env.DB.prepare('INSERT OR IGNORE INTO order_notifications (order_id,event_key) VALUES (?,?)').bind(orderId,event+'_'+who).run();if(Number(claim.meta?.changes||0)===1){const ok=await send(env,to,`Cee Beauty order ${order.order_number}: ${label}`,html);if(!ok)await env.DB.prepare('DELETE FROM order_notifications WHERE order_id=? AND event_key=?').bind(orderId,event+'_'+who).run();}}
}
