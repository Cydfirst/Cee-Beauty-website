import {liveProducts,regionalFeed,xmlResponse} from './_shared/merchant.js';
import {regionId} from './_shared/region.js';
export async function onRequestGet({env}){try{return xmlResponse(regionalFeed(await liveProducts(env),regionId(env)))}catch{return new Response('Catalogue temporarily unavailable',{status:503})}}
