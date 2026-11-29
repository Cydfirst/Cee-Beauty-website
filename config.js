const requiredTables = ['orders', 'order_items', 'products', 'product_categories', 'site_settings', 'order_notifications', 'appointments', 'admin_login_limits'];

export async function onRequestGet({ env }) {
  const dbReady = !!env.DB;
  const key = String(env.PAYSTACK_SECRET_KEY || '');
  const paystackMode = key.startsWith('sk_live_') ? 'live' : key.startsWith('sk_test_') ? 'test' : 'not_configured';
  let schemaReady = false;
  if (dbReady) {
    try {
      const checks = await Promise.all(requiredTables.map(name => env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind(name).first()));
      schemaReady = checks.every(Boolean);
    } catch {
      schemaReady = false;
    }
  }
  const ready = dbReady && paystackMode === 'live' && schemaReady;
  return new Response(JSON.stringify({ ready, mode: paystackMode, live: paystackMode === 'live', db: dbReady, schema: schemaReady, media: !!env.PRODUCT_IMAGES, email: !!env.RESEND_API_KEY && !!env.EMAIL_FROM }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
  });
}
