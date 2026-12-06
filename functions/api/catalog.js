import {experience,discounts,effectivePrice} from '../_shared/experience.js';
import {identity,identifierRows} from '../_shared/product-identifiers.js';
import { json } from '../_shared/admin-auth.js';
export async function onRequestGet({env}) {
  if (!env.DB) return json({categories:[],products:[],setup_required:true},503);
  try {
    const [c,p]=await Promise.all([
      env.DB.prepare('SELECT id,name,sort_order FROM product_categories WHERE active=1 ORDER BY sort_order,name').all(),
      env.DB.prepare("SELECT p.id,p.name,p.category_id,p.description,p.price_naira,p.status,p.image_url,p.delivery_group FROM products p JOIN product_categories c ON c.id=p.category_id AND c.active=1 WHERE p.status!='hidden' ORDER BY p.created_at DESC").all()
    ]);
    const cfg=await experience(env.DB), ds=await discounts(env.DB);let ids=new Map();try{ids=await identifierRows(env.DB)}catch{}return json({categories:c.results||[],products:(p.results||[]).map(row=>{const d=ds[row.id],price=effectivePrice(row.price_naira,d);return {...row,brand:identity(row,ids).brand,price_naira:price.kobo/100,promo:price.active&&cfg.discountBadges&&d.badge?{ref:price.baseKobo/100,percent:price.percent}:null};})});
  } catch(e) { return json({categories:[],products:[],setup_required:true}); }
}
