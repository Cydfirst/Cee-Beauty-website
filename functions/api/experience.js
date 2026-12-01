import {json} from '../_shared/admin-auth.js';import {experience} from '../_shared/experience.js';
export async function onRequestGet({env}){try{return json(await experience(env.DB))}catch{return json({error:'Experience settings unavailable'},503)}}
