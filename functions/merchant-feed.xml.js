import {regionalOnly} from './_shared/region.js';
import {liveProducts,feed,xmlResponse} from './_shared/merchant.js';export async function onRequestGet({env}){try{return xmlResponse(feed(await liveProducts(env),{regionalOnly:regionalOnly(env)}))}catch{return new Response('Catalogue temporarily unavailable',{status:503})}}
