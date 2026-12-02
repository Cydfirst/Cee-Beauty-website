
import {json} from './admin-auth.js';
export {json};

export const emailOk=e=>typeof e==='string'&&e.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export const cleanEmail=e=>String(e||'').trim().toLowerCase();

export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const production=()=> 'https://ceebeautyaesthetics.com.ng';

export async function ensure(db){
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS cee_newsletter_subscribers (email TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, state TEXT NOT NULL, source TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, confirmed_at TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)"),
    db.prepare("CREATE TABLE IF NOT EXISTS cee_newsletter_campaigns (id TEXT PRIMARY KEY, subject TEXT NOT NULL, heading TEXT NOT NULL, body TEXT NOT NULL, image TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', scheduled_at TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft', created_at TEXT DEFAULT CURRENT_TIMESTAMP)"),
    db.prepare("CREATE TABLE IF NOT EXISTS cee_newsletter_sends (campaign_id TEXT NOT NULL, email TEXT NOT NULL, state TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(campaign_id,email))")
  ]);
}

export function live(env){
  return !!env.RESEND_API_KEY&&env.CEE_PREVIEW_TEST!=='yes'&&!String(env.PAYSTACK_SECRET_KEY||'').startsWith('sk_test_');
}

export async function send(env,{to,subject,html,key,unsub}){
  if(!live(env))throw Error('Live email sending is not configured.');

  const headers={
    'Authorization':'Bearer '+env.RESEND_API_KEY,
    'Content-Type':'application/json'
  };

  if(key)headers['Idempotency-Key']=key;

  const payload={
    from:env.MARKETING_EMAIL_FROM||env.EMAIL_FROM||'Cee Beauty <orders@ceebeautyaesthetics.com.ng>',
    to:[to],
    subject,
    html
  };

  if(unsub)payload.headers={
    'List-Unsubscribe':'<'+unsub+'>',
    'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'
  };

  const r=await fetch('https://api.resend.com/emails',{
    method:'POST',
    headers,
    body:JSON.stringify(payload)
  });

  if(!r.ok)throw Error('Email provider rejected the send (HTTP '+r.status+').');

  return await r.json();
}

export function template(c,token){
  const unsub=production()+'/api/newsletter?action=unsubscribe&token='+encodeURIComponent(token);

  return {
    unsub,
    html:`<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#241a20">
    <div style="background:#191619;color:#f2c1d5;padding:24px;text-align:center">THE CEE BEAUTY SHOP</div>
    ${c.image?`<img src="${escape(c.image)}" alt="Cee Beauty collection" style="width:100%;max-height:350px;object-fit:contain">`:''}
    <div style="padding:28px;background:#fcf0f5">
    <h1>${escape(c.heading)}</h1>
    <p style="line-height:1.6;white-space:pre-wrap">${escape(c.body)}</p>
    ${c.link?`<p><a style="display:inline-block;background:#191619;color:white;padding:14px;text-decoration:none" href="${escape(c.link)}">Explore the shop</a></p>`:''}
    </div>
    <p style="font-size:12px;text-align:center">
    You subscribed to Cee Beauty marketing emails.
    <a href="${unsub}">Unsubscribe</a> at any time.
    <br>Shop 16, Lake Plaza, Igboefon, Lekki, Lagos.
    </p></div>`
  };
}
