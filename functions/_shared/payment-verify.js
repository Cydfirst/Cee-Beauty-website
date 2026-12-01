import { notifyPaidOrder } from './order-email.js';

// Only authenticated server-to-server Paystack data is passed here. All values are kobo.
const int = v => (typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v))) && Number.isSafeInteger(Number(v)) ? Number(v) : null;
export function matchesPayment(d, order, ref, mode) {
  if (!d || !order || d.status !== 'success' || d.reference !== ref || d.currency !== 'NGN' || (d.domain && d.domain !== mode)) return false;
  const expected = int(order.amount_kobo), gross = int(d.amount), fee = int(d.fees), requested = int(d.requested_amount);
  if (expected === null || expected <= 0 || gross === null || gross < expected) return false;
  // Original checkout sends order_id and order_number in metadata. Reject a conflicting value.
  let metadata = d.metadata;
  if (typeof metadata === 'string') { try { metadata = JSON.parse(metadata); } catch { metadata = null; } }
  if (metadata?.order_id && metadata.order_id !== order.id) return false;
  if (metadata?.order_number && metadata.order_number !== order.order_number) return false;
  if (gross === expected) return requested === null || requested === expected;
  // For customer-borne fees, the actual authenticated fee must explain the entire difference.
  // Some integrations report requested_amount as the original charge, others as the gross charge.
  // Never infer fees from a local rate or accept an arbitrary overpayment/partial debit.
  return fee !== null && fee > 0 && gross - fee === expected && (requested === expected || requested === gross || (requested === null && metadata?.order_id === order.id));
}
export async function verifyAndRecord(env, ref) {
  const key = String(env.PAYSTACK_SECRET_KEY || '');
  const mode = key.startsWith('sk_live_') ? 'live' : key.startsWith('sk_test_') ? 'test' : '';
  if (!env.DB || !mode || (mode === 'test' && env.CEE_PREVIEW_TEST !== 'yes') || (mode === 'live' && env.CEE_PREVIEW_TEST === 'yes')) return {http:503,body:{error:'Payment verification is temporarily unavailable.',status:'retry'}};
  const order = await env.DB.prepare('SELECT id,amount_kobo,order_number,payment_status FROM orders WHERE payment_reference=?').bind(ref).first();
  if (!order) return {http:404,body:{error:'Order reference not found.',status:'not_found'}};
  let r, v;
  try {
    r = await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(ref),{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(10000)});
    v = await r.json();
  } catch { return {http:503,body:{paid:false,status:'retry'}}; }
  if (!r.ok || v?.status !== true || !v?.data) return {http:503,body:{paid:false,status:'retry'}};
  const d = v.data;
  if (d.status !== 'success') return {http:200,body:{paid:false,status:['failed','abandoned','reversed'].includes(d.status)?d.status:'pending'}};
  if (!matchesPayment(d,order,ref,mode)) {
    console.warn('Paystack order mismatch', {order_number:order.order_number,expected:order.amount_kobo,amount:d.amount,requested_amount:d.requested_amount,fees:d.fees,currency:d.currency});
    return {http:409,body:{paid:false,status:'review',error:'Payment details do not match this order.'}};
  }
  await env.DB.prepare("UPDATE orders SET payment_status='paid',fulfilment_status='order_received',updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status!='paid'").bind(order.id).run();
  // Repeated callbacks/webhooks use the same notification deduplication mechanism.
  try { await notifyPaidOrder(env,order.id,{gross_kobo:int(d.amount)}); }
  catch { console.error('Paid order notification needs retry',order.order_number); }
  return {http:200,body:{paid:true,status:'success',order_number:order.order_number,order_amount_kobo:int(order.amount_kobo),paid_amount_kobo:int(d.amount)}};
}
