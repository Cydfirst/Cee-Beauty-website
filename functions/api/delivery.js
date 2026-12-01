import { getDelivery } from '../_shared/delivery.js';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
export async function onRequestGet({env}){try{const c=await getDelivery(env.DB);return json({enabled:c.enabled,areas:c.areas.filter(a=>a.active)});}catch{return json({error:'Delivery pricing is temporarily unavailable.'},503);}}
