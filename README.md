# Gray & Field — website

Menswear shop for the Australian market. Hosted free on Cloudflare Workers, with payments by Stripe Checkout.

## What's here

| Path | What it is |
|---|---|
| `public/index.html` | Home page |
| `public/shop.html` | All products, with category filters |
| `public/product.html` | One product (`/product.html?id=merino-crew-knit`) |
| `public/info.html` | Shipping, returns, size guide, contact |
| `public/success.html` | Shown after a customer pays |
| `public/data/products.json` | **Your products and prices — edit this file** |
| `public/assets/` | Styles, script, favicon |
| `src/worker.js` | Creates the Stripe checkout (prices are always taken from `products.json`) |
| `wrangler.jsonc` | Cloudflare settings |

## Products and prices

Edit `public/data/products.json`. Prices are in **cents**: `14900` = $149.00.
While a price is `null` the product shows "Price TBC" and can't be bought.

To add a photo, put the image in `public/images/` (for example `merino-crew-knit.jpg`) and set
`"image": "/images/merino-crew-knit.jpg"`. Portrait photos (4:5) look best.

## Deploy (Cloudflare, free)

1. Push this folder to a GitHub repo.
2. Cloudflare dashboard → Workers & Pages → Create → Import a repository → pick the repo → Deploy.
3. Settings → Domains & Routes → turn on the `workers.dev` address (or add your own domain).

## Turn on payments (Stripe)

1. In Stripe → Developers → API keys, copy the **Secret key** (`sk_test_…` to test, `sk_live_…` for real payments).
2. Cloudflare → your Worker → Settings → Variables and Secrets → Add → type **Secret**,
   name `STRIPE_SECRET_KEY`, value = the key. Save and deploy.
3. Optional flat shipping: add a **Text** variable `SHIPPING_CENTS`, e.g. `1200` for $12 (or `0` for free).
4. Test with Stripe's test card `4242 4242 4242 4242`, any future date, any CVC.

Never put the secret key in any file in this repo.

## Still to fill in

- Prices and real photos (`products.json`, `public/images/`)
- Shipping, returns, size guide and contact details (`public/info.html`)
- ABN in the footer (`public/assets/app.js`, search for `YOUR ABN`)
- Newsletter email address (`public/index.html`, search for `you@yourdomain.com.au`)
