/* Gray & Field — site script
   - Draws the shared header, footer and bag on every page
   - Loads products from /data/products.json (edit that file to change products and prices)
   - Keeps the bag in this browser and sends it to /api/checkout, which opens Stripe Checkout */
(function () {
  'use strict';

  var BAG_KEY = 'gf-bag-v1';
  var state = { products: [], currency: 'aud' };

  // ---------- helpers ----------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(cents) {
    if (cents == null) return 'Price TBC';
    return '$' + (cents / 100).toLocaleString('en-AU', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });
  }
  function byId(id) { return state.products.find(function (p) { return p.id === id; }); }
  function photo(p, label, extraClass) {
    var img = p && p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy">' : (label === '' ? '' : '<span class="photo__label">' + esc(label || 'Product photo') + '</span>');
    return '<div class="photo ' + (extraClass || '') + '" style="--tone:' + esc((p && p.tone) || '#B9B3A6') + '">' + img + '</div>';
  }
  var ICON = {
    search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    account: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    bag: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>',
    menu: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    arrow: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };
  var LOGO = '<span class="logo__word">GRAY<span class="logo__amp">&amp;</span>FIELD</span>';

  // ---------- bag ----------
  function readBag() {
    try { var b = JSON.parse(localStorage.getItem(BAG_KEY) || '[]'); return Array.isArray(b) ? b : []; } catch (e) { return []; }
  }
  function saveBag(b) { try { localStorage.setItem(BAG_KEY, JSON.stringify(b)); } catch (e) {} renderBag(); }
  function addToBag(item) {
    var b = readBag();
    var same = b.find(function (x) { return x.id === item.id && x.size === item.size && x.colour === item.colour; });
    if (same) same.qty = Math.min(10, same.qty + 1); else b.push({ id: item.id, size: item.size, colour: item.colour, qty: 1 });
    saveBag(b);
    openBag();
  }
  function bagCount() { return readBag().reduce(function (n, x) { return n + x.qty; }, 0); }

  // ---------- shared chrome ----------
  function drawChrome() {
    var header = $('#site-header');
    if (header) {
      header.innerHTML =
        '<div class="topline">Made for the Australian seasons</div>' +
        '<header class="header"><div class="header__row wrap">' +
          '<nav class="nav" id="nav" aria-label="Main">' +
            '<a href="/shop.html">Shop</a><a href="/#collections">Collections</a><a href="/#material">Material</a><a href="/#journal">Journal</a>' +
          '</nav>' +
          '<div class="tools" style="justify-content:flex-start;flex:0 0 auto" data-menu-wrap><button class="icon-btn menu-btn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="nav" data-menu>' + ICON.menu + '</button></div>' +
          '<a class="logo" href="/" aria-label="Gray &amp; Field home">' + LOGO + '<span class="logo__sub">Menswear · Australia</span></a>' +
          '<div class="tools">' +
            '<a class="icon-btn" data-hide-sm href="/shop.html" aria-label="Search the shop">' + ICON.search + '</a>' +
            '<button class="bag-btn" type="button" data-open-bag aria-label="Open bag">' + ICON.bag + '<span><span class="bag-word">Bag </span>(<b data-count style="font-weight:400">0</b>)</span></button>' +
          '</div>' +
        '</div></header>';
      var menuBtn = $('[data-menu]', header), nav = $('#nav', header);
      menuBtn.addEventListener('click', function () {
        var open = nav.classList.toggle('is-open');
        menuBtn.setAttribute('aria-expanded', String(open));
      });
      $('[data-open-bag]', header).addEventListener('click', openBag);
    }
    var footer = $('#site-footer');
    if (footer) {
      footer.innerHTML =
        '<footer class="footer"><div class="footer__top">' +
          '<div style="flex:1 1 280px">' + LOGO + '<p style="margin:16px 0 0;font-size:14px;line-height:1.6;max-width:300px">Menswear for the Australian seasons.</p></div>' +
          '<div class="footer__cols">' +
            '<div class="footer__col"><div class="footer__h">Shop</div><a href="/shop.html#Outerwear">Outerwear</a><a href="/shop.html#Knitwear">Knitwear</a><a href="/shop.html#Shirts">Shirts</a><a href="/shop.html#Trousers">Trousers</a></div>' +
            '<div class="footer__col"><div class="footer__h">Help</div><a href="/info.html#shipping">Shipping</a><a href="/info.html#returns">Returns</a><a href="/info.html#sizes">Size guide</a><a href="/info.html#contact">Contact</a></div>' +
            '<div class="footer__col"><div class="footer__h">Brand</div><a href="/#material">Material</a><a href="/#journal">Journal</a><a href="https://www.instagram.com/" rel="noopener">Instagram</a></div>' +
          '</div></div>' +
          '<div class="footer__base"><span>© ' + new Date().getFullYear() + ' Gray &amp; Field. Prices in AUD.</span><span>ABN [YOUR ABN]</span></div>' +
        '</footer>';
    }
    // bag drawer
    var d = document.createElement('div');
    d.innerHTML =
      '<div class="scrim" hidden data-close-bag></div>' +
      '<aside class="drawer" hidden role="dialog" aria-modal="true" aria-labelledby="bag-title" id="bag">' +
        '<div class="drawer__head"><h2 id="bag-title">Your bag</h2><button class="icon-btn" type="button" aria-label="Close bag" data-close-bag>' + ICON.close + '</button></div>' +
        '<div class="drawer__body" data-bag-lines></div>' +
        '<div class="drawer__foot" data-bag-foot></div>' +
      '</aside>';
    document.body.appendChild(d);
    document.querySelectorAll('[data-close-bag]').forEach(function (el) { el.addEventListener('click', closeBag); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#bag').hidden) closeBag(); });
  }
  var lastFocus = null;
  function openBag() {
    lastFocus = document.activeElement;
    $('#bag').hidden = false; $('.scrim').hidden = false;
    renderBag();
    var c = $('#bag [data-close-bag]'); if (c) c.focus();
  }
  function closeBag() {
    $('#bag').hidden = true; $('.scrim').hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function renderBag() {
    document.querySelectorAll('[data-count]').forEach(function (el) { el.textContent = bagCount(); });
    var linesEl = $('[data-bag-lines]'), footEl = $('[data-bag-foot]');
    if (!linesEl) return;
    var bag = readBag().filter(function (x) { return byId(x.id); });
    if (!bag.length) {
      linesEl.innerHTML = '<p class="empty">Your bag is empty.</p>';
      footEl.innerHTML = '<a class="btn btn--wide" href="/shop.html">Shop the collection</a>';
      return;
    }
    var total = 0, unpriced = false;
    linesEl.innerHTML = bag.map(function (x, i) {
      var p = byId(x.id);
      if (p.price == null) unpriced = true; else total += p.price * x.qty;
      return '<div class="line">' + photo(p, '') +
        '<div class="line__info"><a class="line__name" href="/product.html?id=' + encodeURIComponent(p.id) + '">' + esc(p.name) + '</a>' +
        '<div class="line__meta">' + esc(x.colour) + ' · Size ' + esc(x.size) + '</div>' +
        '<div>' + money(p.price == null ? null : p.price * x.qty) + '</div>' +
        '<div class="qty"><button type="button" aria-label="One less" data-dec="' + i + '">−</button><span aria-live="polite">' + x.qty + '</span><button type="button" aria-label="One more" data-inc="' + i + '">+</button>' +
        '<button class="remove" type="button" data-rm="' + i + '">Remove</button></div></div></div>';
    }).join('');
    footEl.innerHTML =
      '<div class="total"><span>Subtotal</span><span>' + (unpriced ? 'Price TBC' : money(total)) + '</span></div>' +
      '<p class="notice" style="margin:0">Shipping is worked out at checkout.</p>' +
      '<button class="btn btn--wide" type="button" data-checkout' + (unpriced ? ' disabled' : '') + '>Checkout</button>' +
      (unpriced ? '<p class="notice" style="margin:0">Checkout opens once prices are set.</p>' : '') +
      '<p class="error" data-checkout-error hidden></p>';
    linesEl.querySelectorAll('[data-inc],[data-dec],[data-rm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var b = readBag().filter(function (x) { return byId(x.id); });
        var i = +(btn.dataset.inc || btn.dataset.dec || btn.dataset.rm);
        if (btn.dataset.inc != null) b[i].qty = Math.min(10, b[i].qty + 1);
        if (btn.dataset.dec != null) b[i].qty = Math.max(1, b[i].qty - 1);
        if (btn.dataset.rm != null) b.splice(i, 1);
        saveBag(b);
      });
    });
    var co = $('[data-checkout]', footEl);
    if (co) co.addEventListener('click', checkout);
  }
  function checkout() {
    var btn = $('[data-checkout]'), err = $('[data-checkout-error]');
    btn.disabled = true; btn.textContent = 'Opening secure checkout…'; err.hidden = true;
    fetch('/api/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: readBag() })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (res.ok && res.j.url) { window.location.href = res.j.url; return; }
        throw new Error(res.j.error || 'Checkout is not available right now.');
      })
      .catch(function (e) {
        err.textContent = e.message || 'Checkout is not available right now.'; err.hidden = false;
        btn.disabled = false; btn.textContent = 'Checkout';
      });
  }

  // ---------- pages ----------
  function card(p) {
    return '<a class="card" href="/product.html?id=' + encodeURIComponent(p.id) + '">' + photo(p) +
      '<div class="card__row"><div><div class="card__name">' + esc(p.name) + '</div><div class="card__meta">' + esc(p.material) + ' · ' + esc(p.colours[0]) + '</div></div>' +
      '<div class="card__price">' + money(p.price) + '</div></div></a>';
  }
  var pages = {
    home: function () {
      var g = $('[data-featured]'); if (g) g.innerHTML = state.products.slice(0, 4).map(card).join('');
    },
    shop: function () {
      var g = $('[data-grid]'), f = $('[data-filters]');
      var cats = ['All'].concat(state.products.map(function (p) { return p.category; }).filter(function (c, i, a) { return a.indexOf(c) === i; }));
      var current = decodeURIComponent((location.hash || '').slice(1)) || 'All';
      if (cats.indexOf(current) < 0) current = 'All';
      function draw() {
        f.innerHTML = cats.map(function (c) { return '<button type="button" class="chip" aria-pressed="' + (c === current) + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
        var list = state.products.filter(function (p) { return current === 'All' || p.category === current; });
        g.innerHTML = list.length ? list.map(card).join('') : '<p class="empty">Nothing here yet.</p>';
        f.querySelectorAll('[data-cat]').forEach(function (b) {
          b.addEventListener('click', function () { current = b.dataset.cat; history.replaceState(null, '', current === 'All' ? location.pathname : '#' + encodeURIComponent(current)); draw(); });
        });
      }
      draw();
    },
    product: function () {
      var id = new URLSearchParams(location.search).get('id');
      var p = byId(id), root = $('[data-product]');
      if (!p) { root.innerHTML = '<div class="page-msg"><h1>Not found</h1><p>We couldn’t find that piece.</p><a class="btn" href="/shop.html">Back to the shop</a></div>'; return; }
      document.title = p.name + ' — Gray & Field';
      function opts(name, list) {
        return '<fieldset class="opt"><legend>' + name + '</legend><div class="opt__row">' + list.map(function (v, i) {
          var id = name + '-' + i;
          return '<input type="radio" name="' + name + '" id="' + id + '" value="' + esc(v) + '"' + (i === 0 && name === 'Colour' ? ' checked' : '') + '><label for="' + id + '">' + esc(v) + '</label>';
        }).join('') + '</div></fieldset>';
      }
      root.innerHTML =
        '<div class="pdp wrap">' + photo(p, 'Product photo', 'pdp__photo') +
        '<div class="pdp__info"><div class="crumbs"><a href="/shop.html">Shop</a> / <a href="/shop.html#' + encodeURIComponent(p.category) + '">' + esc(p.category) + '</a></div>' +
        '<h1>' + esc(p.name) + '</h1><div class="pdp__price">' + money(p.price) + '</div>' +
        '<p class="pdp__desc">' + esc(p.description) + '</p>' +
        '<form data-add>' + opts('Colour', p.colours) + opts('Size', p.sizes) +
        '<button class="btn btn--wide" type="submit">Add to bag</button><p class="error" data-add-error hidden>Please choose a size.</p></form>' +
        '<ul class="pdp__details">' + p.details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></div></div>';
      $('[data-add]').addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(e.target), size = fd.get('Size'), colour = fd.get('Colour');
        if (!size) { $('[data-add-error]').hidden = false; return; }
        $('[data-add-error]').hidden = true;
        addToBag({ id: p.id, size: size, colour: colour });
      });
    },
    success: function () { saveBag([]); }
  };

  // ---------- start ----------
  drawChrome();
  fetch('/data/products.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (d) { state.products = d.products || []; state.currency = d.currency || 'aud'; })
    .catch(function () { state.products = []; })
    .then(function () {
      var name = document.body.dataset.page;
      if (pages[name]) pages[name]();
      renderBag();
    });
  if (new URLSearchParams(location.search).get('bag') === 'open') setTimeout(openBag, 300);
})();
