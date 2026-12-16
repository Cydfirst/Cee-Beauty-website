import {loadServiceCatalog,publicCatalog,normalizeSource,ensureSources} from "../_shared/service-manager.js";
import {ensureSchedule,available,validDate} from '../_shared/appointment-schedule.js';
import { json } from '../_shared/admin-auth.js';
import { branded, cta, escapeHtml } from '../_shared/email-brand.js';

// Owner-only transactional alert. A failed email must not undo a saved booking.
async function notifyAppointment(env, booking) {
  if (!env.RESEND_API_KEY) {
    console.warn('Appointment notification unavailable:', booking.reference);
    return;
  }
  const owner = env.OWNER_NOTIFICATION_EMAIL || 'orders@ceebeautyaesthetics.com.ng';
  const esc = escapeHtml;
  const html = branded({
    kicker: 'NEW APPOINTMENT REQUEST',
    heading: 'A new beauty appointment request.',
    preheader: 'A customer has requested an appointment. Review the request in your dashboard.',
    content: `<p>A customer has submitted a new appointment request. Please check availability and contact the customer before confirming.</p>
      <p><strong>Reference:</strong> ${esc(booking.reference)}<br>
      <strong>Customer:</strong> ${esc(booking.name)}<br>
      <strong>Phone / WhatsApp:</strong> ${esc(booking.phone)}<br>
      <strong>Date:</strong> ${esc(booking.date)}<br>
      <strong>Time:</strong> ${esc(booking.time)} (Lagos time)<br>
      <strong>Duration:</strong> 2 hours<br>
      <strong>Appointment type:</strong> ${esc(booking.type)}<br>
      <strong>Status:</strong> Pending confirmation<br><strong>How they found us:</strong> ${esc(booking.source||'Not specified')}</p>
      ${booking.type === 'Home service' ? `<p><strong>Home service address:</strong> ${esc(booking.address)}</p>` : ''}
      <p><strong>Selected treatments:</strong></p><ul>${booking.services.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      ${booking.notes ? `<p><strong>Notes:</strong> ${esc(booking.notes)}</p>` : ''}
      <p>This request does not confirm availability or payment. Follow your usual confirmation and deposit process.</p>
      ${cta('https://ceebeautyaesthetics.com.ng/admin', 'View appointment in admin')}`
  });
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json', 'Idempotency-Key': 'appointment-owner-' + booking.id },
      body: JSON.stringify({ from: env.EMAIL_FROM || 'Cee Beauty <orders@ceebeautyaesthetics.com.ng>', to: [owner], subject: 'New Cee Beauty appointment request — ' + booking.reference, html, reply_to: env.REPLY_TO_EMAIL || 'hello@ceebeautyaesthetics.com.ng' }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) console.warn('Appointment notification failed:', booking.reference, response.status);
  } catch {
    console.warn('Appointment notification failed:', booking.reference);
  }
}

