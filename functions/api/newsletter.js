
import {
  json,
  emailOk,
  cleanEmail,
  ensure,
  live,
  send,
  production
} from '../_shared/newsletter.js';

const page = message => new Response(
  `<!doctype html>
  <html lang="en">
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Cee Beauty email preferences</title>
  <body style="font:16px Arial;padding:32px;max-width:600px;margin:auto">
  <h1>Cee Beauty email preferences</h1>
  <p>${message}</p>
  <a href="/shop.html">Return to the shop</a>
  </body></html>`,
  {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer'
    }
  }
);

export async function onRequestPost({ request, env }) {
  try {
    if (!env.DB) {
      return json({
        error: 'Subscription service unavailable.'
      }, 503);
    }

    await ensure(env.DB);
    const u = new URL(request.url);

    if (u.searchParams.get('action') === 'unsubscribe') {
      const token = u.searchParams.get('token') || '';

      await env.DB.prepare(
        "UPDATE cee_newsletter_subscribers SET state='unsubscribed',updated_at=CURRENT_TIMESTAMP WHERE token=?"
      ).bind(token).run();

      return json({ ok: true });
    }

    const d = await request.json();
    const email = cleanEmail(d.email);

    if (d.consent !== true || !emailOk(email)) {
      return json({
        error: 'Enter a valid email and agree to receive marketing messages.'
      }, 400);
    }

    if (!live(env)) {
      return json({
        error: 'Subscriptions are temporarily unavailable.'
      }, 503);
    }

    const prior = await env.DB.prepare(
      'SELECT state,updated_at FROM cee_newsletter_subscribers WHERE email=?'
    ).bind(email).first();

    if (
      prior?.state === 'active' ||
      (
        prior?.state === 'pending' &&
        Date.now() -
        Date.parse(prior.updated_at.replace(' ', 'T') + 'Z')
        < 86400000
      )
    ) {
      return json({
        ok: true,
        message: 'If eligible, check your inbox to confirm your subscription.'
      });
    }

    const token = crypto.randomUUID() + crypto.randomUUID();

    await env.DB.prepare(
      "INSERT INTO cee_newsletter_subscribers(email,token,state,source) VALUES(?,?,'pending',?) ON CONFLICT(email) DO UPDATE SET token=excluded.token,state='pending',source=excluded.source,updated_at=CURRENT_TIMESTAMP,confirmed_at=NULL"
    ).bind(
      email,
      token,
      d.source === 'checkout' ? 'checkout' : 'footer'
    ).run();

    try {
      await send(env, {
        to: email,
        subject: 'Confirm your Cee Beauty subscription',
        html: `
          <h2>Join the Cee List</h2>
          <p>Confirm that you want to receive beauty news and seasonal updates. If you did not request this, ignore this email.</p>
          <p>
            <a href="${production()}/api/newsletter?action=confirm&token=${token}">
              Confirm my subscription
            </a>
          </p>`
      });
    } catch (e) {
      await env.DB.prepare(
        "UPDATE cee_newsletter_subscribers SET updated_at='2000-01-01 00:00:00' WHERE email=? AND token=?"
      ).bind(email, token).run();

      throw e;
    }

    return json({
      ok: true,
      message: 'Check your inbox to confirm your subscription.'
    });

  } catch {
    return json({
      error: 'Could not subscribe right now. Please try again later.'
    }, 503);
  }
}

export async function onRequestGet({ request, env }) {
  try {
    if (!env.DB) {
      return page('Email preferences are temporarily unavailable.');
    }

    await ensure(env.DB);

    const u = new URL(request.url);
    const token = u.searchParams.get('token') || '';
    const action = u.searchParams.get('action');

    if (!/^[a-f0-9-]{72}$/i.test(token)) {
      return page('This link is invalid.');
    }

    if (action === 'unsubscribe') {
      await env.DB.prepare(
        "UPDATE cee_newsletter_subscribers SET state='unsubscribed',updated_at=CURRENT_TIMESTAMP WHERE token=?"
      ).bind(token).run();

      return page(
        'You have been unsubscribed from marketing emails. Order-related emails are unaffected.'
      );
    }

    if (action === 'confirm') {
      const r = await env.DB.prepare(
        "UPDATE cee_newsletter_subscribers SET state='active',confirmed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE token=? AND state='pending'"
      ).bind(token).run();

      return page(
        r.meta?.changes
          ? 'Your subscription is confirmed. Welcome to the Cee List!'
          : 'This link has already been used or is no longer valid.'
      );
    }

    return page('This link is invalid.');

  } catch {
    return page('Email preferences are temporarily unavailable.');
  }
}
