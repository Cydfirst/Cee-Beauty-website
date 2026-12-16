import {isAdmin,json} from '../../_shared/admin-auth.js';
import {sameOrigin} from '../../_shared/edition-store.js';
import {getProfile,getProductNotes,saveEditorial} from '../../_shared/editorial.js';
export async function onRequest({request,env}){if(!await isAdmin(request,env))return json({error:'Please log in.'},401);if(!env.DB)return json({error:'Database unavailable.'},503);try{if(request.method==='GET'){const id=new URL(request.url).searchParams.get('product');return json(id?await getProductNotes(env.DB,id):await getProfile(env.DB))}if(request.method==='PUT'){if(!sameOrigin(request))return json({error:'Invalid origin.'},403);return json(await saveEditorial(env.DB,await request.json()))}return json({error:'Method not allowed.'},405)}catch(e){return json({error:e.message},400)}}