const toMinutes = value => { const m=String(value||'').match(/^(\d{1,2}):(\d{2})$/);return m?Number(m[1])*60+Number(m[2]):-1; };
export async function onRequestGet({request,env}) {const date=new URL(request.url).searchParams.get('date')||'';if(!env.DB)return json({error:'Availability temporarily unavailable.'},503);if(!validDate(date))return json({error:'Choose a valid date.'},400);try{return json({date,available:await available(env.DB,date)});}catch{return json({error:'Availability temporarily unavailable.'},503);}}
export async function onRequestPost({request,env,waitUntil}) {
 if(!env.DB)return json({error:'Appointment requests are temporarily unavailable. Please contact us on WhatsApp.'},503);
 try {
  const b=await request.json();const name=String(b.name||'').trim().slice(0,120),phone=String(b.phone||'').trim().slice(0,40),date=String(b.date||''),time=String(b.time||''),services=Array.isArray(b.services)?b.services.map(x=>String(x).slice(0,100)).filter(Boolean).slice(0,20):[];
  if(!name||!phone||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!services.length)return json({error:'Please complete your name, phone, date and selected services.'},400);
  const [y,mo,d]=date.split('-').map(Number);const dateObj=new Date(Date.UTC(y,mo-1,d));if(dateObj.getUTCFullYear()!==y||dateObj.getUTCMonth()!==mo-1||dateObj.getUTCDate()!==d)return json({error:'Please choose a valid appointment date.'},400);const todayLagos=new Date(Date.now()+60*60*1000).toISOString().slice(0,10);if(date<todayLagos)return json({error:'Please choose today or a future date.'},400);const day=dateObj.getUTCDay();if(day===0)return json({error:'The studio is closed on Sundays.'},400);
  const mins=toMinutes(time);if(mins<600||mins>1020||mins%60!==0)return json({error:'Choose an appointment start time between 10:00 am and 5:00 pm.'},400);
  const catalog=publicCatalog(await loadServiceCatalog(env.DB)),chosen=services.map(n=>catalog.treatments.find(r=>r.name===n));if(chosen.some(r=>!r))return json({error:'The service menu has changed. Refresh and select available treatments.'},400);const home=chosen.some(r=>r.mode==='home'||/massage/i.test(r.name)),studio=chosen.some(r=>r.mode==='studio');if(home&&studio)return json({error:'Request home-only and studio-only treatments separately.'},400);const type=home?'Home service':studio?'Walk-in / Studio':String(b.appointment_type||'');const source=normalizeSource(b.source);if(!['Home service','Walk-in / Studio'].includes(type))return json({error:'Choose walk-in/studio or home service.'},400);
  const address=String(b.address||'').trim().slice(0,500);if(type==='Home service'&&!address)return json({error:'A home service address is required.'},400);
  const hh=String(Math.floor(mins/60)).padStart(2,'0'),mm=String(mins%60).padStart(2,'0');const start=`${date} ${hh}:${mm}`,endMins=mins+120;if(endMins>1140)return json({error:'This two-hour appointment would extend beyond the 7:00 pm closing time. Please choose an earlier time.'},400);const end=`${date} ${String(Math.floor(endMins/60)).padStart(2,'0')}:${String(endMins%60).padStart(2,'0')}`;
  await ensureSchedule(env.DB);
  if(!(await available(env.DB,date)).includes(hh+':'+mm))return json({error:'This time is unavailable. Please choose another time.'},409);
  const conflict=await env.DB.prepare("SELECT id FROM appointments WHERE status='confirmed' AND start_at < ? AND end_at > ? LIMIT 1").bind(end,start).first();if(conflict)return json({error:'That two-hour time slot is already booked. Please choose another time.'},409);
  const id=crypto.randomUUID(),reference='CEE-AP-'+crypto.randomUUID().slice(0,8).toUpperCase();
  await ensureSources(env.DB);
  const insert=env.DB.prepare("INSERT INTO appointments (id,reference,customer_name,customer_phone,services_json,appointment_type,service_address,appointment_date,start_time,start_at,end_at,notes,status) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE status='confirmed' AND start_at < ? AND end_at > ?) AND NOT EXISTS (SELECT 1 FROM cee_appointment_blocks WHERE start_at < ? AND end_at > ?)").bind(id,reference,name,phone,JSON.stringify(services),type,address,date,hh+':'+mm,start,end,String(b.notes||'').slice(0,1000),'pending',end,start,end,start);
  const [saved]=await env.DB.batch([insert,env.DB.prepare('INSERT INTO cee_appointment_sources(appointment_id,source) SELECT ?,? WHERE EXISTS (SELECT 1 FROM appointments WHERE id=?)').bind(id,source,id)]);
  if(Number(saved.meta?.changes||0)!==1)return json({error:'This time is unavailable. Please choose another time.'},409);
  // Only send live owner notifications from the production domain, not preview sites.
  // Schedule after successful database insertion; do not block the WhatsApp handoff.
  if (new URL(request.url).hostname === 'ceebeautyaesthetics.com.ng' && env.CEE_PREVIEW_TEST !== 'yes' && !String(env.PAYSTACK_SECRET_KEY || '').startsWith('sk_test_')) {
    const notification = notifyAppointment(env, {id,reference,name,phone,date,time,type,address,services,source,notes:String(b.notes||'').slice(0,1000)}).catch(() => console.warn('Appointment notification failed:', reference));
    if (typeof waitUntil === 'function') waitUntil(notification);
    else await notification;
  }
  return json({ok:true,reference,status:'pending',duration_minutes:120});
 } catch(e){return json({error:'Could not save your appointment request. Please try again or message us on WhatsApp.'},400);}
}
