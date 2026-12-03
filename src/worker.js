// Gray & Field — Cloudflare Worker
// Serves the website files from /public, and one API route:
//   POST /api/checkout  → creates a Stripe Checkout session and returns its URL.
// Prices always come from /public/data/products.json on the server, never from the browser,
// so nobody can change a price before paying.
//
// Needs one secret in Cloudflare (Settings → Variables and Secrets):
//   STRIPE_SECRET_KEY = sk_test_... (test) or sk_live_... (real payments)

const MAX_QTY = 10;
const MAX_LINES = 20;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/checkout') {
      if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
      try {
        return await checkout(request, env, url);
      } catch (e) {
        return json({ error: 'Checkout is not available right now. Please try again shortly.' }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};

async function checkout(request, env, url) {
  if (!env.STRIPE_SECRET_KEY) {
    return json({ error: 'Checkout is not set up yet. Please contact us to order.' }, 503);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
  const items = Array.isArray(body && body.items) ? body.items.slice(0, MAX_LINES) : [];
  if (!items.length) return json({ error: 'Your bag is empty.' }, 400);

  // Load the product list from the site's own files.
  const res = await env.ASSETS.fetch(new Request(new URL('/data/products.json', url.origin)));
  const catalog = await res.json();
  const currency = (catalog.currency || 'aud').toLowerCase();
  const byId = new Map((catalog.products || []).map((p) => [p.id, p]));

  const form = new URLSearchParams();
  form.set('mode', 'payment');
  form.set('success_url', `${url.origin}/success.html?session_id={CHECKOUT_SESSION_ID}`);
  form.set('cancel_url', `${url.origin}/shop.html?bag=open`);
  form.set('shipping_address_collection[allowed_countries][0]', 'AU');
  form.set('phone_number_collection[enabled]', 'true');
  form.set('billing_address_collection', 'auto');

  let n = 0;
  for (const it of items) {
    const p = byId.get(String(it && it.id));
    if (!p) return json({ error: 'An item in your bag is no longer available.' }, 400);
    if (!Number.isInteger(p.price) || p.price <= 0) return json({ error: `${p.name} isn’t available to buy yet.` }, 400);
    const size = String(it.size || '');
    const colour = String(it.colour || '');
    if (!p.sizes.includes(size) || !p.colours.includes(colour)) return json({ error: `Please choose the size and colour of ${p.name} again.` }, 400);
    const qty = Math.min(MAX_QTY, Math.max(1, parseInt(it.qty, 10) || 1));
    const k = `line_items[${n}]`;
    form.set(`${k}[quantity]`, String(qty));
    form.set(`${k}[price_data][currency]`, currency);
    form.set(`${k}[price_data][unit_amount]`, String(p.price));
    form.set(`${k}[price_data][product_data][name]`, `${p.name} — ${colour}, size ${size}`);
    form.set(`${k}[price_data][product_data][metadata][product_id]`, p.id);
    n++;
  }

  // Optional flat shipping rate, set in Cloudflare as a variable (in cents), e.g. SHIPPING_CENTS = 1200 for $12.
  const ship = parseInt(env.SHIPPING_CENTS || '', 10);
  if (Number.isInteger(ship) && ship >= 0) {
    form.set('shipping_options[0][shipping_rate_data][type]', 'fixed_amount');
    form.set('shipping_options[0][shipping_rate_data][display_name]', ship === 0 ? 'Free shipping' : 'Standard shipping');
    form.set('shipping_options[0][shipping_rate_data][fixed_amount][amount]', String(ship));
    form.set('shipping_options[0][shipping_rate_data][fixed_amount][currency]', currency);
  }

  const stripe = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });
  const session = await stripe.json();
  if (!stripe.ok || !session.url) {
    return json({ error: 'Checkout is not available right now. Please try again shortly.' }, 502);
  }
  return json({ url: session.url });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
