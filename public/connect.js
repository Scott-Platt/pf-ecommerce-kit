// Connects the storefront to a live Google Sheet (via config.js) or launches the interactive Sandbox Mode.
{
  const link = String(STORE_CONNECTION || '').trim();
  const box = document.getElementById('main-content');
  const notice = document.getElementById('notice');
  const sbBar = document.getElementById('sandbox-bar');

  const tell = text => {
    notice.innerHTML = '';
    if (text) {
      const p = document.createElement('p');
      p.textContent = text;
      notice.append(p);
    }
  };

  async function ask(body) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 45000);
    try {
      const reply = await fetch(link + (body ? '' : '?want=store'), {
        method: body ? 'POST' : 'GET',
        body: body && JSON.stringify(body),
        headers: body ? {'Content-Type': 'text/plain;charset=utf-8'} : {},
        credentials: 'omit',
        redirect: 'follow',
        signal: stop.signal
      });
      const data = await reply.json();
      if (data.error) throw new Error(data.error);
      return data.result;
    } finally {
      clearTimeout(timer);
    }
  }

  // Interactive multi-theme Sandbox with real session stock deduction & promo simulation
  async function sandbox() {
    for (const file of ['sample-art.js', 'sample-stores.js']) {
      await new Promise((ok, bad) =>
        document.body.append(Object.assign(document.createElement('script'), {src: file, onload: ok, onerror: bad}))
      );
    }
    window.artFor = (p, color) => artSvg(p._art, color);
    window.sceneFor = (name, s) => SCENES[name](s);

    const presets = ['boutique', 'coastal', 'thrift', 'minimal'];
    const params = new URLSearchParams(location.search);
    let currentPreset = presets.includes(params.get('preset')) ? params.get('preset') : 'boutique';
    let orderSeq = 1001;
    let activeStore = null;

    const cloneStore = name => structuredClone(SAMPLE_STORES[name] || SAMPLE_STORES.boutique);

    function renderSandboxBar() {
      const promos = (activeStore.discounts || []).map(d => d.Code).join(' / ');
      sbBar.hidden = false;
      sbBar.innerHTML = `<div class="wrap sb-inner">
        <div class="sb-left">
          <span class="sb-badge">Interactive Sandbox</span>
          <span class="sb-hint">Test promo codes: <code>${promos}</code> · Orders deduct live session stock</span>
        </div>
        <div class="sb-controls">
          <label class="sb-field">Store
            <select id="sb-preset" aria-label="Switch demo store">
              ${presets.map(k => `<option value="${k}" ${k === currentPreset ? 'selected' : ''}>${SAMPLE_STORES[k].label}</option>`).join('')}
            </select>
          </label>
          <label class="sb-field">Theme
            <select id="sb-theme" aria-label="Switch storefront theme">
              ${Object.keys(App.THEMES).map(t => `<option value="${t}" ${t === activeStore.settings.Theme ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </label>
          <button type="button" class="sb-btn" id="sb-reset">Reset demo</button>
        </div>
      </div>`;

      document.getElementById('sb-preset').onchange = e => loadPreset(e.target.value);
      document.getElementById('sb-theme').onchange = e => {
        activeStore.settings.Theme = e.target.value;
        App.setTheme(e.target.value);
      };
      document.getElementById('sb-reset').onclick = () => {
        try { localStorage.removeItem('cart:sandbox-' + currentPreset); } catch {}
        orderSeq = 1001;
        loadPreset(currentPreset, true);
      };
    }

    function loadPreset(presetKey, forceHome = false) {
      currentPreset = presetKey;
      activeStore = cloneStore(presetKey);
      const urlTheme = params.get('theme');
      if (urlTheme && App.THEMES[urlTheme] && !forceHome) {
        activeStore.settings.Theme = urlTheme;
      }

      App.checkCode = async c =>
        activeStore.discounts.find(d => d.Code.toLowerCase() === String(c || '').trim().toLowerCase()) || null;

      App.sendOrder = async o => {
        // Simulate real server stock checks and live stock deduction in sandbox session
        for (const item of o.items) {
          const row = activeStore.stock.find(s => s.SKU === item.SKU);
          if (!row || row.Available < item.Qty) {
            return {problem: 'One or more items just ran out of stock in this sandbox session.', store: activeStore};
          }
        }
        for (const item of o.items) {
          const row = activeStore.stock.find(s => s.SKU === item.SKU);
          row.Available = Math.max(0, row.Available - item.Qty);
        }
        const id = 'O-' + (orderSeq++);
        return {id, preview: true, emailed: false, store: activeStore};
      };

      renderSandboxBar();
      App.load(activeStore, 'sandbox-' + presetKey, forceHome ? 'home' : undefined);
    }

    loadPreset(currentPreset);
  }

  async function live() {
    const id = link.split('/').slice(-2)[0].slice(-12);
    const memory = 'store:' + id;
    let shown = false;

    App.checkCode = code => ask({want: 'code', code});

    let key = '', sent = '';
    App.sendOrder = async o => {
      const order = {customer: o.customer, order: o.order, items: o.items, total: o.total, trap: o.trap};
      const now = JSON.stringify(order);
      if (now !== sent) {
        sent = now;
        key = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
      }
      const r = await ask({want: 'order', key, ...order});
      sent = '';
      return r;
    };

    const gone = App.onPhotoError;
    App.onPhotoError = async img => {
      const photo = /^https:\/\/drive\.google\.com\/thumbnail\?id=([\w-]+)/.exec(img.src)?.[1];
      try {
        const data = photo && await ask({want: 'photo', id: photo});
        if (!/^data:image\//.test(data || '')) throw 0;
        img.src = data;
      } catch {
        gone(img);
      }
    };

    try {
      const old = JSON.parse(localStorage.getItem(memory));
      if (old?.products) { App.load(old, id); shown = true; }
    } catch {}

    try {
      const store = await ask();
      if (!store?.products) throw new Error('no store');
      shown ? App.update(store, true) : App.load(store, id);
      try { localStorage.setItem(memory, JSON.stringify(store)); } catch {}
      tell('');
    } catch (e) {
      console.error('Store connection:', e);
      if (shown) {
        return tell('We could not check the latest stock. Prices and availability will be confirmed when you order.');
      }
      box.innerHTML = '<div class="wrap empty"><h1>We could not open the shop</h1><p>Please check your internet connection and try again.</p><button type="button" class="btn" id="again">Try again</button></div>';
      document.getElementById('again').onclick = () => location.reload();
    }
  }

  if (!link) sandbox();
  else if (!/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(link)) {
    box.innerHTML = '<div class="wrap empty"><h1>This store is not connected yet</h1><p>The link in <code>config.js</code> should start with <code>https://script.google.com</code> and end with <code>/exec</code>.</p></div>';
  } else {
    live();
  }
}
