import {identity,identifierRows} from '../_shared/product-identifiers.js';
import { verifyAndRecord } from '../_shared/payment-verify.js';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
export async function onRequestGet({request,env}) {
  const p=new URL(request.url).searchParams;
  const ref=p.get('reference')||p.get('trxref');
  if(!ref||!/^[-A-Za-z0-9._=]{1,200}$/.test(ref)) return json({error:'Missing or invalid payment reference.',status:'not_found'},400);
  try {const result=await verifyAndRecord(env,ref);
    if(result.body?.paid===true){try{
      const rows=await env.DB.prepare(`SELECT oi.product_id,oi.item_name,oi.quantity,oi.unit_amount_kobo,oi.item_data,p.name AS catalog_name,c.name AS category FROM order_items oi JOIN orders o ON o.id=oi.order_id LEFT JOIN products p ON p.id=oi.product_id LEFT JOIN product_categories c ON c.id=p.category_id WHERE o.payment_reference=?`).bind(ref).all();
      let ids=new Map();try{ids=await identifierRows(env.DB)}catch{}
      const items=[];let shipping=0,value=0;
      const short=v=>String(v||'').slice(0,100);
      for(const row of rows.results||[]){let meta={};try{meta=JSON.parse(row.item_data||'{}')}catch{}
        const amount=Number(row.unit_amount_kobo),quantity=Number(row.quantity);
        if(!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(quantity)||quantity<1)throw Error('Invalid order line');
        if(meta.kind==='delivery'){shipping+=amount*quantity;continue;}
        const name=short(row.catalog_name||row.item_name),gift=Array.isArray(meta.products)&&!!meta.packaging,collection=Array.isArray(meta.products)&&!gift;
        const itemId=short(row.product_id||(gift?'gift-box:'+name:collection?'collection:'+name:'hair-pixie'));
        const category=short(row.category||(gift?'Gifts & Presents':collection?'The Cee Collections':meta.delivery_group==='hair'?'Hair & Wigs':''));
        const brand=row.product_id?identity({id:row.product_id,name:row.catalog_name||row.item_name},ids).brand:'';
        if(!name||!itemId)throw Error('Missing product metadata');
        items.push({item_id:itemId,item_name:name,price:amount/100,quantity,...(category?{item_category:category}:{}),...(brand?{item_brand:short(brand)}:{}),...(meta.colour?{item_variant:short(meta.colour)}:{})});value+=amount*quantity;
      }
      if(items.length&&value+shipping===Number(result.body.order_amount_kobo))result.body.analytics={items,value:value/100,shipping:shipping/100};
    }catch{ /* Analytics must never prevent payment confirmation. */ }}
    return json(result.body,result.http);}
  catch {return json({paid:false,status:'retry',error:'Payment verification is temporarily unavailable.'},503);}
}
