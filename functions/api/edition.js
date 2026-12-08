import {json} from '../_shared/admin-auth.js';
import {readEditions,activeEdition,publicEdition,pages} from '../_shared/edition-store.js';
export async function onRequestGet({request,env}){if(!env.DB)return json({edition:null},503);const page=new URL(request.url).searchParams.get('page');if(!pages.includes(page))return json({edition:null});try{return json({edition:publicEdition(activeEdition(await readEditions(env.DB),page))});}catch{return json({edition:null},503);}}
