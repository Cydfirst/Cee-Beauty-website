const requiredTables = ['orders', 'order_items', 'products', 'product_categories', 'site_settings', 'order_notifications', 'appointments', 'admin_login_limits'];

export async function onRequestGet({ env, request }) {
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
  const testAllowed = env.CEE_PREVIEW_TEST === 'yes' && paystackMode === 'test';
  const host = request ? new URL(request.url).hostname.toLowerCase() : '';
  const productionHost = ['ceebeautyaesthetics.com.ng','www.ceebeautyaesthetics.com.ng'].includes(host);
  const ready = dbReady && schemaReady && (testAllowed && !productionHost || (productionHost && paystackMode === 'live' && env.CEE_PREVIEW_TEST !== 'yes'));
  return new Response(JSON.stringify({ ready, mode: paystackMode, live: paystackMode === 'live', db: dbReady, schema: schemaReady, media: !!env.PRODUCT_IMAGES, email: !!env.RESEND_API_KEY }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
  });
}
