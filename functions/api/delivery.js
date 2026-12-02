
import { getDelivery } from '../_shared/delivery.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store'
    }
  });

export async function onRequestGet({ env, request }) {
  try {
    const c = await getDelivery(env.DB);
    const id = new URL(request.url).searchParams.get('area');
    const active = c.areas.filter(a => a.active);

    if (id) {
      if (!c.enabled) {
        return json({
          error: 'Delivery is temporarily paused.'
        }, 503);
      }

      const a = active.find(a => a.id === id);

      return a
        ? json({
            id: a.id,
            name: a.name,
            fee: a.fee
          })
        : json({
            error: 'Location unavailable.'
          }, 404);
    }

    return json({
      enabled: c.enabled,
      areas: active.map(({ id, name, aliases }) => ({
        id,
        name,
        aliases
      }))
    });

  } catch {
    return json({
      error: 'Delivery pricing is temporarily unavailable.'
    }, 503);
  }
}
