import {ensureSources} from "../../_shared/service-manager.js";
import {ensureSchedule} from '../../_shared/appointment-schedule.js';
import {sameOrigin} from '../../_shared/edition-store.js';
import {ensureRecords,normalAppointmentWhere} from '../../_shared/record-store.js';
import { isAdmin, json } from '../../_shared/admin-auth.js';
const allowed=['pending','confirmed','declined','cancelled'];
export async function onRequest({request,env}){
 if(!await isAdmin(request,env))return json({error:'Please log in.'},401);
 if(!env.DB)return json({error:'D1 database binding DB is missing.'},503);
 if(request.method==='GET'){await ensureRecords(env.DB);await ensureSources(env.DB);await ensureSchedule(env.DB);const r=await env.DB.prepare(`SELECT appointments.*,COALESCE((SELECT source FROM cee_appointment_sources WHERE appointment_id=appointments.id),'') AS source, EXISTS(SELECT 1 FROM cee_appointment_deposits d WHERE d.appointment_id=appointments.id AND (d.deposit_naira>0 OR d.total_naira>0)) AS delete_protected FROM appointments WHERE ${normalAppointmentWhere()} ORDER BY appointment_date DESC,start_time DESC LIMIT 100`).all();return json({appointments:(r.results||[]).map(x=>({...x,services:JSON.parse(x.services_json||'[]')}))});}
 if(request.method==='DELETE'){
  if(!sameOrigin(request))return json({error:'Request not allowed.'},403);
  try{
   const db=env.DB,b=await request.json(),id=String(b.id||'').trim();
   if(!id||id.length>100||b.confirm!=='DELETE')return json({error:'Confirm permanent deletion first.'},400);
   await ensureSchedule(db);await ensureRecords(db);await ensureSources(db);
   const existing=await db.prepare('SELECT id,status FROM appointments WHERE id=?').bind(id).first();
   if(!existing)return json({error:'Appointment no longer exists.'},404);
   if(!['cancelled','declined'].includes(existing.status))return json({error:'Cancel or decline this appointment before deleting it.'},409);
   const eligibility="id=? AND status IN ('cancelled','declined') AND NOT EXISTS(SELECT 1 FROM cee_appointment_deposits d WHERE d.appointment_id=appointments.id AND (d.deposit_naira>0 OR d.total_naira>0))";
   const result=await db.batch([
    db.prepare(`INSERT INTO cee_record_audit(kind,record_id,action) SELECT 'appointment',id,'purge' FROM appointments WHERE ${eligibility}`).bind(id),
    db.prepare(`DELETE FROM appointments WHERE ${eligibility}`).bind(id),
    db.prepare("DELETE FROM cee_appointment_sources WHERE appointment_id=? AND NOT EXISTS(SELECT 1 FROM appointments WHERE id=?)").bind(id,id),
    db.prepare("DELETE FROM cee_appointment_deposits WHERE appointment_id=? AND total_naira=0 AND deposit_naira=0 AND NOT EXISTS(SELECT 1 FROM appointments WHERE id=?)").bind(id,id),
    db.prepare("DELETE FROM cee_record_management WHERE kind='appointment' AND record_id=? AND NOT EXISTS(SELECT 1 FROM appointments WHERE id=?)").bind(id,id)
   ]);
   if(!Number(result[1].meta?.changes||0))return json({error:'Appointment has financial records or its status changed. It was not deleted.'},409);
   return json({ok:true});
  }catch(e){return json({error:'Appointment could not be deleted. Refresh and try again.'},400);}
 }
 if(request.method==='PATCH'){
  if(!sameOrigin(request))return json({error:'Request not allowed.'},403);await ensureSchedule(env.DB);const b=await request.json();if(!allowed.includes(b.status))return json({error:'Invalid appointment status.'},400);
  if(b.status==='confirmed'){
   const q=await env.DB.prepare("UPDATE appointments SET status='confirmed',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('pending','confirmed') AND NOT EXISTS (SELECT 1 FROM appointments other WHERE other.status='confirmed' AND other.id<>appointments.id AND other.start_at < appointments.end_at AND other.end_at > appointments.start_at) AND NOT EXISTS (SELECT 1 FROM cee_appointment_blocks b WHERE b.start_at < appointments.end_at AND b.end_at > appointments.start_at)").bind(String(b.id)).run();
   if(Number(q.meta?.changes||0)!==1)return json({error:'This time overlaps with another confirmed appointment. It has not been confirmed.'},409);
  } else {await env.DB.prepare('UPDATE appointments SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(b.status,String(b.id)).run();}
  return json({ok:true});
 }
 return json({error:'Method not allowed.'},405);
}
