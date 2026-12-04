import {isAdmin,json} from '../../_shared/admin-auth.js';
const empty=()=>({locations:[],categories:{},products:{},base:null,perKm:null});
const safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9_~.-]{1,128}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const text=(x,max)=>typeof x==='string'?x.trim().slice(0,max):'';
const rate=x=>x===null||x===''||x===undefined?null:(typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100000?x:(()=>{throw Error('Invalid estimate rate.');})());
function validate(b){if(!b||!Array.isArray(b.locations)||b.locations.length>200)throw Error('Invalid pickup locations.');const seen=new Set();const locations=b.locations.map(l=>{if(!l||!safeId(l.id)||seen.has(l.id)||!text(l.name,100)||!text(l.address,500))throw Error('Enter a unique label and full pickup address.');seen.add(l.id);return {id:l.id,name:text(l.name,100),address:text(l.address,500)};});const assignments=x=>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length>20000)throw Error('Invalid product assignments.');return Object.fromEntries(Object.entries(x).map(([k,v])=>{if(!safeId(k)||!seen.has(v))throw Error('Invalid pickup assignment.');return [k,v];}));};return {locations,categories:assignments(b.categories),products:assignments(b.products),base:rate(b.base),perKm:rate(b.perKm)};}
function point(x){if(!Array.isArray(x)||x.length!==2||!x.every(Number.isFinite)||x[0]<2||x[0]>15||x[1]<4||x[1]>14)throw Error('Select a valid location within Nigeria.');return x;}
async function ors(env,url,opts={}){if(!env.ORS_API_KEY)throw Error('Automatic routing is not connected. Use the Maps route check or add the ORS_API_KEY secret.');const response=await fetch(url,{...opts,headers:{Authorization:env.ORS_API_KEY,Accept:'application/json',...(opts.headers||{})},signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('The routing provider could not complete this request. Check the address or use a manual route check.');return response.json();}
export async function onRequest({request,env}){
 if(!await isAdmin(request,env))return json({error:'Please log in.'},401);
 if(!env.DB)return json({error:'Database unavailable.'},503);
 if(!['GET','PUT','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
 // Separate table: public /api/settings exposes site_settings, so supplier data must never be stored there.
 try{
 if(request.method==='POST'){
  const b=await request.json();if(b?.consent!==true)return json({error:'Confirm permission to send the selected route details to the mapping provider.'},400);
  if(b.action==='geocode'){
   const address=text(b.address,500);if(!address)throw Error('Enter a full address.');const url=new URL('https://api.openrouteservice.org/geocode/search');url.searchParams.set('text',address);url.searchParams.set('boundary.country','NGA');url.searchParams.set('size','5');const data=await ors(env,url.toString());return json({matches:(data.features||[]).flatMap(f=>{try{return [{label:text(f.properties?.label,500),point:point(f.geometry?.coordinates)}]}catch{return []}})});
  }
  if(b.action==='route'){
   const coordinates=[point(b.origin),point(b.destination)];const data=await ors(env,'https://api.openrouteservice.org/v2/directions/driving-car/json',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({coordinates})});const s=data.routes?.[0]?.summary;if(!Number.isFinite(s?.distance)||s.distance<0||!Number.isFinite(s?.duration)||s.duration<0)throw Error('No verified road route was returned.');return json({km:s.distance/1000,minutes:s.duration/60,mode:'driving-car'});
  }return json({error:'Unknown route operation.'},400);
 }
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS cee_private_pickup_settings (id INTEGER PRIMARY KEY CHECK(id=1), config_json TEXT NOT NULL)').run();
 if(request.method==='GET'){const r=await env.DB.prepare('SELECT config_json FROM cee_private_pickup_settings WHERE id=1').first();return json({config:r?validate(JSON.parse(r.config_json)):empty(),routingConnected:!!env.ORS_API_KEY});}
 const config=validate(await request.json());await env.DB.prepare('INSERT INTO cee_private_pickup_settings(id,config_json) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET config_json=excluded.config_json').bind(JSON.stringify(config)).run();return json({config,routingConnected:!!env.ORS_API_KEY});
 }catch(e){return json({error:e instanceof SyntaxError?'Invalid request.':(e.message?.startsWith('D1_')?'Pickup storage unavailable.':e.message||'Pickup operation failed.')},400);}
}
