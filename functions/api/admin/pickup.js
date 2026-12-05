import {isAdmin,json} from '../../_shared/admin-auth.js';
import {validatePickup as validate, getPickup, ensurePickup, ors, geocode, validPoint} from '../../_shared/pickup-config.js';
const text=(x,max)=>typeof x==='string'?x.trim().slice(0,max):'';
function point(x){if(!validPoint(x))throw Error('Select a valid location within Nigeria.');return x;}
export async function onRequest({request,env}){
 if(!await isAdmin(request,env))return json({error:'Please log in.'},401);
 if(!env.DB)return json({error:'Database unavailable.'},503);
 if(!['GET','PUT','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
 // Separate table: public /api/settings exposes site_settings, so supplier data must never be stored there.
 try{
 if(request.method==='POST'){
  const b=await request.json();if(b?.consent!==true)return json({error:'Confirm permission to send the selected route details to the mapping provider.'},400);
  if(b.action==='geocode'){
   const address=text(b.address,500);if(!address)throw Error('Enter a full address.');return json({matches:await geocode(env,address)});
  }
  if(b.action==='route'){
   const coordinates=[point(b.origin),point(b.destination)];const data=await ors(env,'https://api.heigit.org/openrouteservice/v2/directions/driving-car/json',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({coordinates})});const s=data.routes?.[0]?.summary;if(!Number.isFinite(s?.distance)||s.distance<0||!Number.isFinite(s?.duration)||s.duration<0)throw Error('No verified road route was returned.');return json({km:s.distance/1000,minutes:s.duration/60,mode:'driving-car'});
  }return json({error:'Unknown route operation.'},400);
 }
 await ensurePickup(env.DB);
 if(request.method==='GET')return json({config:await getPickup(env.DB),routingConnected:!!env.ORS_API_KEY});
 const config=validate(await request.json());if(config.automatic&&(!env.ORS_API_KEY||!config.locations.some(l=>l.active&&l.point)))throw Error('Connect routing and confirm at least one active branch on the map first.');await env.DB.prepare('INSERT INTO cee_private_pickup_settings(id,config_json) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET config_json=excluded.config_json').bind(JSON.stringify(config)).run();return json({config,routingConnected:!!env.ORS_API_KEY});
 }catch(e){return json({error:e instanceof SyntaxError?'Invalid request.':(e.message?.startsWith('D1_')?'Pickup storage unavailable.':e.message||'Pickup operation failed.')},400);}
}
