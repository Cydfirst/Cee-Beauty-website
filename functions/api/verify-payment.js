import { verifyAndRecord } from '../_shared/payment-verify.js';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
export async function onRequestGet({request,env}) {
  const p=new URL(request.url).searchParams;
  const ref=p.get('reference')||p.get('trxref');
  if(!ref||!/^[-A-Za-z0-9._=]{1,200}$/.test(ref)) return json({error:'Missing or invalid payment reference.',status:'not_found'},400);
  try {const result=await verifyAndRecord(env,ref);return json(result.body,result.http);}
  catch {return json({paid:false,status:'retry',error:'Payment verification is temporarily unavailable.'},503);}
}
