import {json} from '../_shared/admin-auth.js';
import {loadServiceCatalog,publicCatalog} from '../_shared/service-manager.js';
export async function onRequestGet({env}){try{return json(publicCatalog(await loadServiceCatalog(env.DB)))}catch{return json({error:'Services unavailable. Please contact the studio.'},503)}}
