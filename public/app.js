// P & F Store Kit — Enhanced Storefront Engine
// Reads public catalog data from a Google Sheet (or multi-theme Sandbox) and submits pickup orders.
const App = (() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const toCents = n => Math.round((Number(n) || 0) * 100);
  const fromCents = c => Math.round(c) / 100;
  const money = n => '$' + fromCents(toCents(n)).toFixed(2);
  const moneyC = c => '$' + fromCents(c).toFixed(2);
  const slug = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const web = u => /^https:\/\//i.test(u || '') ? esc(u) : '';
  const hex = c => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c || '') ? c : '';
  const icon = d => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  const THEMES = {
    Boutique: {
      main: '#15110f', accent: '#c89445', bg: '#ffffff', ink: '#2a2523', soft: '#f4f0ea', hero: '#1b1310',
      scene: 'rail', head: '"Playfair Display",Georgia,serif', hw: 600, hs: 'italic',
      body: 'Figtree,system-ui,sans-serif', r: 8, shape: 'Rounded',
      fonts: 'family=Figtree:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;1,500'
    },
    Coastal: {
      main: '#0a3b49', accent: '#ff7f5f', bg: '#ffffff', ink: '#12313a', soft: '#e4f1ee', hero: '#0a3b49',
      scene: 'sea', head: 'Archivo,system-ui,sans-serif', hw: 700, hs: 'normal',
      body: 'Figtree,system-ui,sans-serif', r: 16, shape: 'Pill',
      fonts: 'family=Archivo:wdth,wght@112,700&family=Figtree:wght@400;500;600;700'
    },
    Thrift: {
      main: '#7d2316', accent: '#f2b632', bg: '#fffaf0', ink: '#3b1d12', soft: '#fbe7b8', hero: '#7d2316',
      scene: 'shelf', head: '"Lilita One",Impact,sans-serif', hw: 400, hs: 'normal',
      body: 'Rubik,system-ui,sans-serif', r: 4, shape: 'Square',
      fonts: 'family=Lilita+One&family=Rubik:wght@400;500;600'
    },
    Minimal: {
      main: '#111111', accent: '#d6d6d0', bg: '#ffffff', ink: '#222222', soft: '#f2f2f0', hero: '#e9e9e5',
      scene: 'plain', head: '"Inter Tight",system-ui,sans-serif', hw: 600, hs: 'normal',
      body: '"Inter Tight",system-ui,sans-serif', r: 0, shape: 'Square',
      fonts: 'family=Inter+Tight:wght@400;500;600;700'
    }
  };

  const SIZE_ORDER = ['xxs', 'xs', 's', 'm', 'l', 'xl', '1x', 'xxl', '2x', 'xxxl', '3x', '4x', 'os', 'one size'];
  function sortSizes(list) {
    return [...list].sort((a, b) => {
      const la = a.toLowerCase(), lb = b.toLowerCase();
      const ia = SIZE_ORDER.indexOf(la), ib = SIZE_ORDER.indexOf(lb);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      const na = parseFloat(a), nb = parseFloat(b);
      if (!isNaN(na) && !isNaN(nb) && String(na) === a.trim() && String(nb) === b.trim()) return na - nb;
      return a.localeCompare(b, undefined, {numeric: true, sensitivity: 'base'});
    });
  }

  const readable = h => {
    h = h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h;
    const l = [1, 3, 5]
      .map(i => parseInt(h.slice(i, i + 2), 16) / 255)
      .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * l[0] + .7152 * l[1] + .0722 * l[2] > .18 ? '#111111' : '#ffffff';
  };

  let store, set, key, theme, chromeSig = '', currentFonts = '';
  const state = {
    cart: [], code: '', deal: null, pick: {}, form: {},
    filter: {}, done: null, cartNotice: '', drawerOpen: false,
    lightbox: null, recent: []
  };

  const live = () => (store?.products || []).filter(p => p['Show on site?'] === 'Yes');
  const byId = id => live().find(p => p['Product ID'].toLowerCase() === id);
  const stockOf = p => (store?.stock || []).filter(s => s['Product ID'] === p['Product ID']);
  const left = p => stockOf(p).reduce((n, s) => n + Math.max(0, Number(s.Available) || 0), 0);
  const hasSale = p => Number(p['Sale price']) > 0 && Number(p['Sale price']) < Number(p.Price);
  const priceOf = p => hasSale(p) ? Number(p['Sale price']) : Number(p.Price);
  const cats = () => [...(store?.categories || [])].sort((a, b) => (Number(a['Menu order']) || 0) - (Number(b['Menu order']) || 0));

  const save = () => { try { localStorage.setItem('cart:' + key, JSON.stringify(state.cart)); } catch {} };
  const saveRecent = () => { try { localStorage.setItem('recent:' + key, JSON.stringify(state.recent)); } catch {} };
  const loadRecent = () => { try { state.recent = JSON.parse(localStorage.getItem('recent:' + key)) || []; } catch { state.recent = []; } };

  function trackRecent(id) {
    state.recent = [id, ...state.recent.filter(x => x !== id)].slice(0, 6);
    saveRecent();
  }

  function restore(notifyChanges) {
    let raw = [];
    try { raw = JSON.parse(localStorage.getItem('cart:' + key)) || []; } catch { raw = []; }
    const next = [], changed = [];
    for (const l of raw) {
      const s = (store.stock || []).find(x => x.SKU === l.sku);
      const p = s && live().find(x => x['Product ID'] === s['Product ID']);
      const avail = s ? Math.max(0, Number(s.Available) || 0) : 0;
      if (!s || !p || avail < 1 || l.qty < 1) {
        if (notifyChanges) changed.push((p ? p.Name : l.sku) + ' (sold out)');
        continue;
      }
      const clamped = Math.min(l.qty, avail);
      if (notifyChanges && clamped < l.qty) changed.push(`${p.Name} (reduced to ${clamped})`);
      next.push({sku: l.sku, qty: clamped});
    }
    state.cart = next;
    if (notifyChanges && changed.length) {
      state.cartNotice = 'Availability changed for: ' + changed.join(', ') + '.';
    }
  }

  function paint() {
    theme = THEMES[set.Theme] || THEMES.Boutique;
    const c = {
      main: hex(set['Main color']) || theme.main,
      accent: hex(set['Accent color']) || theme.accent,
      bg: hex(set['Background color']) || theme.bg,
      ink: hex(set['Text color']) || theme.ink
    };
    const btn = {Rounded: '8px', Square: '0px', Pill: '99px'}[set['Button shape'] || theme.shape] || '8px';
    const hero = hex(set['Main color']) && set.Theme !== 'Minimal' ? c.main : theme.hero;
    const v = {
      ...c,
      soft: hex(set['Background color']) ? `color-mix(in srgb,${c.accent} 14%,${c.bg})` : theme.soft,
      hero,
      'on-hero': readable(hero),
      'on-main': readable(c.main),
      'on-accent': readable(c.accent),
      head: theme.head,
      hw: theme.hw,
      hs: theme.hs,
      body: theme.body,
      r: theme.r + 'px',
      btn
    };
    for (const [k, x] of Object.entries(v)) document.documentElement.style.setProperty('--' + k, x);

    // Load only the Google Fonts needed by the active theme
    const fontEl = $('theme-fonts');
    if (fontEl && theme.fonts && currentFonts !== theme.fonts) {
      currentFonts = theme.fonts;
      fontEl.href = `https://fonts.googleapis.com/css2?${theme.fonts}&display=swap`;
    }
  }

  const photos = (p, color) => [
    ...new Set([
      web(color && stockOf(p).find(s => s.Color === color && web(s['Color photo']))?.['Color photo']),
      ...[1, 2, 3, 4].map(i => web(p['Photo ' + i]))
    ].filter(Boolean))
  ];

  const picture = (p, color, i = 0, name = '', hoverSwap = false) => {
    const list = photos(p, name);
    const u = list[i] || list[0] || (!name && web(stockOf(p).find(s => web(s['Color photo']))?.['Color photo']));
    if (u) {
      const second = hoverSwap && list[1] ? `<img class="hover-img" src="${list[1]}" alt="" loading="lazy">` : '';
      return `<img src="${u}" alt="${esc(p.Name + (name ? ', ' + name : ''))}" loading="lazy">${second}`;
    }
    return p._art && window.artFor ? window.artFor(p, hex(color) || p._color) : `<div class="none">Photo coming soon</div>`;
  };

  const priceHtml = p => hasSale(p)
    ? `<span class="price cut">${money(p['Sale price'])}<s>${money(p.Price)}</s></span>`
    : `<span class="price">${money(p.Price)}</span>`;

  const tags = p => {
    const t = [], avail = left(p);
    if (!avail) t.push('<span class="plain">Sold out</span>');
    else {
      if (hasSale(p)) t.push(`<span>${Math.round((1 - Number(p['Sale price']) / Number(p.Price)) * 100)}% off</span>`);
      if (p.Badge) t.push(`<span class="plain">${esc(p.Badge)}</span>`);
      else if (avail === 1) t.push('<span class="low">Only 1 left</span>');
    }
    return t.length ? `<div class="tag">${t.join('')}</div>` : '';
  };

  const choices = p => {
    const n = k => new Set(stockOf(p).map(s => s[k]).filter(Boolean)).size;
    return [[n('Color'), 'colors'], [n('Size'), 'sizes']].filter(x => x[0] > 1).map(x => x.join(' ')).join(', ');
  };

  function card(p) {
    const rows = stockOf(p);
    const colors = [...new Map(rows.filter(s => hex(s['Color code'])).map(s => [s.Color, s['Color code']])).values()];
    const availRows = rows.filter(s => s.Available > 0);
    const singleSku = availRows.length === 1 ? availRows[0] : null;
    const quickBtn = singleSku
      ? `<button type="button" class="quick-add" data-quick="${esc(singleSku.SKU)}" aria-label="Quick add ${esc(p.Name)}">+ Quick add</button>`
      : availRows.length > 1
        ? `<a class="quick-add" href="#${esc(p['Product ID'].toLowerCase())}" style="text-decoration:none;display:grid;place-items:center">Choose options</a>`
        : '';
    return `<article class="card ${left(p) ? '' : 'sold'}">
      <div class="shot">
        <a class="card-link" href="#${esc(p['Product ID'].toLowerCase())}" aria-label="${esc(p.Name)}">${picture(p, '', 0, '', true)}</a>
        ${tags(p)}
        ${quickBtn}
      </div>
      <a class="card-link" href="#${esc(p['Product ID'].toLowerCase())}">
        <div class="dots">${colors.slice(0, 5).map(c => `<i style="background:${c}"></i>`).join('')}${colors.length > 5 ? `<span>+${colors.length - 5}</span>` : ''}</div>
        <strong>${esc(p.Name)}</strong>
        ${priceHtml(p)}<br>
        <small>${esc(p.Condition)}${choices(p) ? ' · ' + choices(p) : ''}</small>
      </a>
    </article>`;
  }

  const methods = () => [
    set['Accept Venmo?'] === 'Yes' && 'Venmo',
    set['Accept card online?'] === 'Yes' && web(set['Card payment link']) && 'Card',
    set['Accept cash at pickup?'] === 'Yes' && 'Cash'
  ].filter(Boolean);

  const payText = () => {
    const m = methods().map(x => x === 'Cash' ? 'cash at pickup' : x === 'Card' ? 'card online' : x);
    if (!m.length) return 'arrangement with the store';
    if (m.length === 1) return m[0];
    return m.slice(0, -1).join(', ') + ' or ' + m[m.length - 1];
  };

  // Non-destructive header/footer updates: rebuilds markup ONLY when store metadata changes,
  // eliminating image/scroll flicker during clicks and filter changes.
  function chrome(activeRoute) {
    const navItems = [
      ['all', 'All'],
      ...cats().filter(c => c['Show in menu?'] === 'Yes').map(c => ['shop-' + slug(c.Category), c.Category]),
      ['sale', 'Sale']
    ];
    const sig = JSON.stringify([
      set['Store name'], set.Tagline, set['Logo link'], set['Announcement bar'],
      set['Pickup address'], set['Pickup hours'], set['Contact email'], set['Contact phone'],
      set['Instagram link'], set['Facebook link'], navItems
    ]);

    if (sig !== chromeSig) {
      chromeSig = sig;
      $('announce').innerHTML = set['Announcement bar'] ? `<p>${esc(set['Announcement bar'])}</p>` : '';
      $('header').innerHTML = `<div class="wrap">
        <div class="top">
          <form class="search" id="search-form" role="search">
            <input id="search" type="search" placeholder="Search the shop" aria-label="Search the shop" value="">
            <button type="submit" aria-label="Search">${icon('M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM20 20l-4-4')}</button>
          </form>
          <a class="logo" href="#home">${web(set['Logo link']) ? `<img src="${web(set['Logo link'])}" alt="${esc(set['Store name'])}">` : esc(set['Store name'])}</a>
          <button type="button" class="cart-btn" id="open-drawer" aria-label="Open cart">
            ${icon('M6 8h12l1 12H5zM9 8V7a3 3 0 0 1 6 0v1')}
            <span>Cart</span>
            <span class="count" id="cart-count" aria-label="0 items">0</span>
          </button>
        </div>
        <div class="cats-wrap">
          <nav class="cats" aria-label="Shop">
            ${navItems.map(([h, t]) => `<a href="#${h}" data-nav="${h}">${esc(t)}</a>`).join('')}
          </nav>
        </div>
      </div>`;

      $('search-form').onsubmit = e => {
        e.preventDefault();
        const q = $('search').value.trim();
        state.filter = q ? {q} : {};
        go(buildHash('search', state.filter));
      };
      $('open-drawer').onclick = () => {
        if (here === 'cart' || here === 'checkout') return go('cart');
        openDrawer();
      };

      const social = ['Instagram', 'Facebook']
        .filter(s => web(set[s + ' link']))
        .map(s => `<li><a href="${web(set[s + ' link'])}" target="_blank" rel="noopener noreferrer">${s}</a></li>`)
        .join('');
      const phoneHref = set['Contact phone'] ? 'tel:' + String(set['Contact phone']).replace(/[^\d+]/g, '') : '';
      $('footer').innerHTML = `<div class="wrap">
        <div><h3>${esc(set['Store name'])}</h3><p>${esc(set.Tagline)}</p></div>
        <div><h3>Pickup</h3><p>${esc(set['Pickup address'])}<br>${esc(set['Pickup hours'])}</p></div>
        <div><h3>Help</h3><ul>
          <li><a href="#about">About, pickup &amp; returns</a></li>
          ${set['Contact email'] ? `<li><a href="mailto:${esc(set['Contact email'])}">${esc(set['Contact email'])}</a></li>` : ''}
          ${set['Contact phone'] ? `<li><a href="${esc(phoneHref)}">${esc(set['Contact phone'])}</a></li>` : ''}
          ${social}
        </ul></div>
      </div>`;
    }

    // Lightweight in-place state sync
    const n = state.cart.reduce((t, l) => t + l.qty, 0);
    const badge = $('cart-count');
    if (badge) { badge.textContent = String(n); badge.setAttribute('aria-label', `${n} items`); }
    const searchEl = $('search');
    if (searchEl && document.activeElement !== searchEl) searchEl.value = state.filter.q || '';
    $('header').querySelectorAll('nav.cats a').forEach(a => {
      if (a.dataset.nav === activeRoute) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function storeToday() {
    if (store?.today && /^\d{4}-\d{2}-\d{2}$/.test(store.today)) return store.today;
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  }

  const lines = () => state.cart
    .map(l => {
      const s = store.stock.find(x => x.SKU === l.sku);
      const p = s && store.products.find(x => x['Product ID'] === s['Product ID']);
      if (!s || !p) return null;
      return {...l, s, p, unitC: toCents(priceOf(p)), totalC: toCents(priceOf(p)) * l.qty};
    })
    .filter(Boolean);

  function totals() {
    const itemsC = lines().reduce((n, l) => n + l.totalC, 0);
    const d = state.deal;
    const minC = d ? toCents(d['Minimum order']) : 0;
    const ok = Boolean(d && itemsC >= minC);
    const shortC = d && !ok ? Math.max(0, minC - itemsC) : 0;
    const discountC = ok
      ? Math.min(itemsC, d.Kind === 'Percent' ? Math.round(itemsC * Number(d.Value) / 100) : toCents(d.Value))
      : 0;
    const taxC = Math.round((itemsC - discountC) * (Number(set['Sales tax rate']) || 0));
    const totalC = itemsC - discountC + taxC;
    return {
      itemsC, discountC, taxC, totalC, minC, shortC,
      items: fromCents(itemsC), discount: fromCents(discountC),
      tax: fromCents(taxC), total: fromCents(totalC),
      code: ok ? d.Code : ''
    };
  }

  function addSkuToCart(sku, reqQty = 1, openCartDrawer = false) {
    const s = store.stock.find(x => x.SKU === sku);
    const p = s && live().find(x => x['Product ID'] === s['Product ID']);
    if (!s || !p || s.Available < 1) {
      toast('<span>Sorry, this item is sold out.</span>');
      return false;
    }
    const existing = state.cart.find(l => l.sku === sku);
    const current = existing ? existing.qty : 0;
    const remaining = Math.max(0, s.Available - current);
    if (remaining < 1) {
      toast(`<span>All ${s.Available} available are already in your cart.</span><button type="button" class="toast-act" data-open-drawer="1">View cart</button>`);
      return false;
    }
    const added = Math.min(reqQty, remaining);
    if (existing) existing.qty += added;
    else state.cart.push({sku, qty: added});
    save();
    refresh();
    if (openCartDrawer) {
      openDrawer();
      if (added < reqQty) toast(`<span>Added ${added} — all ${s.Available} available are now in your cart.</span>`);
    } else if (added < reqQty) {
      toast(`<span>Added ${added} — all ${s.Available} available are now in your cart.</span><button type="button" class="toast-act" data-open-drawer="1">View cart</button>`);
    } else {
      toast(`<span>Added to your cart</span><button type="button" class="toast-act" data-open-drawer="1">View cart</button>`);
    }
    return true;
  }

  function renderDrawer() {
    const el = $('cart-drawer');
    if (!state.drawerOpen) return;
    const list = lines();
    const t = totals();
    el.innerHTML = `
      <div class="drawer-head">
        <h2>Your cart (${state.cart.reduce((n, l) => n + l.qty, 0)})</h2>
        <button type="button" class="icon-close" id="close-drawer" aria-label="Close cart">&times;</button>
      </div>
      <div class="drawer-body">
        ${list.length ? list.map(l => `
          <div class="line">
            <a href="#${esc(l.p['Product ID'].toLowerCase())}" data-close-drawer="1" aria-label="${esc(l.p.Name)}">
              <div class="shot">${picture(l.p, l.s['Color code'], 0, l.s.Color)}</div>
            </a>
            <div>
              <a href="#${esc(l.p['Product ID'].toLowerCase())}" data-close-drawer="1">${esc(l.p.Name)}</a>
              <p class="mute" style="font-size:13.5px">${esc([l.s.Color, l.s.Size].filter(Boolean).join(', '))}</p>
              <div class="under">
                <div class="qty">
                  <button type="button" data-dline="${esc(l.sku)}" data-by="-1" aria-label="One less">&minus;</button>
                  <output>${l.qty}</output>
                  <button type="button" data-dline="${esc(l.sku)}" data-by="1" aria-label="One more" ${l.qty >= l.s.Available ? 'disabled' : ''}>+</button>
                </div>
                <button type="button" class="text-btn" data-dline="${esc(l.sku)}" data-by="-999">Remove</button>
              </div>
            </div>
            <span class="price">${moneyC(l.totalC)}</span>
          </div>
        `).join('') : '<div class="empty"><p>Your cart is empty.</p><a class="btn sm" href="#all" data-close-drawer="1">Shop everything</a></div>'}
      </div>
      ${list.length ? `
        <div class="drawer-foot">
          <div class="r"><span>Subtotal</span><span>${moneyC(t.itemsC)}</span></div>
          <p class="mute" style="font-size:13px">Local pickup is free. Discounts &amp; tax calculated at cart/checkout.</p>
          <div class="drawer-btns">
            <a class="btn ghost sm" href="#cart" data-close-drawer="1">View cart</a>
            <a class="btn sm" href="#checkout" data-close-drawer="1">Check out</a>
          </div>
        </div>
      ` : ''}
    `;
  }

  function openDrawer() {
    state.drawerOpen = true;
    $('drawer-backdrop').hidden = false;
    $('cart-drawer').hidden = false;
    document.body.classList.add('no-scroll');
    renderDrawer();
    $('close-drawer')?.focus();
  }

  function closeDrawer() {
    if (!state.drawerOpen) return;
    state.drawerOpen = false;
    $('drawer-backdrop').hidden = true;
    $('cart-drawer').hidden = true;
    document.body.classList.remove('no-scroll');
  }

  function openLightbox(pics, idx, alt) {
    if (!pics.length) return;
    state.lightbox = {pics, idx, alt};
    renderLightbox();
    $('lightbox').hidden = false;
    document.body.classList.add('no-scroll');
    $('lb-close')?.focus();
  }

  function renderLightbox() {
    const lb = state.lightbox;
    if (!lb) return;
    $('lightbox').innerHTML = `
      <button type="button" class="lightbox-close" id="lb-close" aria-label="Close photo viewer">&times;</button>
      <div class="lightbox-inner">
        <img src="${lb.pics[lb.idx]}" alt="${esc(lb.alt)}">
        ${lb.pics.length > 1 ? `
          <div class="lightbox-nav">
            <button type="button" data-lb="-1">Previous</button>
            <span>${lb.idx + 1} / ${lb.pics.length}</span>
            <button type="button" data-lb="1">Next</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  function closeLightbox() {
    if (!state.lightbox) return;
    state.lightbox = null;
    $('lightbox').hidden = true;
    document.body.classList.remove('no-scroll');
  }

  function downloadPickupIcs(o) {
    const day = (o.order['Pickup date'] || storeToday()).replace(/-/g, '');
    const windows = {
      'Morning': ['100000', '120000'],
      'Midday': ['120000', '140000'],
      'Afternoon': ['140000', '170000'],
      'Any time': ['100000', '160000']
    };
    const [startT, endT] = windows[o.order['Pickup time']] || windows['Any time'];
    const summary = `Order Pickup: ${set['Store name']} (${o.order['Order ID']})`;
    const desc = [
      `Order ${o.order['Order ID']} — Total ${money(o.total)} (${o.order['Payment method']})`,
      set['Pickup hours'] ? `Hours: ${set['Pickup hours']}` : '',
      set['Pickup instructions'] || ''
    ].filter(Boolean).join('\\n');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//PF Store Kit//Pickup//EN',
      'BEGIN:VEVENT',
      `UID:${o.order['Order ID']}@pfstorekit`,
      `DTSTART:${day}T${startT}`,
      `DTEND:${day}T${endT}`,
      `SUMMARY:${summary.replace(/[,;]/g, '')}`,
      `LOCATION:${String(set['Pickup address'] || '').replace(/[,;]/g, ' ')}`,
      `DESCRIPTION:${desc}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
    const blob = new Blob([ics], {type: 'text/calendar;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), {href: url, download: `pickup-${o.order['Order ID']}.ics`});
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function syncCarouselArrows() {
    const row = $('best-row');
    if (!row) return;
    const prev = document.querySelector('[data-slide="-1"]');
    const next = document.querySelector('[data-slide="1"]');
    if (prev) prev.disabled = row.scrollLeft <= 2;
    if (next) next.disabled = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
  }

  let stickyObserver = null;
  function syncStickyBuy(p, sku, label) {
    const bar = $('sticky-buy');
    if (stickyObserver) { stickyObserver.disconnect(); stickyObserver = null; }
    if (!p || window.innerWidth > 860) {
      bar.hidden = true;
      document.body.classList.remove('has-sticky');
      return;
    }
    const addBtn = $('add');
    if (!addBtn) { bar.hidden = true; return; }
    bar.innerHTML = `
      <div class="sb-meta">
        <strong>${esc(p.Name)}</strong>
        <span>${money(priceOf(p))}${sku ? ` · ${esc([sku.Color, sku.Size].filter(Boolean).join(', '))}` : ''}</span>
      </div>
      <button type="button" class="btn sm" id="sticky-add" ${label === 'Add to cart' ? '' : 'disabled'}>${esc(label)}</button>
    `;
    stickyObserver = new IntersectionObserver(entries => {
      const visible = entries[0]?.isIntersecting;
      bar.hidden = Boolean(visible);
      document.body.classList.toggle('has-sticky', !visible);
    }, {threshold: 0.1});
    stickyObserver.observe(addBtn);
  }

  const views = {
    home() {
      const best = live().filter(p => p['Best seller?'] === 'Yes');
      const fresh = live().filter(left).sort((a, b) => String(b['Date added']).localeCompare(String(a['Date added']))).slice(0, 4);
      const tiles = cats().filter(c => c['Show on home page?'] === 'Yes').slice(0, 5);
      const goes = set['Banner button goes to'];
      const pic = web(set['Banner photo link']) ? `<img src="${web(set['Banner photo link'])}" alt="">` : window.sceneFor ? window.sceneFor(theme.scene, store) : '';
      const recentProducts = state.recent.map(id => byId(id.toLowerCase())).filter(Boolean).slice(0, 4);
      return `
        <section class="hero ${pic ? '' : 'solo'}">
          <div class="in">
            <div class="say">
              <h1>${esc(set['Banner heading'])}</h1>
              <p>${esc(set['Banner text'])}</p>
              <a class="btn hero-btn" href="#${goes ? 'shop-' + slug(goes) : 'all'}">${esc(set['Banner button'] || 'Shop now')}</a>
            </div>
            ${pic ? `<div class="pic">${pic}</div>` : ''}
          </div>
        </section>
        ${tiles.length > 1 ? `
          <section class="band">
            <div class="wrap">
              <div class="sec-head"><h2>Shop by category</h2></div>
              <div class="tiles" style="--n:${Math.max(3, tiles.length)}">
                ${tiles.map(c => {
                  const p = live().find(p => p.Category === c.Category && (p._art || photos(p).length || stockOf(p).some(s => web(s['Color photo']))));
                  return `<a class="tile" href="#shop-${slug(c.Category)}">${web(c['Tile photo']) ? `<img src="${web(c['Tile photo'])}" alt="">` : p ? picture(p) : ''}<b>${esc(c.Category)}</b></a>`;
                }).join('')}
              </div>
            </div>
          </section>
        ` : ''}
        ${best.length ? `
          <section class="band soft">
            <div class="wrap best">
              <div class="lead">
                <h2>${esc(set['Best sellers heading'])}</h2>
                <p>What local shoppers pick up most.</p>
                <a class="btn ghost" href="#all">Shop all</a>
                <div class="arrows">
                  <button type="button" data-slide="-1" aria-label="Previous" disabled>${icon('M15 5l-7 7 7 7')}</button>
                  <button type="button" data-slide="1" aria-label="Next">${icon('M9 5l7 7-7 7')}</button>
                </div>
              </div>
              <div class="row" id="best-row" tabindex="0" aria-label="${esc(set['Best sellers heading'])}">${best.map(card).join('')}</div>
            </div>
          </section>
        ` : ''}
        ${fresh.length ? `
          <section class="band">
            <div class="wrap">
              <div class="sec-head"><h2>Just in</h2><a href="#all">See everything &rarr;</a></div>
              <div class="grid four">${fresh.map(card).join('')}</div>
            </div>
          </section>
        ` : '<section class="band"><div class="wrap"><h2>New items are on the way</h2><p>Please check back soon.</p></div></section>'}
        ${recentProducts.length ? `
          <section class="band soft">
            <div class="wrap">
              <div class="sec-head"><h2>Recently viewed</h2></div>
              <div class="grid four">${recentProducts.map(card).join('')}</div>
            </div>
          </section>
        ` : ''}
        <section class="band ${recentProducts.length ? '' : 'soft'}">
          <div class="wrap">
            <h2>How pickup works</h2>
            <ol class="steps">
              <li><h3>1. Reserve online</h3><p>We pull your items off the shelf immediately and hold unpaid orders for ${esc(set['Hold unpaid orders (days)'] || 3)} days.</p></li>
              <li><h3>2. Pay your way</h3><p>Pay by ${payText()}. Fast, simple, and transparent.</p></li>
              <li><h3>3. Pick it up locally</h3><p>${esc([set['Pickup hours'], set['Pickup address']].filter(Boolean).join(', at ') || 'We will confirm the time and place with you')}.</p></li>
            </ol>
          </div>
        </section>`;
    },

    list(title, items, note) {
      const f = state.filter, base = items;
      const sizes = sortSizes([...new Set(base.flatMap(p => stockOf(p).filter(s => s.Available > 0).map(s => s.Size)).filter(Boolean))]);
      const colors = [...new Set(base.flatMap(p => stockOf(p).filter(s => s.Available > 0).map(s => s.Color)).filter(Boolean))].sort();
      const conds = [...new Set(base.map(p => p.Condition).filter(Boolean))];
      const maxPrice = Number(f.max) || 0;

      items = items.filter(p =>
        (!f.size || stockOf(p).some(s => s.Size === f.size && s.Available > 0)) &&
        (!f.color || stockOf(p).some(s => s.Color === f.color && s.Available > 0)) &&
        (!f.cond || p.Condition === f.cond) &&
        (!maxPrice || priceOf(p) <= maxPrice) &&
        (!f.stock || left(p))
      );

      const sorts = {
        new: (a, b) => String(b['Date added']).localeCompare(String(a['Date added'])),
        low: (a, b) => priceOf(a) - priceOf(b),
        high: (a, b) => priceOf(b) - priceOf(a)
      };
      items = [...items].sort((a, b) => (left(a) ? 0 : 1) - (left(b) ? 0 : 1) || (sorts[f.sort || 'new'] || sorts.new)(a, b));

      const opt = (v, t, now) => `<option value="${esc(v)}" ${String(v) === String(now || '') ? 'selected' : ''}>${esc(t)}</option>`;
      const activePills = [
        f.size && ['size', `Size: ${f.size}`],
        f.color && ['color', `Color: ${f.color}`],
        f.cond && ['cond', `Condition: ${f.cond}`],
        f.max && ['max', `Under $${f.max}`],
        f.stock && ['stock', 'In stock only']
      ].filter(Boolean);

      return `<div class="wrap">
        <p class="crumb"><a href="#home">Home</a> / ${esc(title)}</p>
        <div class="list-head">
          <h1>${esc(title)}</h1>
          ${base.length ? `<span class="item-count">Showing ${items.length} of ${base.length} ${base.length === 1 ? 'item' : 'items'}</span>` : ''}
        </div>
        ${note ? `<p class="mute" style="margin-top:8px">${esc(note)}</p>` : ''}
        ${base.length ? `
          <div class="tools">
            ${sizes.length ? `<label for="f-size">Size<select id="f-size" data-f="size">${opt('', 'Any size', f.size)}${sizes.map(s => opt(s, s, f.size)).join('')}</select></label>` : ''}
            ${colors.length > 1 ? `<label for="f-color">Color<select id="f-color" data-f="color">${opt('', 'Any color', f.color)}${colors.map(c => opt(c, c, f.color)).join('')}</select></label>` : ''}
            ${conds.length > 1 ? `<label for="f-cond">Condition<select id="f-cond" data-f="cond">${opt('', 'Any condition', f.cond)}${conds.map(c => opt(c, c, f.cond)).join('')}</select></label>` : ''}
            <label for="f-max">Price<select id="f-max" data-f="max">${opt('', 'Any price', f.max)}${opt('25', 'Under $25', f.max)}${opt('50', 'Under $50', f.max)}${opt('100', 'Under $100', f.max)}${opt('200', 'Under $200', f.max)}</select></label>
            <label for="f-sort">Sort by<select id="f-sort" data-f="sort">${opt('new', 'Newest', f.sort || 'new')}${opt('low', 'Price: low to high', f.sort)}${opt('high', 'Price: high to low', f.sort)}</select></label>
            <label class="check" for="f-stock"><input type="checkbox" id="f-stock" data-f="stock" ${f.stock ? 'checked' : ''}>Hide sold out</label>
          </div>
          ${activePills.length ? `
            <div class="active-filters" aria-label="Active filters">
              ${activePills.map(([k, text]) => `<span class="filter-pill">${esc(text)} <button type="button" data-drop-filter="${esc(k)}" aria-label="Remove ${esc(text)}">&times;</button></span>`).join('')}
              <button type="button" class="text-btn" id="clear">Clear all</button>
            </div>
          ` : ''}
        ` : ''}
        ${items.length
          ? `<div class="grid" style="padding-bottom:64px">${items.map(card).join('')}</div>`
          : `<div class="empty"><p>${base.length ? 'Nothing matches those filters.' : 'Nothing here right now.'}</p>${base.length ? '<button type="button" class="btn ghost" id="clear">Clear filters</button>' : '<a class="btn" href="#all">Shop everything</a>'}</div>`}
      </div>`;
    },

    product(p) {
      const rows = stockOf(p);
      const colors = [...new Map(rows.filter(s => s.Color).map(s => [s.Color, s['Color code']]))];
      if (state.pick.id !== p['Product ID']) {
        const first = rows.find(s => s.Available > 0) || rows[0] || {};
        const sameColor = rows.filter(s => (s.Color || '') === (first.Color || ''));
        const okSizes = sameColor.filter(s => s.Available > 0);
        // Auto-select size when only 1 size is in stock for the initial color
        const autoSize = okSizes.length === 1 ? (okSizes[0].Size || '') : (sameColor.length === 1 ? (first.Size || '') : '');
        state.pick = {id: p['Product ID'], color: first.Color || '', size: autoSize, qty: 1, photo: 0};
      }
      const k = state.pick;
      const inColor = rows.filter(s => (s.Color || '') === k.color);
      const sizes = inColor.filter(s => s.Size);
      const allSizes = sortSizes([...new Set(rows.map(s => s.Size).filter(Boolean))]);
      const open = z => sizes.some(s => s.Size === z && s.Available > 0);
      const sku = sizes.length ? inColor.find(s => s.Size === k.size) : inColor[0];
      const have = sku ? (state.cart.find(l => l.sku === sku.SKU)?.qty || 0) : 0;
      const can = sku ? Math.max(0, sku.Available - have) : 99;
      k.qty = Math.max(1, Math.min(k.qty, can || 1));

      const gone = !left(p);
      const label = gone ? 'Sold out' : !sku ? 'Choose a size' : !sku.Available ? 'Sold out' : !can ? 'All we have is in your cart' : 'Add to cart';
      const code = colors.find(c => c[0] === k.color)?.[1];
      const pics = photos(p, k.color);
      const more = live().filter(x => x !== p && x.Category === p.Category)
        .concat(live().filter(x => x !== p && x.Category !== p.Category && left(x)))
        .slice(0, 4);
      const facts = [
        ['Condition', p.Condition],
        ['Brand', p.Brand && p.Brand !== 'Unbranded' ? p.Brand : ''],
        ['SKU', sku?.SKU || ''],
        ...String(p['Extra details'] || '').split(';').filter(Boolean).map(x => {
          const i = x.indexOf(':');
          return i > 0 ? [x.slice(0, i).trim(), x.slice(i + 1).trim()] : ['Details', x.trim()];
        })
      ].filter(x => x[1]);

      setTimeout(() => syncStickyBuy(p, sku, label), 0);

      return `<div class="wrap">
        <p class="crumb"><a href="#home">Home</a> / <a href="#shop-${slug(p.Category)}">${esc(p.Category)}</a> / ${esc(p.Name)}</p>
        <div class="pdp">
          <div class="gallery">
            <div class="shot ${pics.length ? 'zoomable' : ''}" ${pics.length ? `data-zoom="${k.photo}"` : ''}>
              ${picture(p, code, k.photo, k.color)}
              ${tags(p)}
              ${pics.length ? `<button type="button" class="zoom-hint" data-zoom="${k.photo}">Zoom</button>` : ''}
            </div>
            ${pics.length > 1 ? `<div class="thumbs">${pics.map((u, i) => `<button type="button" data-photo="${i}" aria-pressed="${i === k.photo}" aria-label="Photo ${i + 1}"><img src="${u}" alt=""></button>`).join('')}</div>` : ''}
          </div>
          <div class="info">
            <div><h1>${esc(p.Name)}</h1></div>
            ${priceHtml(p)}
            <p>${esc(p.Description)}</p>
            ${colors.length ? `
              <fieldset>
                <legend>${colors.length > 1 ? 'Choose a color' : 'Color'}: <span class="mute">${esc(k.color)}</span></legend>
                <div class="opts">
                  ${colors.map(([c, h]) => hex(h)
                    ? `<button type="button" class="sw" data-color="${esc(c)}" aria-pressed="${c === k.color}" aria-label="${esc(c)}" title="${esc(c)}"><i style="background:${hex(h)}"></i></button>`
                    : `<button type="button" data-color="${esc(c)}" aria-pressed="${c === k.color}">${esc(c)}</button>`
                  ).join('')}
                </div>
              </fieldset>
            ` : ''}
            ${sizes.length ? `
              <fieldset>
                <legend>${allSizes.length > 1 ? 'Choose a size' : 'Size'}${k.size ? `: <span class="mute">${esc(k.size)}</span>` : ''}</legend>
                <div class="opts">
                  ${allSizes.map(z => `<button type="button" data-size="${esc(z)}" aria-pressed="${z === k.size}" ${open(z) ? '' : 'disabled'}>${esc(z)}</button>`).join('')}
                </div>
                ${!gone && allSizes.some(z => !open(z)) ? `<p class="mute hint">Crossed-out sizes are currently out of stock${colors.length > 1 ? ' in ' + esc(k.color) : ''}.</p>` : ''}
              </fieldset>
            ` : ''}
            ${sku && sku.Available > 0 && sku.Available <= 2 ? `<div class="low-stock">${sku.Available === 1 ? 'Only 1 left in stock' : 'Only 2 left in stock'}</div>` : ''}
            ${have > 0 ? `<p class="mute" style="font-size:14px">${have} already in your cart.</p>` : ''}
            <div class="buy">
              <div class="qty">
                <button type="button" data-q="-1" aria-label="One less" ${k.qty < 2 ? 'disabled' : ''}>&minus;</button>
                <output>${k.qty}</output>
                <button type="button" data-q="1" aria-label="One more" ${!sku || k.qty >= can ? 'disabled' : ''}>+</button>
              </div>
              <button type="button" class="btn" id="add" ${label === 'Add to cart' ? '' : 'disabled'}>${esc(label)}</button>
            </div>
            <div class="note"><dl class="facts">${facts.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></div>
            <div class="note">
              <strong>Local pickup only</strong>
              <p>${set['Pickup hours'] ? esc(set['Pickup hours']) + '. ' : ''}Pay by ${payText()}.</p>
              ${set['Return policy'] ? `<p class="mute">${esc(set['Return policy'])}</p>` : ''}
            </div>
          </div>
        </div>
      </div>
      ${more.length ? `<section class="band soft"><div class="wrap"><div class="sec-head"><h2>You might also like</h2></div><div class="grid four">${more.map(card).join('')}</div></div></section>` : ''}`;
    },

    cart() {
      const noticeHtml = state.cartNotice
        ? `<div class="alert-box" role="alert"><span>${esc(state.cartNotice)}</span><button type="button" id="dismiss-notice" aria-label="Dismiss">&times;</button></div>`
        : '';
      if (!state.cart.length) {
        return `<div class="wrap">${noticeHtml}<div class="empty"><h1>Your cart is empty</h1><p>Items you reserve will wait here until you check out.</p><a class="btn" href="#all">Shop everything</a></div></div>`;
      }
      return `<div class="wrap">
        <p class="crumb"><a href="#home">Home</a> / Cart</p>
        <h1 style="margin-bottom:16px">Your cart</h1>
        ${noticeHtml}
        <div class="cartgrid">
          <div>
            ${lines().map(l => `
              <div class="line">
                <a href="#${esc(l.p['Product ID'].toLowerCase())}" aria-label="${esc(l.p.Name)}">
                  <div class="shot">${picture(l.p, l.s['Color code'], 0, l.s.Color)}</div>
                </a>
                <div>
                  <a href="#${esc(l.p['Product ID'].toLowerCase())}">${esc(l.p.Name)}</a>
                  <p class="mute">${esc([l.s.Color, l.s.Size].filter(Boolean).join(', '))}</p>
                  <div class="under">
                    <div class="qty">
                      <button type="button" data-line="${esc(l.sku)}" data-by="-1" aria-label="One less">&minus;</button>
                      <output>${l.qty}</output>
                      <button type="button" data-line="${esc(l.sku)}" data-by="1" aria-label="One more" ${l.qty >= l.s.Available ? 'disabled' : ''}>+</button>
                    </div>
                    <button type="button" class="text-btn" data-line="${esc(l.sku)}" data-by="-999">Remove</button>
                  </div>
                </div>
                <span class="price">${moneyC(l.totalC)}</span>
              </div>
            `).join('')}
          </div>
          ${summary(true)}
        </div>
      </div>`;
    },

    checkout() {
      if (!state.cart.length) return views.cart();
      const f = state.form, today = storeToday();
      const input = (id, label, type, extra = '') => `<label class="field" for="${id}">${label}<input id="${id}" name="${id}" type="${type}" value="${esc(f[id])}" ${extra}></label>`;
      const pay = methods();
      if (pay.length && !pay.includes(f.pay)) f.pay = pay[0];
      const noticeHtml = state.cartNotice
        ? `<div class="alert-box" role="alert"><span>${esc(state.cartNotice)}</span><button type="button" id="dismiss-notice" aria-label="Dismiss">&times;</button></div>`
        : '';

      if (!pay.length) {
        return `<div class="wrap"><p class="crumb"><a href="#home">Home</a> / <a href="#cart">Cart</a> / Checkout</p>
          <div class="empty"><h1>Checkout is temporarily paused</h1><p>This store has not enabled a payment method yet. Please contact ${esc(set['Contact email'] || 'the store')} directly.</p><a class="btn ghost" href="#cart">Back to cart</a></div></div>`;
      }

      return `<div class="wrap">
        <p class="crumb"><a href="#home">Home</a> / <a href="#cart">Cart</a> / Checkout</p>
        <h1 style="margin-bottom:24px">Checkout</h1>
        ${noticeHtml}
        <div class="cartgrid">
          <form class="form" id="checkout-form">
            <section>
              <h2>Your details</h2>
              <div class="two">
                ${input('first', 'First name', 'text', 'required maxlength="60" autocomplete="given-name"')}
                ${input('last', 'Last name', 'text', 'required maxlength="60" autocomplete="family-name"')}
                ${input('email', 'Email', 'email', 'required maxlength="120" autocomplete="email"')}
                ${input('phone', 'Phone', 'tel', 'required maxlength="30" autocomplete="tel"')}
              </div>
            </section>
            <section>
              <h2>Local pickup</h2>
              <p>${esc(set['Pickup address'])}<br>${esc(set['Pickup hours'])}</p>
              <div class="two">
                ${input('date', 'Preferred day', 'date', `required min="${today}"`)}
                <label class="field" for="time">Preferred time
                  <select id="time" name="time">
                    ${['Any time', 'Morning', 'Midday', 'Afternoon'].map(t => `<option ${t === f.time ? 'selected' : ''}>${t}</option>`).join('')}
                  </select>
                </label>
              </div>
              <p class="mute">We will confirm your pickup window by email or phone.</p>
            </section>
            <section>
              <h2>Payment</h2>
              <div class="pay">
                ${pay.map(m => `
                  <label for="pay-${m}">
                    <input type="radio" id="pay-${m}" name="pay" value="${m}" ${m === f.pay ? 'checked' : ''}>
                    <strong>${m === 'Cash' ? 'Cash at pickup' : m === 'Card' ? 'Pay by card online' : 'Venmo'}</strong>
                    <small>${m === 'Cash'
                      ? 'Pay when you collect your order.'
                      : m === 'Card'
                        ? 'Secure checkout link provided on the next screen.'
                        : (set['Venmo name'] ? `One-tap link to ${esc(set['Venmo name'])} after ordering.` : 'We will tell you where to send it.')
                    }</small>
                  </label>
                `).join('')}
              </div>
              ${f.pay === 'Venmo' ? input('venmo', 'Your Venmo handle (optional)', 'text', 'maxlength="60" placeholder="@yourname"') : ''}
            </section>
            <section>
              <label class="trap" aria-hidden="true">Leave this empty<input name="trap" tabindex="-1" autocomplete="off"></label>
              <label class="field" for="note">Note for the store (optional)<textarea id="note" name="note" rows="3" maxlength="500">${esc(f.note)}</textarea></label>
              <label class="check" for="news"><input type="checkbox" id="news" name="news" ${f.news ? 'checked' : ''}>Email me about new arrivals</label>
            </section>
            <button type="submit" class="btn" id="place">Place order — ${moneyC(totals().totalC)}</button>
          </form>
          ${summary(false)}
        </div>
      </div>`;
    },

    done() {
      const o = state.done;
      if (!o) return views.cart();
      const venmoHandle = String(set['Venmo name'] || '').replace(/^@/, '').trim();
      const venmoUrl = venmoHandle
        ? `https://venmo.com/${encodeURIComponent(venmoHandle)}?txn=pay&amount=${encodeURIComponent(o.total.toFixed(2))}&note=${encodeURIComponent('Order ' + o.order['Order ID'] + ' - ' + set['Store name'])}`
        : '';
      const cardUrl = web(set['Card payment link']);

      const venmoQr = venmoUrl && window.QR ? window.QR.svg(venmoUrl, `Venmo QR code for ${money(o.total)}`) : '';
      const cardQr = cardUrl && window.QR ? window.QR.svg(cardUrl, `Card checkout QR code for ${money(o.total)}`) : '';

      return `<div class="wrap">
        <div class="done">
          <h1>Thanks, ${esc(o.customer['First name'])}. Your order is reserved.</h1>
          ${o.preview
            ? '<div class="done-banner sandbox"><strong>Sandbox simulation:</strong> Your order was processed in demo mode and deducted from session stock so you can test the full workflow. No real email or spreadsheet row was written.</div>'
            : o.emailed
              ? `<div class="done-banner">Confirmation sent to <strong>${esc(o.customer.Email)}</strong>.</div>`
              : '<div class="done-banner">Please save or print this receipt for your pickup.</div>'}

          <div class="sum">
            <div class="r"><span>Order number</span><strong>${esc(o.order['Order ID'])}</strong></div>
            ${o.view.map(l => `<div class="r"><span>${l.qty} &times; ${esc(l.name)}</span><span>${money(l.total)}</span></div>`).join('')}
            ${o.order.Discount ? `<div class="r"><span>Discount (${esc(o.order['Discount code'])})</span><span>&minus;${money(o.order.Discount)}</span></div>` : ''}
            ${o.order['Sales tax'] ? `<div class="r"><span>Sales tax</span><span>${money(o.order['Sales tax'])}</span></div>` : ''}
            <div class="r total"><span>Total to pay</span><span>${money(o.total)}</span></div>
          </div>

          <div class="pay-card">
            <h2>${o.order['Payment method'] === 'Venmo' ? 'Pay with Venmo' : o.order['Payment method'] === 'Card' ? 'Pay by Card' : 'Bring cash at pickup'}</h2>
            ${o.order['Payment method'] === 'Venmo' ? `
              <div class="${venmoQr ? 'pay-card-split' : ''}">
                <div style="display:grid;gap:12px">
                  <p>Send <strong>${money(o.total)}</strong>${set['Venmo name'] ? ` to <strong>${esc(set['Venmo name'])}</strong>` : ''} and include <strong>${esc(o.order['Order ID'])}</strong> in the note.</p>
                  <div class="copy-row">
                    ${venmoUrl ? `<a class="btn sm" href="${esc(venmoUrl)}" target="_blank" rel="noopener noreferrer">Open Venmo (${money(o.total)})</a>` : ''}
                    ${set['Venmo name'] ? `<button type="button" class="btn ghost sm" data-copy="${esc(set['Venmo name'])}">Copy handle</button>` : ''}
                    <button type="button" class="btn ghost sm" data-copy="${esc(o.order['Order ID'])}">Copy order #</button>
                    <button type="button" class="btn ghost sm" data-copy="${esc(o.total.toFixed(2))}">Copy amount</button>
                  </div>
                </div>
                ${venmoQr ? `<div class="qr-box">${venmoQr}<small>Scan on phone to pay with Venmo</small></div>` : ''}
              </div>
            ` : o.order['Payment method'] === 'Card' ? `
              <div class="${cardQr ? 'pay-card-split' : ''}">
                <div style="display:grid;gap:12px">
                  <p>Complete your card payment of <strong>${money(o.total)}</strong> using our secure payment link. Reference <strong>${esc(o.order['Order ID'])}</strong> if prompted.</p>
                  <div class="copy-row">
                    ${cardUrl ? `<a class="btn sm" href="${cardUrl}" target="_blank" rel="noopener noreferrer">Pay ${money(o.total)} by Card</a>` : ''}
                    <button type="button" class="btn ghost sm" data-copy="${esc(o.order['Order ID'])}">Copy order #</button>
                  </div>
                </div>
                ${cardQr ? `<div class="qr-box">${cardQr}<small>Scan to pay by card</small></div>` : ''}
              </div>
            ` : `
              <p>Bring <strong>${money(o.total)}</strong> in cash when you pick up your order. Reference order <strong>${esc(o.order['Order ID'])}</strong>.</p>
              <div class="copy-row">
                <button type="button" class="btn ghost sm" data-copy="${esc(o.order['Order ID'])}">Copy order #</button>
              </div>
            `}
          </div>

          <div>
            <h2>Pickup details</h2>
            <p style="margin-top:8px">
              <strong>${esc(o.order['Pickup date'])}</strong> (${esc(o.order['Pickup time'])})<br>
              ${esc(set['Pickup address'])}<br>
              ${esc(set['Pickup hours'])}<br>
              ${esc(set['Pickup instructions'])}
            </p>
          </div>

          <div class="done-actions">
            <button type="button" class="btn ghost sm" id="download-ics">Add pickup to calendar (.ics)</button>
            <button type="button" class="btn ghost sm" id="print-receipt">Print receipt</button>
            <a class="btn sm" href="#home">Back to the shop</a>
          </div>
        </div>
      </div>`;
    },

    about: () => `<div class="wrap band">
      <div class="about">
        <div>
          <h1>About ${esc(set['Store name'])}</h1>
          <p>${esc(set['About text'])}</p>
          ${set['Contact email'] ? `<p>Questions? Email <a href="mailto:${esc(set['Contact email'])}">${esc(set['Contact email'])}</a>${set['Contact phone'] ? ` or call ${esc(set['Contact phone'])}` : ''}.</p>` : ''}
        </div>
        <div>
          <h2>Pickup &amp; returns</h2>
          <dl>
            ${[
              ['Where', set['Pickup address']],
              ['When', set['Pickup hours']],
              ['How', set['Pickup instructions']],
              ['Payment', payText()],
              ['Returns', set['Return policy']]
            ].filter(r => r[1]).map(([t, d]) => `<dt>${t}</dt><dd>${esc(d)}</dd>`).join('')}
          </dl>
        </div>
      </div>
    </div>`
  };

  function summary(inCart) {
    const t = totals();
    let codeMsg = '';
    if (inCart && state.code) {
      if (state.deal && t.shortC > 0) {
        codeMsg = `<p class="code-msg warn" role="status">Add ${moneyC(t.shortC)} more to use <strong>${esc(state.deal.Code)}</strong> (minimum ${moneyC(t.minC)}).</p>`;
      } else if (!state.deal) {
        codeMsg = '<p class="code-msg" role="alert">That discount code is not valid.</p>';
      }
    }
    return `<aside class="sum" aria-label="Order summary">
      <h2>Summary</h2>
      ${inCart ? '' : lines().map(l => `<div class="r"><span>${l.qty} &times; ${esc(l.p.Name)}${l.s.Size ? ', ' + esc(l.s.Size) : ''}</span><span>${moneyC(l.totalC)}</span></div>`).join('')}
      <div class="r"><span>Items</span><span>${moneyC(t.itemsC)}</span></div>
      ${t.discountC ? `<div class="r"><span>Discount (${esc(t.code)})</span><span>&minus;${moneyC(t.discountC)}</span></div>` : ''}
      ${t.taxC ? `<div class="r"><span>Sales tax (${(Number(set['Sales tax rate']) * 100).toFixed(1).replace(/\.0$/, '')}%)</span><span>${moneyC(t.taxC)}</span></div>` : ''}
      <div class="r"><span>Local pickup</span><span>Free</span></div>
      ${inCart ? (t.code
        ? `<div class="applied-code"><span>Code <strong>${esc(t.code)}</strong> applied</span><button type="button" class="text-btn" id="remove-code" style="min-height:28px">Remove</button></div>`
        : `<form class="code" id="code-form"><input id="code" aria-label="Discount code" placeholder="Discount code" value="${esc(state.code)}"><button type="submit" class="btn ghost sm">Apply</button></form>${codeMsg}`)
        : ''}
      <div class="r total"><span>Total</span><span>${moneyC(t.totalC)}</span></div>
      ${inCart ? '<a class="btn" href="#checkout">Proceed to checkout</a>' : ''}
      <p class="mute" style="font-size:13.5px">Pay by ${payText()}.</p>
    </aside>`;
  }

  function buildOrder() {
    const f = state.form, t = totals();
    return {
      total: t.total,
      trap: f.trap || '',
      view: lines().map(l => ({name: l.p.Name + (l.s.Color || l.s.Size ? ` (${[l.s.Color, l.s.Size].filter(Boolean).join(', ')})` : ''), qty: l.qty, total: fromCents(l.totalC)})),
      customer: {
        'First name': f.first, 'Last name': f.last, 'Email': f.email, 'Phone': f.phone,
        'Venmo name': f.venmo || '', 'OK to email?': f.news ? 'Yes' : 'No'
      },
      order: {
        'Order status': 'New', 'Payment method': f.pay, 'Payment status': 'Unpaid',
        'Discount code': t.code, 'Discount': t.discount, 'Sales tax': t.tax,
        'Pickup date': f.date, 'Pickup time': f.time || 'Any time', 'Customer note': f.note || ''
      },
      items: lines().map(l => ({'SKU': l.sku, 'Qty': l.qty, 'Price each': priceOf(l.p)}))
    };
  }

  // URL hash parsing & serialization so search and filters survive refresh & browser Back
  let last, here = '';
  function parseHash(raw) {
    const str = String(raw || '').replace(/^#/, '');
    const [path, qs] = str.split('?');
    const routeName = (path || '').toLowerCase();
    const filter = {};
    if (qs) {
      const p = new URLSearchParams(qs);
      for (const k of ['q', 'size', 'color', 'cond', 'max', 'sort']) {
        if (p.get(k)) filter[k] = p.get(k);
      }
      if (p.get('stock') === '1') filter.stock = true;
    }
    return {routeName, filter};
  }

  function buildHash(routeName, filter) {
    const p = new URLSearchParams();
    for (const k of ['q', 'size', 'color', 'cond', 'max', 'sort']) {
      if (filter[k]) p.set(k, filter[k]);
    }
    if (filter.stock) p.set('stock', '1');
    const qs = p.toString();
    return qs ? `${routeName}?${qs}` : routeName;
  }

  function syncFilterUrl() {
    const target = '#' + buildHash(here || 'home', state.filter);
    try { history.replaceState(null, '', target); } catch {}
  }

  function go(rawHash) {
    const parsed = parseHash(rawHash);
    here = parsed.routeName;
    state.filter = parsed.filter;
    $('toast').classList.remove('on');
    closeDrawer();
    route();
    App.onNavigate(buildHash(here, state.filter));
  }

  function route(keep) {
    const h = here;
    const c = h.startsWith('shop-') && store.categories.find(c => 'shop-' + slug(c.Category) === h);
    const p = byId(h);
    const q = (state.filter.q || '').toLowerCase();

    if (p) trackRecent(p['Product ID']);
    else syncStickyBuy(null);

    $('main-content').innerHTML = c
      ? views.list(c.Category, live().filter(x => x.Category === c.Category), c.Description)
      : p ? views.product(p)
      : h === 'all' ? views.list('All products', live())
      : h === 'sale' ? views.list('Sale', live().filter(hasSale))
      : h === 'search' ? views.list(
          q ? `Results for "${state.filter.q}"` : 'Search',
          live().filter(x => q && q.split(/\s+/).every(w =>
            [x.Name, x.Category, x.Brand, x.Description, x.Condition, ...stockOf(x).map(s => s.Color)].join(' ').toLowerCase().includes(w)
          ))
        )
      : ['cart', 'checkout', 'done', 'about'].includes(h) ? views[h]() : views.home();

    chrome(h);
    if (state.drawerOpen) renderDrawer();
    document.title = set['Store name'] + (p ? ' — ' + p.Name : c ? ' — ' + c.Category : '');
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.content = p ? p.Description : (set.Tagline || set['Store name']);

    const bestRow = $('best-row');
    if (bestRow) {
      bestRow.addEventListener('scroll', syncCarouselArrows, {passive: true});
      setTimeout(syncCarouselArrows, 30);
    }

    if (keep !== true) {
      scrollTo(0, 0);
      if (last !== undefined) $('main-content').focus({preventScroll: true});
    }
    last = h;
  }

  function refresh() {
    const a = document.activeElement;
    const find = a?.id ? '#' + CSS.escape(a.id)
      : a && Object.keys(a.dataset || {}).length
        ? Object.entries(a.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('')
        : '';
    route(true);
    if (find) document.querySelector(find)?.focus({preventScroll: true});
  }

  let timer;
  function toast(html) {
    $('toast').innerHTML = html;
    $('toast').classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(() => $('toast').classList.remove('on'), 5000);
  }

  // Main interaction delegates
  $('main-content').addEventListener('click', async e => {
    const zoomEl = e.target.closest('[data-zoom]');
    if (zoomEl && !e.target.closest('.tag')) {
      const p = byId(here);
      if (p) {
        const pics = photos(p, state.pick.color);
        if (pics.length) { openLightbox(pics, Number(zoomEl.dataset.zoom) || 0, p.Name); return; }
      }
    }

    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset, k = state.pick;

    if (d.quick) {
      e.preventDefault();
      addSkuToCart(d.quick, 1, true);
    } else if (d.slide) {
      const r = $('best-row');
      r?.scrollBy({left: Number(d.slide) * r.clientWidth * .8, behavior: 'smooth'});
    } else if (d.color !== undefined) {
      k.color = d.color;
      const rows = store.stock.filter(s => s['Product ID'] === k.id && (s.Color || '') === k.color);
      const ok = rows.filter(s => s.Available > 0);
      if (!ok.some(s => s.Size === k.size)) {
        k.size = ok.length === 1 ? (ok[0].Size || '') : (rows.length === 1 && ok[0] ? ok[0].Size : '');
      }
      k.qty = 1;
      k.photo = 0;
      refresh();
    } else if (d.size !== undefined) {
      k.size = d.size;
      k.qty = 1;
      refresh();
    } else if (d.photo !== undefined) {
      k.photo = +d.photo;
      refresh();
    } else if (d.q) {
      k.qty += +d.q;
      refresh();
    } else if (d.line) {
      const l = state.cart.find(x => x.sku === d.line);
      if (l) {
        l.qty += +d.by;
        state.cart = state.cart.filter(x => x.qty > 0);
        save();
        refresh();
      }
    } else if (d.dropFilter) {
      delete state.filter[d.dropFilter];
      syncFilterUrl();
      refresh();
    } else if (b.id === 'clear') {
      state.filter = state.filter.q ? {q: state.filter.q} : {};
      syncFilterUrl();
      refresh();
    } else if (b.id === 'dismiss-notice') {
      state.cartNotice = '';
      refresh();
    } else if (b.id === 'remove-code') {
      state.code = '';
      state.deal = null;
      refresh();
    } else if (b.id === 'add') {
      const s = store.stock.find(s => s['Product ID'] === k.id && (s.Color || '') === k.color && (s.Size || '') === (k.size || ''));
      if (s) {
        addSkuToCart(s.SKU, k.qty, false);
        k.qty = 1;
      }
    } else if (d.copy) {
      try {
        await navigator.clipboard.writeText(d.copy);
        toast(`<span>Copied "${esc(d.copy)}"</span>`);
      } catch {
        toast(`<span>${esc(d.copy)}</span>`);
      }
    } else if (b.id === 'download-ics' && state.done) {
      downloadPickupIcs(state.done);
    } else if (b.id === 'print-receipt') {
      window.print();
    }
  });

  $('sticky-buy').addEventListener('click', e => {
    if (e.target.id === 'sticky-add') $('add')?.click();
  });

  $('cart-drawer').addEventListener('click', e => {
    if (e.target.id === 'close-drawer') { closeDrawer(); return; }
    if (e.target.closest('[data-close-drawer]')) { closeDrawer(); return; }
    const b = e.target.closest('[data-dline]');
    if (!b) return;
    const l = state.cart.find(x => x.sku === b.dataset.dline);
    if (!l) return;
    l.qty += +b.dataset.by;
    state.cart = state.cart.filter(x => x.qty > 0);
    save();
    refresh();
  });
  $('drawer-backdrop').addEventListener('click', closeDrawer);

  $('lightbox').addEventListener('click', e => {
    if (e.target.id === 'lightbox' || e.target.id === 'lb-close') { closeLightbox(); return; }
    const nav = e.target.closest('[data-lb]');
    if (nav && state.lightbox) {
      const len = state.lightbox.pics.length;
      state.lightbox.idx = (state.lightbox.idx + Number(nav.dataset.lb) + len) % len;
      renderLightbox();
    }
  });

  $('toast').addEventListener('click', e => {
    if (e.target.closest('[data-open-drawer]')) {
      $('toast').classList.remove('on');
      openDrawer();
    }
  });

  $('main-content').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.f) {
      const val = t.type === 'checkbox' ? t.checked : t.value;
      if (val) state.filter[t.dataset.f] = val;
      else delete state.filter[t.dataset.f];
      syncFilterUrl();
      refresh();
    } else if (t.name === 'pay') {
      state.form.pay = t.value;
      refresh();
    }
  });

  $('main-content').addEventListener('input', e => {
    const t = e.target;
    if (t.form?.id === 'checkout-form' && t.name !== 'pay') {
      state.form[t.name] = t.type === 'checkbox' ? t.checked : t.value;
    }
  });

  $('main-content').addEventListener('submit', async e => {
    e.preventDefault();
    if (e.target.id === 'code-form') {
      state.code = $('code').value.trim();
      state.deal = null;
      try {
        if (state.code) state.deal = await App.checkCode(state.code);
        refresh();
      } catch {
        toast('<span>We could not check that code. Please try again.</span>');
      }
    }
    if (e.target.id === 'checkout-form') {
      const b = $('place');
      b.disabled = true;
      b.textContent = 'Placing your order...';
      try {
        const o = buildOrder();
        const r = await App.sendOrder(o);
        if (r.problem) {
          if (r.store) update(r.store, true);
          const btnNow = $('place');
          if (btnNow) { btnNow.disabled = false; btnNow.textContent = `Place order — ${moneyC(totals().totalC)}`; }
          toast(`<span>${esc(r.problem)}</span>`);
          return;
        }
        o.order['Order ID'] = r.id;
        o.preview = r.preview;
        o.emailed = r.emailed;
        if (r.store) { store = r.store; set = r.store.settings; }
        state.done = o;
        state.cart = [];
        state.code = '';
        state.deal = null;
        state.form = {};
        state.cartNotice = '';
        save();
        go('done');
      } catch {
        const btnNow = $('place');
        if (btnNow) { btnNow.disabled = false; btnNow.textContent = `Place order — ${moneyC(totals().totalC)}`; }
        toast('<span>We could not confirm your order. Please press Place order again.</span>');
      }
    }
  });

  $('skip').onclick = e => { e.preventDefault(); $('main-content').focus(); };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeLightbox(); closeDrawer(); }
    if (state.lightbox && /^Arrow(Left|Right)$/.test(e.key)) {
      const len = state.lightbox.pics.length;
      state.lightbox.idx = (state.lightbox.idx + (e.key === 'ArrowLeft' ? -1 : 1) + len) % len;
      renderLightbox();
    }
    if (e.target.id === 'best-row' && /^Arrow(Left|Right)$/.test(e.key)) {
      e.preventDefault();
      e.target.scrollBy({left: e.key === 'ArrowLeft' ? -260 : 260, behavior: 'smooth'});
    }
  });

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.id !== 'skip' && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      go(a.getAttribute('href'));
    }
  });

  addEventListener('hashchange', () => {
    const parsed = parseHash(location.hash);
    if (parsed.routeName !== here || JSON.stringify(parsed.filter) !== JSON.stringify(state.filter)) {
      here = parsed.routeName;
      state.filter = parsed.filter;
      $('toast').classList.remove('on');
      closeDrawer();
      route();
    }
  });

  addEventListener('resize', () => {
    syncCarouselArrows();
    if (window.innerWidth > 860) { $('sticky-buy').hidden = true; document.body.classList.remove('has-sticky'); }
  });

  document.addEventListener('error', e => {
    if (e.target.tagName === 'IMG' && !e.target.dataset.retried) {
      e.target.dataset.retried = '1';
      App.onPhotoError(e.target);
    }
  }, true);

  function update(data, notifyChanges = false) {
    store = data;
    set = data.settings;
    save();
    restore(notifyChanges);
    save();
    paint();
    refresh();
  }

  return {
    THEMES, state, go, update, openDrawer, closeDrawer,
    load(data, id, page) {
      store = data;
      set = data.settings;
      key = id;
      chromeSig = '';
      state.pick = {};
      state.code = '';
      state.deal = null;
      state.done = null;
      state.cartNotice = '';
      const parsed = parseHash(page ?? location.hash);
      here = parsed.routeName;
      state.filter = parsed.filter;
      restore(false);
      loadRecent();
      paint();
      route();
    },
    setTheme(name) {
      if (!THEMES[name]) return;
      set.Theme = name;
      chromeSig = '';
      paint();
      refresh();
    },
    onNavigate(page) { location.hash = page; },
    onPhotoError(img) {
      img.replaceWith(Object.assign(document.createElement('div'), {className: 'none', textContent: 'Photo coming soon'}));
    },
    checkCode: async () => null,
    sendOrder: async () => { throw new Error('not connected'); }
  };
})();
