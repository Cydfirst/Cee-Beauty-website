import {json,isAdmin} from '../../_shared/admin-auth.js';
import {sameOrigin} from '../../_shared/edition-store.js';
import {loadServiceCatalog,saveServiceCatalog} from '../../_shared/service-manager.js';
export async function onRequest({request,env}){if(!await isAdmin(request,env))return json({error:'Please log in.'},401);if(!env.DB)return json({error:'Database unavailable.'},503);try{if(request.method==='GET')return json(await loadServiceCatalog(env.DB));if(request.method==='PUT'){if(!sameOrigin(request))return json({error:'Request not allowed.'},403);return json(await saveServiceCatalog(env.DB,await request.json()))}return json({error:'Method not allowed.'},405)}catch(e){return json({error:e.message||'Could not save catalogue.'},400)}}
