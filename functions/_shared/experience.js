export const defaults = {
  features: {
    collections: true,
    quiz: true,
    gift: true,
    wishlist: true,
    game: true
  },
  packaging: [
    {
      id: 'essential',
      name: 'The Cee Essential Bag',
      price: 0,
      available: true,
      image: '',
      description: ''
    },
    {
      id: 'classic',
      name: 'The Cee Classic Gift Bag',
      price: 2000,
      available: false,
      image: '',
      description: ''
    },
    {
      id: 'signature',
      name: 'The Cee Signature Box',
      price: 5500,
      available: false,
      image: '',
      description: ''
    }
  ],
  card: { price: 500, available: false },
  collections: [],
  content: {},
  discountBadges: false
};

export function parse(raw, fallback = {}) {
  try {
    return JSON.parse(raw) || fallback;
  } catch {
    return fallback;
  }
}

export function normalize(raw = {}) {
  return {
    ...defaults,
    ...raw,
    features: { ...defaults.features, ...raw.features },
    card: { ...defaults.card, ...raw.card },
    content: { ...defaults.content, ...raw.content },
    packaging: Array.isArray(raw.packaging)
      ? raw.packaging
      : defaults.packaging,
    collections: Array.isArray(raw.collections)
      ? raw.collections
      : []
  };
}

export async function experience(db) {
  if (!db) return normalize();

  const row = await db.prepare(
    'SELECT setting_value FROM site_settings WHERE setting_key=?'
  ).bind('experience_v1').first();

  return normalize(parse(row?.setting_value));
}

export async function discounts(db) {
  const rows = await db.prepare(
    "SELECT setting_key,setting_value FROM site_settings WHERE setting_key LIKE 'discount:%'"
  ).all();

  return Object.fromEntries(
    (rows.results || []).map(r => [
      r.setting_key.slice(9),
      parse(r.setting_value)
    ])
  );
}

export function effectivePrice(base, d) {
  const b = Math.round(Number(base) * 100);
  const now = Date.now();
  const pct = Number(d?.percent);

  const active =
    Number.isFinite(pct) &&
    pct > 0 &&
    pct < 100 &&
    Number(d.baseKobo) === b &&
    (!d.start || Date.parse(d.start) <= now) &&
    (!d.end || Date.parse(d.end) > now);

  return {
    kobo: active ? Math.round(b * (100 - pct) / 100) : b,
    active,
    percent: active ? pct : 0,
    baseKobo: b
  };
}

export async function product(db, id) {
  return db.prepare(
    "SELECT p.id,p.name,p.price_naira,p.status,p.delivery_group,p.description FROM products p JOIN product_categories c ON c.id=p.category_id AND c.active=1 WHERE p.id=?"
  ).bind(id).first();
}

export async function composite(item, db, cfg, ds, pricePixie) {
  const kind = item.kind;

  let list;
  let pack = null;
  let message = '';
  let card = 0;
  let amount = 0;
  let name = '';
  let delivery = 'other';

  if (kind === 'gift') {
    if (!cfg.features.gift) {
      throw Error('Gift builder is unavailable.');
    }

    list = item.products;

    if (!Array.isArray(list) || !list.length || list.length > 12) {
      throw Error('Choose 1–12 product lines.');
    }

    pack = cfg.packaging.find(
      p => p.id === item.packaging && p.available
    );

    if (!pack) {
      throw Error('Packaging unavailable.');
    }

    message = String(item.message || '').trim();

    if (message.length > 240) {
      throw Error('Gift message is too long.');
    }

    if (message) {
      if (!cfg.card.available) {
        throw Error('Message cards unavailable.');
      }

      card = Math.round(cfg.card.price * 100);
    }

    amount = Math.round(pack.price * 100) + card;
    name = 'Build Your Beauty Box · ' + pack.name;

  } else {
    if (!cfg.features.collections) {
      throw Error('Collections unavailable.');
    }

    const col = cfg.collections.find(
      c => c.id === item.id && c.available
    );

    if (!col) {
      throw Error('Collection unavailable.');
    }

    list = col.products;
    amount = Math.round(col.price * 100);
    name = col.name;
  }

  const details = [];
  const seen = new Set();

  for (const line of list) {
    const id = String(line.id || '');
    const qty = Number(line.qty);

    if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
      throw Error('Invalid gift/collection quantity.');
    }

    if (
      kind === 'gift' &&
      id === 'hair-pixie' &&
      line.kind === 'hair-pixie'
    ) {
      if (!pricePixie) {
        throw Error('Hair pricing unavailable');
      }

      const priced = await pricePixie(line);
      const data = JSON.parse(priced.item_data);

      const key = JSON.stringify([
        id,
        data.length,
        data.weight,
        data.closure,
        data.closure_qty
      ]);

      if (seen.has(key)) {
        throw Error('Duplicate hair selection');
      }

      seen.add(key);

      amount += priced.unit_amount_kobo * qty;
      delivery = 'hair';

      details.push({
        id,
        name: `Pixie Curl SDD donor hair · ${data.length} inches · ${data.weight}g · Black${data.closure === 'none' ? '' : ' · ' + data.closure + ' × ' + data.closure_qty}`,
        qty,
        unit_amount_kobo: priced.unit_amount_kobo,
        ...data
      });

      continue;
    }

    const p = await product(db, id);

    if (
      !p ||
      !(kind === 'gift'
        ? ['in_stock', 'pre_order'].includes(p.status)
        : p.status === 'in_stock')
    ) {
      throw Error('A selected item is unavailable for this gift or collection.');
    }

    const colour = kind === 'gift'
      ? String(line.colour || '').trim()
      : '';

    if (kind === 'gift') {
      const colours = p.delivery_group === 'hair'
        ? [...new Set(
            (
              String(p.description || '').match(
                /(?:^|·)\s*Colou?r:\s*([^·]+)/i
              )?.[1] || ''
            )
              .split(',')
              .map(v => v.trim())
              .filter(Boolean)
          )]
        : [];

      if (
        (colours.length && !colours.includes(colour)) ||
        (!colours.length && colour)
      ) {
        throw Error('Please select an available product colour.');
      }
    }

    const key = JSON.stringify([id, colour]);

    if (seen.has(key)) {
      throw Error('Duplicate gift/collection selection');
    }

    seen.add(key);

    const unit = effectivePrice(
      p.price_naira,
      ds[id]
    ).kobo;

    if (!Number.isSafeInteger(unit) || unit < 100) {
      throw Error('Invalid item price.');
    }

    if (kind === 'gift') {
      amount += unit * qty;
    }

    if (p.delivery_group === 'hair') {
      delivery = 'hair';
    }

    details.push({
      id,
      name: p.name + (colour ? ' · ' + colour : ''),
      qty,
      unit_amount_kobo: unit,
      ...(colour ? { colour } : {}),
      ...(p.status === 'pre_order'
        ? { status: 'pre_order' }
        : {})
    });
  }

  if (
    !Number.isSafeInteger(amount) ||
    amount < 100 ||
    Math.round(Number(item.price) * 100) !== amount ||
    Number(item.qty) !== 1
  ) {
    throw Error('Gift/collection price or selection changed. Please rebuild it.');
  }

  return {
    name,
    qty: 1,
    unit_amount_kobo: amount,
    product_id: null,
    item_data: JSON.stringify({
      delivery_group: delivery,
      products: details,
      packaging: pack
        ? {
            name: pack.name,
            price_kobo: Math.round(pack.price * 100)
          }
        : null,
      message,
      card_kobo: card
    })
  };
}
