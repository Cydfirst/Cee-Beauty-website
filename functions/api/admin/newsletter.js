
import { isAdmin } from '../../_shared/admin-auth.js';

import {
  json,
  emailOk,
  cleanEmail,
  ensure,
  live,
  send,
  template,
  production
} from '../../_shared/newsletter.js';

function safeLink(v) {
  if (!v) return '';

  const u = new URL(v, production());

  if (
    u.protocol !== 'https:' ||
    u.hostname !== 'ceebeautyaesthetics.com.ng'
  ) {
    throw Error('Use a secure Cee Beauty website link.');
  }

  return u.href;
}

export async function onRequest({ request, env }) {
  if (!await isAdmin(request, env)) {
    return json({ error: 'Please log in.' }, 401);
  }

  if (!env.DB) {
    return json({ error: 'Database unavailable.' }, 503);
  }

  try {
    await ensure(env.DB);

    if (request.method === 'GET') {
      const [s, c] = await Promise.all([
        env.DB.prepare(
          'SELECT state,count(*) AS count FROM cee_newsletter_subscribers GROUP BY state'
        ).all(),

        env.DB.prepare(
          "SELECT c.*, (SELECT count(*) FROM cee_newsletter_sends s WHERE s.campaign_id=c.id AND s.state='sent') AS sent_count FROM cee_newsletter_campaigns c ORDER BY created_at DESC LIMIT 100"
        ).all()
      ]);

      return json({
        counts: s.results || [],
        campaigns: c.results || [],
        ready: live(env)
      });
    }

    if (request.method !== 'POST') {
      return json({ error: 'Method not allowed.' }, 405);
    }

    const d = await request.json();

    if (d.action === 'save') {
      const subject = String(d.subject || '').trim();
      const heading = String(d.heading || '').trim();
      const body = String(d.body || '').trim();

      if (
        !subject ||
        subject.length > 150 ||
        !heading ||
        heading.length > 150 ||
        !body ||
        body.length > 12000
      ) {
        throw Error('Complete subject, heading and message.');
      }

      const date = d.scheduled_at
        ? new Date(d.scheduled_at)
        : null;

      if (date && !Number.isFinite(date.getTime())) {
        throw Error('Invalid date.');
      }

      const id = crypto.randomUUID();

      await env.DB.prepare(
        'INSERT INTO cee_newsletter_campaigns(id,subject,heading,body,image,link,scheduled_at) VALUES(?,?,?,?,?,?,?)'
      ).bind(
        id,
        subject,
        heading,
        body,
        safeLink(d.image),
        safeLink(d.link),
        date ? date.toISOString() : ''
      ).run();

      return json({ ok: true, id });
    }

    const c = await env.DB.prepare(
      'SELECT * FROM cee_newsletter_campaigns WHERE id=?'
    ).bind(String(d.id || '')).first();

    if (!c) {
      throw Error('Campaign not found.');
    }

    if (d.action === 'test') {
      const to = cleanEmail(env.OWNER_NOTIFICATION_EMAIL);

      if (!emailOk(to)) {
        throw Error(
          'Configure OWNER_NOTIFICATION_EMAIL before sending a test.'
        );
      }

      await send(env, {
        to,
        subject: '[TEST] ' + c.subject,
        html: template(c, 'test').html.replace(
          /<a href="[^"]*action=unsubscribe[^"]*">Unsubscribe<\/a>/,
          'Unsubscribe (test)'
        )
      });

      return json({ ok: true });
    }

    if (d.action === 'send') {
      if (c.status === 'sent') {
        return json({ ok: true, done: true });
      }

      if (d.confirm !== true) {
        throw Error('Confirm this campaign before sending.');
      }

      if (
        c.scheduled_at &&
        Date.parse(c.scheduled_at) > Date.now()
      ) {
        throw Error(
          'This campaign is scheduled for a future date.'
        );
      }

      if (!live(env)) {
        throw Error('Live sending is unavailable.');
      }

      const row = await env.DB.prepare(
        "SELECT email,token FROM cee_newsletter_subscribers n WHERE state='active' AND NOT EXISTS(SELECT 1 FROM cee_newsletter_sends s WHERE s.campaign_id=? AND s.email=n.email) ORDER BY email LIMIT 1"
      ).bind(c.id).first();

      if (!row) {
        const unresolved = await env.DB.prepare(
          "SELECT count(*) AS n FROM cee_newsletter_sends WHERE campaign_id=? AND state IN ('review','sending')"
        ).bind(c.id).first();

        if (unresolved?.n) {
          throw Error(
            'Some sends require manual provider review; campaign not marked complete.'
          );
        }

        await env.DB.prepare(
          "UPDATE cee_newsletter_campaigns SET status='sent' WHERE id=?"
        ).bind(c.id).run();

        return json({ ok: true, done: true });
      }

      const claim = await env.DB.prepare(
        "INSERT OR IGNORE INTO cee_newsletter_sends(campaign_id,email,state) VALUES(?,?,'sending')"
      ).bind(c.id, row.email).run();

      if (!claim.meta?.changes) {
        return json({ ok: true, done: false });
      }

      const active = await env.DB.prepare(
        'SELECT state FROM cee_newsletter_subscribers WHERE email=?'
      ).bind(row.email).first();

      if (active?.state !== 'active') {
        await env.DB.prepare(
          "UPDATE cee_newsletter_sends SET state='skipped' WHERE campaign_id=? AND email=?"
        ).bind(c.id, row.email).run();

        return json({ ok: true, done: false });
      }

      try {
        const t = template(c, row.token);

        await send(env, {
          to: row.email,
          subject: c.subject,
          ...t,
          key: c.id + '/' + row.token
        });

        await env.DB.prepare(
          "UPDATE cee_newsletter_sends SET state='sent' WHERE campaign_id=? AND email=?"
        ).bind(c.id, row.email).run();

      } catch (e) {
        await env.DB.prepare(
          "UPDATE cee_newsletter_sends SET state='review' WHERE campaign_id=? AND email=?"
        ).bind(c.id, row.email).run();

        throw Error(
          'Send needs manual review before retrying; stopped to avoid duplicates.'
        );
      }

      await env.DB.prepare(
        "UPDATE cee_newsletter_campaigns SET status='sending' WHERE id=?"
      ).bind(c.id).run();

      return json({ ok: true, done: false });
    }

    throw Error('Unknown action.');

  } catch (e) {
    return json({
      error: e.message || 'Newsletter request failed.'
    }, 400);
  }
}
