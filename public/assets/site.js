/* seershop site script: navigation, live shop, product details, cart and checkout. */
/* Music keeps playing between pages: once a song plays, the next page opens inside a full-screen frame
   while the player stays in the page underneath. Pages in that frame send login, Vault and outside links
   to the whole tab. seerNav is how every script changes page. */
window.seerInShell = (function () { try { return window.top !== window && !!window.top.seerShell; } catch (e) { return false; } })();
window.seerNav = function (url, replace) {
  var u = new URL(url, location.href), mine = u.origin === location.origin && !/^\/(api\/auth|vault)/.test(u.pathname);
  if (window.seerInShell && !mine) { window.top.location.href = u.href; return; }
  if (!window.seerInShell && mine && !replace && window.seerMusicNav && window.seerMusicNav(u.href)) return;
  if (replace) location.replace(u.href); else location.href = u.href;
};
if (window.seerInShell) {
  document.documentElement.classList.add('in-shell');
  // Links that can't open inside the frame (login, the Vault, other sites) take over the whole tab.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank' || e.defaultPrevented) return;
    var u = new URL(a.getAttribute('href'), location.href);
    if (u.origin !== location.origin || /^\/(api\/auth|vault)/.test(u.pathname)) a.target = '_top';
  }, true);
  var tell = function () { try { window.top.seerShellSync && window.top.seerShellSync(); } catch (e) {} };
  addEventListener('hashchange', tell); addEventListener('popstate', tell);
  var rs = history.replaceState, ps = history.pushState;
  history.replaceState = function () { rs.apply(history, arguments); tell(); };
  history.pushState = function () { ps.apply(history, arguments); tell(); };
}
/* Redraws only what changed, so refreshed data never makes the whole page blink. */
window.setHTML = function (el, html) {
  if (!el) return;
  if (el.__html === html) return;
  var t = document.createElement('template'); t.innerHTML = html;
  var next = Array.prototype.slice.call(t.content.childNodes), cur = Array.prototype.slice.call(el.childNodes);
  if (!el.__html || cur.length !== next.length) { el.innerHTML = html; el.__html = html; return; }
  for (var i = 0; i < next.length; i++) {
    var a = cur[i], b = next[i];
    if (a.nodeType !== b.nodeType || (a.nodeType === 1 ? a.outerHTML !== b.outerHTML : a.textContent !== b.textContent)) el.replaceChild(b, a);
  }
  el.__html = html;
};
(function () {
  'use strict';
  // The Discord invite. The Vault can change it (Discord tab → Website settings); every invite link on the page follows.
  var DISCORD = 'https://discord.gg/zyQ7qDM5mC';
  var PER_PAGE = 9;
  function applyInvite(url) {
    if (!/^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+$/.test(url || '')) return;
    DISCORD = url;
    document.querySelectorAll('a[href*="discord.gg/"],a[href*="discord.com/invite/"]').forEach(function (a) { if (!a.hasAttribute('data-own')) a.href = url; });
  }
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var check = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6 9 17l-5-5"/></svg>';
  var page = document.body.dataset.page;
  var LAND = window.LAND || { products: {}, cats: {} };

  // Old single-page links (/#faq, /#p=arcane …) keep working.
  if (page === 'home' && location.hash) {
    var h = location.hash, to = null;
    if (/^#p=/.test(h)) to = (h.indexOf('#p=opti_') === 0 ? '/optimization' : '/shop') + h;
    else to = ({ '#tiers': '/optimization#tiers', '#tune': '/optimization#tune', '#how': '/optimization#how', '#results': '/optimization#results', '#products': '/shop', '#faq': '/faq' })[h] || null;
    if (to) { location.replace(to); return; }
  }

  var yr = $('yr'); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- navigation ---------- */
  var burger = $('burger'), navLinks = $('navLinks');
  function closeNav() { if (!navLinks) return; navLinks.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Open menu'); }
  if (burger) {
    burger.addEventListener('click', function () { var o = navLinks.classList.toggle('open'); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); });
    navLinks.addEventListener('click', function (e) { if (e.target.closest('a')) closeNav(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('header')) closeNav(); });
    addEventListener('resize', function () { if (innerWidth > 860) closeNav(); });
  }
  var toTop = $('totop');
  if (toTop) {
    addEventListener('scroll', function () { toTop.hidden = scrollY < 700; }, { passive: true });
    toTop.addEventListener('click', function () { scrollTo({ top: 0, behavior: 'smooth' }); });
  }
  // In-page section links highlight as you scroll.
  var subnav = $('subnav');
  if (subnav && 'IntersectionObserver' in window) {
    var links = {};
    subnav.querySelectorAll('[data-spy]').forEach(function (a) { links[a.dataset.spy] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) Object.keys(links).forEach(function (k) { links[k].classList.toggle('active', k === en.target.id); }); });
    }, { rootMargin: '-35% 0px -60% 0px' });
    Object.keys(links).forEach(function (id) { var el = $(id); if (el) io.observe(el); });
  }

  /* ---------- helpers ---------- */
  function peso(n) { return '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }); }
  // Discord-style formatting from the Vault (**bold**, *italic*, __underline__, ~~strike~~, `code`, ### heading, - list, -# small, [link](https://…)).
  function mdInline(t) {
    return esc(t)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<u>$1</u>').replace(/~~(.+?)~~/g, '<s>$1</s>')
      .replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a class="accent" href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/&lt;#\d{17,20}&gt;/g, '#channel').replace(/&lt;@[!&]?\d{17,20}&gt;/g, '@staff');
  }
  function md(src) {
    var out = '', list = false;
    String(src || '').split('\n').forEach(function (line) {
      var li = line.match(/^\s*[-*•] (.*)/);
      if (li && !/^-# /.test(line)) { if (!list) { out += '<ul>'; list = true; } out += '<li>' + mdInline(li[1]) + '</li>'; return; }
      if (list) { out += '</ul>'; list = false; }
      if (/^#{1,3} /.test(line)) out += '<b class="mdh">' + mdInline(line.replace(/^#{1,3} /, '')) + '</b>';
      else if (/^-# /.test(line)) out += '<small class="mds">' + mdInline(line.slice(3)) + '</small>';
      else if (line.trim()) out += '<p>' + mdInline(line) + '</p>';
    });
    return out + (list ? '</ul>' : '');
  }
  function mdLines(t) { return String(t).split('\n').map(mdInline).join('<br>'); }
  var faqDefault = null;
  function applyContent(api) {
    var c = (api && api.content) || {};
    document.querySelectorAll('[data-edit]').forEach(function (el) {
      if (el.dataset.def === undefined) el.dataset.def = el.innerHTML;
      var v = c[el.dataset.edit];
      var html = v != null && v !== '' ? mdLines(v) : el.dataset.def;
      if (el.innerHTML !== html && document.activeElement !== el) el.innerHTML = html;
    });
    document.querySelectorAll('[data-edit-video]').forEach(function (f) {
      var v = c[f.dataset.editVideo], id = v && String(v).match(/(\d{15,22})/);
      if (id) { var src = 'https://www.tiktok.com/player/v1/' + id[1]; if (f.src !== src) f.src = src; }
    });
    var list = document.querySelector('[data-edit-faq]');
    if (list) {
      if (faqDefault === null) faqDefault = list.innerHTML;
      list.innerHTML = Array.isArray(c.faq) && c.faq.length ? c.faq.map(function (f, i) {
        return '<details class="q" data-ix="' + i + '" data-cat="' + esc(f.cat) + '"><summary><span class="qtxt">' + (f.cat ? '<span class="qcat">' + esc(f.cat) + '</span>' : '') + esc(f.q) + '</span><svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg></summary><div class="ans md">' + md(f.a) + '</div></details>';
      }).join('') : faqDefault;
    }
    var css = $('seerCss');
    if (!css) { css = document.createElement('style'); css.id = 'seerCss'; document.head.appendChild(css); }
    css.textContent = (api && api.css) || '';
    var bar = $('seerBar'), text = (api && api.announce) || '';
    if (text && !bar) { bar = document.createElement('div'); bar.id = 'seerBar'; bar.className = 'announce'; var hd = document.querySelector('header'); hd ? hd.after(bar) : document.body.insertBefore(bar, document.body.firstChild); }
    if (bar) { bar.hidden = !text; bar.innerHTML = mdInline(text); }

    applyLayout(c);
  }
  // Blocks that can be dragged into a new order in the Vault's page editor.
  var LAYOUT = [['main', 'main'], ['cta', '.hero-cta'], ['callouts', '.callouts'], ['steps', '.steps'], ['tiers', '.tiers'], ['minis', '.minis'], ['tune', '.tune'], ['warranty', '.warranty'], ['vids', '.vids']];
  var PAGE_KEY = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
  function layoutBoxes() {
    var out = [];
    LAYOUT.forEach(function (l) {
      [].slice.call(document.querySelectorAll(l[1])).forEach(function (box, i) {
        if (box.dataset.lay === undefined) { box.dataset.lay = 'order.' + PAGE_KEY + '.' + l[0] + (i ? i : ''); [].slice.call(box.children).forEach(function (ch, j) { ch.dataset.ix = j; }); }
        out.push(box);
      });
    });
    return out;
  }
  function applyLayout(c) {
    layoutBoxes().forEach(function (box) {
      var v = c[box.dataset.lay]; if (!v) return;
      var want = String(v).split(',');
      var kids = [].slice.call(box.children).filter(function (k) { return k.dataset.ix !== undefined; });
      var sorted = want.map(function (ix) { return kids.filter(function (k) { return k.dataset.ix === ix; })[0]; }).filter(Boolean)
        .concat(kids.filter(function (k) { return want.indexOf(k.dataset.ix) < 0; }));
      sorted.forEach(function (k) { box.appendChild(k); });
    });
  }
  // The Vault's page editor shows the site in a frame with ?edit=1: texts can be clicked and typed into.
  var EDITING = /[?&]edit=1\b/.test(location.search) && window.parent !== window;
  if (EDITING) document.documentElement.classList.add('editing');
  window.SEER = { md: md, mdInline: mdInline, mdLines: mdLines, apply: function (api) { applyContent(api); if (EDITING) initSort(); } };
  function plain(src) { return String(src || '').replace(/[*_~`#]|^-# |\[([^\]]+)\]\([^)]+\)/gm, function (m, t) { return t || ''; }).replace(/\s+/g, ' ').trim(); }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function getJSON(url) { return fetch(url, { headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }

  function pager(el, cur, pages, go) {
    if (!el) return;
    if (pages <= 1) { el.innerHTML = ''; return; }
    var nums = [], i;
    for (i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - cur) <= 1) nums.push(i);
    var html = '<button data-go="' + (cur - 1) + '"' + (cur <= 1 ? ' disabled' : '') + ' aria-label="Previous page">Prev</button>', last = 0;
    nums.forEach(function (n) {
      if (n - last > 1) html += '<span class="gap">&hellip;</span>';
      html += '<button data-go="' + n + '"' + (n === cur ? ' aria-current="page"' : '') + ' aria-label="Page ' + n + '">' + n + '</button>';
      last = n;
    });
    html += '<button data-go="' + (cur + 1) + '"' + (cur >= pages ? ' disabled' : '') + ' aria-label="Next page">Next</button>';
    el.innerHTML = html;
    el.onclick = function (e) { var b = e.target.closest('[data-go]'); if (b && !b.disabled) go(Number(b.dataset.go)); };
  }

  /* ---------- catalog: static details + live Vault data ---------- */
  // The last copy shows straight away (no jumping); the fresh copy replaces it if anything changed.
  var shopData = null, shopFresh = null, SHOP_KEY = 'seershop_shop_v1', RERENDER = [];
  window.seerShop = function () { return loadShop(); };
  // Fresh data from the server (never the copy saved in the browser): used for the theme so pages never switch back and forth.
  window.seerShopFresh = function () { loadShop(); return shopFresh; };
  function loadShop() {
    if (shopData) return shopData;
    shopFresh = getJSON('/api/shop').then(function (d) { if (d) { var v = JSON.stringify({ at: Date.now(), d: d }); try { sessionStorage.setItem(SHOP_KEY, v); localStorage.setItem(SHOP_KEY, v); } catch (e) {} } return d; });
    var cached = null;
    try { var c = JSON.parse(sessionStorage.getItem(SHOP_KEY) || localStorage.getItem(SHOP_KEY) || 'null'); if (c && Date.now() - c.at < 600000) cached = c.d; } catch (e) {}
    if (cached) shopFresh.then(function (d) { if (d && JSON.stringify(d) !== JSON.stringify(cached)) { shopData = Promise.resolve(d); RERENDER.forEach(function (fn) { fn(d); }); } });
    return (shopData = cached ? Promise.resolve(cached) : shopFresh);
  }

  // Live: every 6 seconds (and when the tab comes back) the shop checks for new stock, prices and products,
  // and redraws in place if anything changed. The cart and what you're typing are left alone.
  var liveBusy = false;
  function liveShop() {
    if (liveBusy || document.hidden || !shopData) return;
    liveBusy = true;
    getJSON('/api/shop').then(function (d) {
      liveBusy = false; if (!d) return;
      return shopData.then(function (cur) {
        if (JSON.stringify(d) === JSON.stringify(cur)) return;
        shopData = Promise.resolve(d);
        try { var v = JSON.stringify({ at: Date.now(), d: d }); sessionStorage.setItem(SHOP_KEY, v); localStorage.setItem(SHOP_KEY, v); } catch (e) {}
        RERENDER.forEach(function (fn) { try { fn(d); } catch (e) {} });
      });
    }, function () { liveBusy = false; });
  }
  setInterval(liveShop, 60000); // once a minute keeps the shop inside Cloudflare's free daily requests
  document.addEventListener('visibilitychange', function () { if (!document.hidden) liveShop(); });

  // Before the Vault answers, the shop shows the built-in list (catalog.js). Once it answers, the Vault is the
  // source of truth: its products, names, order, prices and stock. Deleted or renamed products disappear, new
  // categories appear. catalog.js only fills in text the Vault doesn't have yet.
  function buildCatalog(api) {
    var P = {}, C = {};
    if (!api || !Array.isArray(api.products)) {
      Object.keys(LAND.cats).forEach(function (c) { C[c] = { label: LAND.cats[c].label, items: LAND.cats[c].items.slice() }; });
      Object.keys(LAND.products).forEach(function (k) { P[k] = Object.assign({}, LAND.products[k]); if (!P[k].price) P[k].price = 'Ask in Discord'; });
      if (page === 'shop') delete C.opti;
      return { P: P, C: C };
    }
    var staticKey = function (cat, name) { return Object.keys(LAND.products).filter(function (k) { return LAND.products[k].cat === cat && LAND.products[k].name === name; })[0]; };
    var staticCat = function (label) { return Object.keys(LAND.cats).filter(function (c) { return LAND.cats[c].label === label; })[0]; };
    var usedCat = {};
    api.products.forEach(function (d) {
      if (!d || !d.product || !Array.isArray(d.tiers)) return;
      var cid = Object.keys(C).filter(function (c) { return C[c].label === d.category; })[0];
      if (!cid) {
        cid = staticCat(d.category) || slug(d.category) || 'other';
        while (usedCat[cid]) cid += '-x';
        usedCat[cid] = 1; C[cid] = { label: d.category, items: [] };
      }
      var sk = staticKey(d.category, d.product), k = sk || 'x-' + slug(d.category + ' ' + d.product);
      while (P[k]) k += '-x';
      var base = sk ? LAND.products[sk] : {};
      // The Vault is the only source of product text: a description or feature removed there is gone here too.
      var p = { name: d.product, cat: d.category, summary: d.summary || '', groups: [] };
      if (d.groups && d.groups.length) p.groups = d.groups.map(function (g) { return [g.name || 'Features', g.items]; });
      else if (d.features && d.features.length) p.groups = [['Features', d.features]];
      p.tiers = d.tiers;
      var priced = d.tiers.filter(function (t) { return t.price != null; });
      if (priced.length) {
        var min = Math.min.apply(null, priced.map(function (t) { return t.price; }));
        p.price = (priced.length > 1 && priced.some(function (t) { return t.price !== min; }) ? 'from ' : '') + peso(min);
      } else p.price = 'Ask in Discord';
      p.inStock = d.tiers.some(function (t) { return t.inStock; });
      var st = (p.inStock ? d.tiers.filter(function (t) { return t.inStock; })[0] : d.tiers[0]) || {};
      // Stock count as the status: "24 in stock" (bundle tiers share stock, so they aren't added twice).
      var counted = d.tiers.filter(function (t) { return !(t.bundleQty > 1) && typeof t.stock === 'number' && isFinite(t.stock); });
      var total = counted.reduce(function (a, t) { return a + Math.max(0, t.stock); }, 0);
      // Tiers set to "Stock count" in the Vault send "12 in stock"; the card adds up every tier. "In stock" stays "In stock".
      p.status = st.status === undefined ? (p.inStock ? 'In stock' : 'Out of stock') : st.status && /^\d+ in stock$/i.test(st.status) ? (counted.length && total > 0 ? total + ' in stock' : st.status) : st.status;
      p.warranty = d.warranty || '';
      p.warrantyLine = d.warrantyLine || '';
      p.tierWarranty = d.tierWarranty || null;
      p.live = true;
      P[k] = p; C[cid].items.push(k);
    });
    if (page === 'shop') delete C.opti; // PC Optimization lives on its own page, not in the shop
    return { P: P, C: C, live: true };
  }
  var CAT = buildCatalog(null);
  try { var c0 = JSON.parse(sessionStorage.getItem('seershop_shop_v1') || localStorage.getItem('seershop_shop_v1') || 'null'); if (c0 && Date.now() - c0.at < 600000) { CAT = buildCatalog(c0.d); if (!EDITING) applyContent(c0.d); } } catch (e) {}
  if (EDITING) {
    document.querySelectorAll('[data-edit]').forEach(function (el) { el.dataset.def = el.innerHTML; el.setAttribute('contenteditable', 'plaintext-only'); el.spellcheck = false; });
    var fq = document.querySelector('[data-edit-faq]'); if (fq) [].slice.call(fq.children).forEach(function (d, i) { d.dataset.ix = i; });
    // Links keep working: pages of the site open in the editor, other sites in a new tab. Clicking text you're editing doesn't follow the link.
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a'); if (!a) return;
      if (e.target.closest('[data-edit]')) { e.preventDefault(); return; }
      var href = a.getAttribute('href') || '';
      if (/^#/.test(href) || a.target === '_blank') return;
      var u = new URL(a.href, location.href);
      if (u.origin !== location.origin) return;
      e.preventDefault();
      if (/\/api\//.test(u.pathname)) return;
      u.searchParams.set('edit', '1'); location.href = u.href;
    }, true);
    document.addEventListener('submit', function (e) { if (e.target.id === 'coForm') { e.preventDefault(); e.stopImmediatePropagation(); siteToast('Orders can\'t be placed from the page editor.'); } }, true);
  }
  // Drag to reorder in the page editor (a grip shows on each block).
  var dragEl = null;
  function sortable(box, done) {
    [].slice.call(box.children).forEach(function (ch) {
      if (ch.dataset.ix === undefined || ch.querySelector(':scope > .ed-grip')) return;
      var g = document.createElement('span'); g.className = 'ed-grip'; g.textContent = '\u283F'; g.title = 'Drag to move'; g.setAttribute('contenteditable', 'false');
      ch.classList.add('ed-drag'); ch.insertBefore(g, ch.firstChild);
      g.addEventListener('pointerdown', function () { ch.draggable = true; });
      g.addEventListener('pointerup', function () { ch.draggable = false; });
      ch.addEventListener('dragstart', function (e) { if (!ch.draggable) return; e.stopPropagation(); dragEl = ch; ch.classList.add('ed-dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', ''); } catch (x) {} });
      ch.addEventListener('dragend', function (e) {
        e.stopPropagation(); ch.draggable = false; ch.classList.remove('ed-dragging');
        if (dragEl !== ch) return; dragEl = null;
        done([].slice.call(box.children).filter(function (k) { return k.dataset.ix !== undefined; }).map(function (k) { return k.dataset.ix; }), box);
      });
    });
    if (box.dataset.sortOn) return; box.dataset.sortOn = '1';
    box.addEventListener('dragover', function (e) {
      if (!dragEl || dragEl.parentElement !== box) return;
      e.preventDefault(); e.stopPropagation();
      var over = e.target; while (over && over.parentElement !== box) over = over.parentElement;
      if (!over || over === dragEl || over.dataset.ix === undefined) return;
      var r = over.getBoundingClientRect(), d = dragEl.getBoundingClientRect();
      var sameRow = Math.abs(r.top - d.top) < Math.min(r.height, d.height) / 2;
      var after = sameRow ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
      box.insertBefore(dragEl, after ? over.nextSibling : over);
    });
  }
  function initSort() {
    if (!EDITING) return;
    var P = window.parent;
    layoutBoxes().forEach(function (box) { sortable(box, function (order) { if (P.weLayout) P.weLayout(box.dataset.lay, order.join(',')); }); });
    var fq = document.querySelector('[data-edit-faq]');
    if (fq) sortable(fq, function (order) { if (P.weFaqReorder) P.weFaqReorder(order.map(Number)); });
    var cats = document.querySelector('.cats');
    if (cats) { [].slice.call(cats.children).forEach(function (c, i) { c.dataset.ix = i; }); sortable(cats, function (o, box) { if (P.weCatsOrder) P.weCatsOrder([].slice.call(box.children).map(function (c) { return c.dataset.label; }).filter(Boolean)); }); }
  }
  window.SEER.initSort = initSort;
  if (EDITING) initSort();

  /* ---------- cart (kept in this browser) ---------- */
  var CART_KEY = 'seershop_cart', CHECKOUT = false;
  function getCart() { try { var c = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); return Array.isArray(c) ? c.filter(function (l) { return l && l.product && l.tier && l.qty > 0; }) : []; } catch (e) { return []; } }
  function setCart(c) { try { localStorage.setItem(CART_KEY, JSON.stringify(c)); } catch (e) {} updateCartLink(); }
  function cartCount() { return getCart().reduce(function (a, l) { return a + l.qty; }, 0); }
  // ---------- Stock limits ----------
  // Each tier carries stock (keys on hand, shared by a bundle group), size (keys per unit) and group.
  var SHOPDATA = null;
  function tierOf(category, product, tier) {
    var p = SHOPDATA && (SHOPDATA.products || []).filter(function (x) { return x.category === category && x.product === product; })[0];
    var t = p && p.tiers.filter(function (x) { return x.tier === tier; })[0];
    return t ? { p: p, t: t } : null;
  }
  // Product banner (uploaded in the Vault), or null.
  function prodBanner(category, product) { var b = SHOPDATA && SHOPDATA.banners; return (b && b[category + '\n' + product]) || null; }
  // How many of this tier fit in the cart (Infinity = no limit). skipSelf: ignore this tier's own line.
  function roomFor(category, product, tier, cart, skipSelf) {
    var o = tierOf(category, product, tier);
    if (!o || o.t.stock == null) return Infinity;
    var used = 0;
    cart.forEach(function (l) {
      if (l.category !== category || l.product !== product || (skipSelf && l.tier === tier)) return;
      var x = o.p.tiers.filter(function (y) { return y.tier === l.tier; })[0];
      if (x && x.group === o.t.group) used += l.qty * (x.size || 1);
    });
    return Math.floor(Math.max(0, o.t.stock - used) / (o.t.size || 1));
  }
  function stockNote(category, product, tier) {
    var o = tierOf(category, product, tier); if (!o) return '';
    return o.t.size > 1 ? 'Only ' + o.t.stock + ' of ' + product + ' left.' : 'Only ' + o.t.stock + ' left of ' + product + ' (' + tier + ').';
  }
  // PC Optimization is always its own order, so it never shares a cart with other products.
  var OPTI = 'PC Optimization';
  function cartClash(category, cart) { return (cart || getCart()).some(function (l) { return (l.category === OPTI) !== (category === OPTI); }); }
  function buyUrl(category, product, tier) { return '/checkout?buy=' + encodeURIComponent(JSON.stringify([category, product, tier])); }
  // Returns false when there isn't enough stock for one more.
  function addToCart(category, product, tier) {
    var c = getCart(), hit = c.filter(function (l) { return l.category === category && l.product === product && l.tier === tier; })[0];
    if (roomFor(category, product, tier, c, false) < 1) return false;
    if (hit) hit.qty = Math.min(50, hit.qty + 1); else c.push({ category: category, product: product, tier: tier, qty: 1 });
    setCart(c);
    return true;
  }
  // The cart button in the menu shows how many items are in the cart.
  function updateCartLink() {
    var a = $('cartLink'); if (!a) return;
    var n = cartCount(), em = a.querySelector('em');
    if (em) { em.textContent = n; em.hidden = !n; }
    a.setAttribute('aria-label', 'Cart, ' + n + ' item' + (n === 1 ? '' : 's'));
  }
  updateCartLink();
  var toastT;
  function siteToast(html) {
    var t = $('stoast');
    if (!t) { t = document.createElement('div'); t.id = 'stoast'; t.className = 'stoast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = html; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }

  /* ---------- PC optimization packages, explained in plain words ---------- */
  var OT = {
 clean:["A clean Windows","We erase your drive and install a lighter Windows, either Playbook OS or a custom OS."],
 apps:["Your apps installed","We install the apps you need, so your PC is ready to use."],
 manual:["Windows tuned by hand","We turn off what you don’t need, so more of your PC goes to your games."],
 win50:["50+ Windows tweaks","We turn off what you don’t need, so more of your PC goes to your games."],
 win:["Windows optimization","We turn off what you don’t need, so more of your PC goes to your games."],
 gpu:["Graphics card setup","The right driver and settings for your NVIDIA or AMD card."],
 bios20:["20+ BIOS tweaks","The BIOS is the settings page that runs before Windows. We set it for your PC’s parts."],
 bios:["BIOS optimization","The BIOS is the settings page that runs before Windows. We set it for your PC’s parts."],
 full:["Full system optimization","Windows and BIOS together. We turn off what you don’t need and set your PC’s parts up for games."],
 st3:["seertweaks for 3 days","Our own app for checking and tuning your PC yourself."],
 st7:["seertweaks for 7 days","Our own app for checking and tuning your PC yourself."]};
  var OP = {
 Basic:{days:1,line:"For a PC that works but feels slow. You keep your Windows and your files.",get:["manual","gpu","apps","st3"],not:"a clean Windows and BIOS tweaks"},
 Regular:{days:2,line:"For an old or messy Windows. We start fresh, then tune it.",get:["clean","win50","bios20","gpu"],not:"app installation and seertweaks"},
 Advanced:{days:3,line:"A fresh start with Windows and BIOS optimization, and a longer warranty.",get:["clean","win","bios","gpu"],not:"app installation and seertweaks"},
 Premium:{days:3,line:"Our full optimization, plus 7 days of our app.",get:["clean","full","gpu","st7"],not:"app installation"}};
  var OX = [["Lighter Discord and Steam","They use less memory while you play."],["Remove the Xbox app","For people who don’t use it."],["Internet tuning","Only helps if your internet is slow.",1],["Graphics card boost","Runs your card faster with MSI Afterburner. It can get hotter or crash.",1],["Remove Windows Defender","Frees up a little of your PC, but you lose its built-in virus protection.",1]];
  var OL = [["Remove bloatware","Deletes apps that came with Windows and only slow it down"],["Remove unnecessary apps","Deletes apps you don’t use"],["RAM tweaks","Leaves more memory for your games"],["Registry tweaks","Changes Windows settings you can’t see in the menus"],["Services tweaks","Stops Windows programs you don’t need"],["Task Scheduler","Stops things that start by themselves"],["Device Manager","Turns off devices you don’t use"],["Input responsiveness","Your mouse and keyboard respond faster"],["Disable telemetry","Windows sends less of your data"],["Unpark CPU cores","Keeps the whole processor awake"],["CPU affinity","Picks which part of the processor runs your game"],["Power plan (Intel and AMD)","Lets your PC use its full speed"],["NVIDIA Inspector profile","Better settings for NVIDIA cards"],["NVIDIA driver","Updated and set up for games"],["AMD Radeon tweaks","Better settings for RX cards"]];
  function optiName(p) { return p && p.cat === OPTI ? p.name.replace(/ Optimization$/i, '') : ''; }
  function optiBody(n) {
    var o = OP[n], list = function (a) { return '<ul class="od-list">' + a.map(function (x) { return '<li><b>' + x[0] + (x[2] ? ' <i>Has a risk</i>' : '') + '</b><span>' + x[1] + '</span></li>'; }).join('') + '</ul>'; };
    return '<div class="od-tabs" role="group" aria-label="Package">' + Object.keys(OP).map(function (k) { return '<button type="button" data-od="' + k + '" aria-pressed="' + (k === n) + '">' + k + '</button>'; }).join('') + '</div>' +
      '<p class="od-line">' + o.line + '</p><h4>What you get</h4><ul class="od-get">' + o.get.map(function (k) { return '<li>' + check + '<div><b>' + OT[k][0] + '</b><span>' + OT[k][1] + '</span></div></li>'; }).join('') + '</ul>' +
      (o.not ? '<p class="od-not">Not in ' + n + ': ' + o.not + '.</p>' : '') +
      '<h4>Before you order</h4><ul class="od-know">' + (n !== 'Basic' ? '<li><b>Save your files first.</b> This package erases your drive.</li>' : '') + '<li><b>Windows Update will be off.</b></li><li><b>Cloud sync won’t work</b>, and printers only work on some custom OS.</li></ul>' +
      '<h4>' + o.days + '-day warranty</h4><p class="od-war">If something goes wrong, we fix it for free. You can also get your money back or go back to your old Windows. This only counts if you didn’t change what we set.</p>' +
      '<details><summary>Extras you can ask for</summary>' + list(OX) + '</details><details><summary>The full technical list</summary>' + list(OL) + '</details>';
  }
  function optiFoot(p) {
    var t = (p.tiers || [])[0], a = '<b class="od-price">' + esc(p.price) + '</b>';
    if (!CHECKOUT || !t) return a + '<a href="' + DISCORD + '" target="_blank" rel="noopener" class="btn btn-p">Order in Discord</a>';
    if (!t.inStock || t.price == null) return a + '<span class="od-off">' + esc(t.inStock ? 'Ask in Discord' : t.status || 'Not available') + '</span>';
    var has = getCart().some(function (l) { return l.category === p.cat && l.product === p.name; });
    return a + (has ? '<a href="/checkout" class="btn btn-g">View cart</a>' : '<button type="button" class="btn btn-g" data-add data-tier="' + esc(t.tier) + '">Add to cart</button>') + '<button type="button" class="btn btn-p" data-add data-buy="1" data-tier="' + esc(t.tier) + '">Buy now</button>';
  }

  /* ---------- product modal ---------- */
  var movl = $('movl'), mBody = $('mBody'), mTitle = $('mTitle'), mClose = $('mClose'), lastFocus = null, openKey = null;
  function openProduct(key, noHash) {
    var p = CAT.P[key]; if (!p || !movl) return false;
    var refreshing = movl.classList.contains('on') && openKey === key;
    if (!refreshing) lastFocus = document.activeElement;
    openKey = key;
    mTitle.textContent = p.name;
    var od = OP[optiName(p)] ? optiName(p) : '';
    var h = '<div class="dprice">' + esc(p.price) + ' &middot; ' + esc(p.cat) + '</div>';
    if (p.summary) h += '<div class="dsum md">' + md(p.summary) + '</div>';
    if (p.tiers && p.tiers.length) {
      var inCart = {}; getCart().forEach(function (l) { if (l.category === p.cat && l.product === p.name) inCart[l.tier] = l.qty; });
      h += '<div class="dgrp"><h4>Choose a tier</h4><div class="ttable">' + p.tiers.map(function (t) {
        var canBuy = CHECKOUT && t.price != null && t.inStock;
        var full = canBuy && roomFor(p.cat, p.name, t.tier, getCart(), false) < 1;
        var act = !CHECKOUT ? '' : !t.inStock ? '<span class="tadd off">' + esc(t.status && !/in stock/i.test(t.status) ? t.status : 'Out of stock') + '</span>' : t.price == null ? '<span class="tadd off">Ask in Discord</span>'
          : '<span class="tbtns"><button type="button" class="tadd ghost" data-tier="' + esc(t.tier) + '" aria-label="Add ' + esc(p.name + ' ' + t.tier) + ' to cart"' + (full ? ' disabled' : '') + '>' + (full ? (inCart[t.tier] ? 'Max in cart' : 'Not enough') : inCart[t.tier] ? 'Add another' : 'Add to cart') + '</button>' +
            '<button type="button" class="tadd" data-buy="1" data-tier="' + esc(t.tier) + '" aria-label="Buy ' + esc(p.name + ' ' + t.tier) + ' now">Buy now</button></span>';
        var bun = t.bundleQty > 1 ? '<span class="tbn">' + t.bundleQty + ' × ' + esc(t.bundleOf) + (t.price != null ? ' · ' + peso(Math.round(t.price / t.bundleQty * 100) / 100) + ' each' : '') + '</span>' : '';
        return '<div class="trow' + (t.inStock ? '' : ' out') + (bun ? ' bundle' : '') + '"><div class="tl"><span class="tn">' + esc(t.tier) + '</span>' + bun +
          '<span class="ts' + (t.inStock ? '' : ' off') + '">' + esc([t.status === undefined ? (t.inStock ? 'In stock' : 'Out of stock') : t.status, inCart[t.tier] ? inCart[t.tier] + ' in cart' : ''].filter(Boolean).join(' · ')) + '</span></div>' +
          (t.price != null ? '<span class="tp">' + peso(t.price) + '</span>' : '<span class="tp ask">Price on request</span>') + act + '</div>';
      }).join('') + '</div></div>';
    }
    // Details sit side by side on wider screens (2-3 columns); phones keep one column.
    var info = '';
    var tw = p.tierWarranty ? Object.keys(p.tierWarranty) : [];
    if (p.warranty || p.warrantyLine || tw.length) info += '<div class="dgrp dwar"><h4>Warranty</h4>' + (p.warrantyLine ? '<p class="wline">' + esc(p.warrantyLine) + (tw.length ? ' (other tiers below)' : '') + '.</p>' : '') + (p.warranty ? '<div class="md">' + md(p.warranty) + '</div>' : '') +
      (tw.length ? '<ul class="wtiers">' + tw.map(function (t) { var w = p.tierWarranty[t]; return '<li><b>' + esc(t) + '</b><span>' + (w.none ? 'No warranty' : esc(w.line || '')) + '</span></li>'; }).join('') + '</ul>' : '') + '</div>';
    (p.groups || []).forEach(function (g) { if (p.warranty && g[0] === 'Warranty') return; info += '<div class="dgrp"><h4>' + esc(g[0]) + '</h4><ul>' + g[1].map(function (it) { return '<li>' + check + '<span>' + esc(it) + '</span></li>'; }).join('') + '</ul></div>'; });
    if (info) h += '<div class="dcols">' + info + '</div>';
    if (od) h = optiBody(od);
    var foot = movl.querySelector('.mfoot');
    if (foot) {
      foot.innerHTML = CHECKOUT ? (cartCount() ? '<a href="/checkout" class="btn btn-g">View cart (' + cartCount() + ')</a>' : '')
        : '<a href="' + DISCORD + '" target="_blank" rel="noopener" class="btn btn-p">Order in Discord</a>';
      if (od) foot.innerHTML = optiFoot(p);
      foot.hidden = !foot.innerHTML;
    }
    if (od && refreshing && mBody.querySelector('.od-tabs')) return true; // only the price and buttons can change
    var keepScroll = refreshing ? mBody.scrollTop : 0;
    mBody.innerHTML = h; mBody.scrollTop = keepScroll;
    movl.classList.toggle('pm', !od); movl.classList.toggle('od', !!od); movl.classList.toggle('pm-many', p.tiers && p.tiers.length > 1);
    packCols(true);
    movl.classList.add('on'); movl.setAttribute('aria-hidden', 'false'); document.body.classList.add('mlock');
    if (!noHash) history.replaceState(null, '', location.pathname + location.search + '#p=' + key);
    if (!refreshing) mClose.focus();
    return true;
  }
  // Puts whole feature groups into 3 (desktop) or 2 (iPad) columns, top to bottom, left to right,
  // so column 1 is the longest and no group is split.
  function packCols(force) {
    var box = mBody && mBody.querySelector('.dcols'); if (!box) return;
    var n = innerWidth >= 1100 ? 3 : innerWidth >= 761 ? 2 : 1;
    if (!force && box.dataset.n === String(n)) return;
    var groups = [].slice.call(box.querySelectorAll('.dgrp'));
    box.innerHTML = ''; box.dataset.n = n;
    groups.forEach(function (g) { g.style.gridColumn = ''; });
    if (n === 1) { box.style.gridTemplateColumns = ''; groups.forEach(function (g) { box.appendChild(g); }); return; }
    box.style.gridTemplateColumns = 'repeat(' + n + ',minmax(0,1fr))';
    var war = groups.filter(function (g) { return g.classList.contains('dwar'); })[0];
    // Groups with long features (sentences) aren't squeezed into a column: they get the full width, below.
    var isWide = function (g) { return !g.classList.contains('dwar') && [].some.call(g.querySelectorAll('li'), function (li) { return li.textContent.trim().length > 48; }); };
    var wide = groups.filter(isWide);
    var rest = groups.filter(function (g) { return g !== war && wide.indexOf(g) < 0; });
    if (war && n === 2) { war.style.gridColumn = '1/-1'; box.appendChild(war); }
    else if (war) rest.unshift(war);
    var size = function (g) { return g.classList.contains('dwar') ? Math.ceil(g.textContent.length / 34) + 2 : g.querySelectorAll('li').length + 1.6; };
    var w = rest.map(size), left = w.reduce(function (a, b) { return a + b; }, 0);
    var cols = [], c = 0, h = 0, target = left / n;
    for (var k = 0; k < n; k++) { cols.push(document.createElement('div')); cols[k].className = 'dcol'; }
    rest.forEach(function (g, i) {
      cols[c].appendChild(g); h += w[i]; left -= w[i];
      var groupsLeft = rest.length - i - 1, colsLeft = n - c - 1;
      // Move on once this column reaches its share (it ends a little longer than the next one).
      if (colsLeft > 0 && groupsLeft > 0 && (h >= target || groupsLeft <= colsLeft)) { c++; h = 0; target = left / (n - c); }
    });
    cols.forEach(function (col) { if (col.children.length) box.appendChild(col); });
    wide.forEach(function (g) { g.style.gridColumn = '1/-1'; box.appendChild(g); });
  }
  addEventListener('resize', function () { if (movl && movl.classList.contains('on')) packCols(false); });
  function closeM() {
    if (!movl || !movl.classList.contains('on')) return;
    openKey = null;
    movl.classList.remove('on'); movl.setAttribute('aria-hidden', 'true'); document.body.classList.remove('mlock');
    if (/^#p=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function fromHash() { var m = location.hash.match(/^#p=([\w-]+)/); return m ? openProduct(m[1], true) : false; }
  if (movl) {
    movl.querySelector('.mbox').addEventListener('click', function (e) {
      var o = e.target.closest('[data-od]');
      if (o) { var k = Object.keys(CAT.P).filter(function (x) { return optiName(CAT.P[x]) === o.dataset.od; })[0], back = lastFocus; if (k && k !== openKey) { openProduct(k); lastFocus = back; var nb = mBody.querySelector('[data-od="' + o.dataset.od + '"]'); if (nb) nb.focus(); } return; }
      var b = e.target.closest('button.tadd,button[data-add]'); if (!b || !openKey) return;
      var p = CAT.P[openKey];
      if (cartClash(p.cat)) {
        // Buying just this item leaves the saved cart as it is.
        if (b.dataset.buy) { seerNav(buyUrl(p.cat, p.name, b.dataset.tier)); return; }
        siteToast((p.cat === OPTI ? 'PC Optimization is a separate order.' : 'Your cart has PC Optimization, which is a separate order.') + ' <a href="' + esc(buyUrl(p.cat, p.name, b.dataset.tier)) + '">Order this on its own</a>'); return;
      }
      if (b.dataset.buy && p.cat === OPTI) { seerNav(buyUrl(p.cat, p.name, b.dataset.tier)); return; } // one package at a time
      var ok = addToCart(p.cat, p.name, b.dataset.tier);
      var inCartNow = getCart().some(function (l) { return l.category === p.cat && l.product === p.name && l.tier === b.dataset.tier; });
      if (b.dataset.buy && (ok || inCartNow)) { seerNav('/checkout'); return; }
      openProduct(openKey, true);
      if (!ok) { siteToast(esc(stockNote(p.cat, p.name, b.dataset.tier)) + (inCartNow ? ' You already have the most you can order. <a href="/checkout">View cart</a>' : '')); return; }
      siteToast('<b>' + esc(p.name) + ' · ' + esc(b.dataset.tier) + '</b> added to your cart. <a href="/checkout">View cart</a>');
    });
    mClose.addEventListener('click', closeM);
    movl.addEventListener('click', function (e) { if (e.target === movl) closeM(); });
    addEventListener('hashchange', function () { if (!movl.classList.contains('on')) fromHash(); });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeM(); closeNav(); }
    if (e.key === 'Tab' && movl && movl.classList.contains('on')) {
      var f = [].slice.call(movl.querySelectorAll('button,a[href],summary')).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------- optimization page ---------- */
  // Package prices on the page (and on the home page teaser) follow the Vault.
  function renderOptiPrices() {
    document.querySelectorAll('[data-optiprice]').forEach(function (el) {
      var p = CAT.P[el.dataset.optiprice];
      if (p && p.price) el.textContent = p.price;
    });
  }
  if (page === 'optimization') {
    document.querySelectorAll('[data-optiprod]').forEach(function (b) { b.addEventListener('click', function () { openProduct(b.dataset.optiprod); }); });
    // "Buy now" on a package goes straight to checkout. When the website doesn't take orders, it opens Discord.
    document.querySelectorAll('[data-choose]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (SHOPDATA && !CHECKOUT) return;
        e.preventDefault();
        loadShop().then(function (api) {
          var p = CAT.P[a.dataset.choose], t = p && (p.tiers || [])[0];
          if (!api || !CHECKOUT) { location.href = DISCORD; return; }
          if (!t || !t.inStock || t.price == null) { openProduct(a.dataset.choose); return; }
          seerNav(buyUrl(p.cat, p.name, t.tier)); // only this package; the saved cart stays as it is
        });
      });
    });
    fromHash();
    loadShop().then(function (api) { if (api) { CAT = buildCatalog(api); renderOptiPrices(); if (openKey && movl.classList.contains('on')) openProduct(openKey, true); } });
  }
  // Every page: the Discord invite from the Vault, and the cart link when website checkout is on.
  function everyPage(api) {
    if (!api) return;
    SHOPDATA = api;
    if (api.discord) applyInvite(api.discord);
    if (!EDITING) applyContent(api);
    renderFooterCats(buildCatalog(api));
    if (api.checkout) { CHECKOUT = true; updateCartLink(); if (openKey && movl && movl.classList.contains('on')) openProduct(openKey, true); }
  }
  loadShop().then(everyPage);
  RERENDER.push(everyPage);
  // Footer "Shop" column lists the live categories.
  function renderFooterCats(cat) {
    var col = [].slice.call(document.querySelectorAll('footer .fcol')).filter(function (c) { var h = c.querySelector('h4'); return h && h.textContent.trim() === 'Shop'; })[0];
    if (!col) return;
    col.innerHTML = '<h4>Shop</h4><a href="/shop">All products</a>' + Object.keys(cat.C).filter(function (c) { return c !== 'opti'; }).map(function (c) {
      return '<a href="/shop?cat=' + encodeURIComponent(c) + '">' + esc(cat.C[c].label) + '</a>';
    }).join('') + '<a href="/seertweaks">seertweaks</a>';
  }

  /* ---------- shop page ---------- */
  if (page === 'shop') (function () {
    // PC Optimization has its own page, so the shop lists everything else.
    function shopOnly(c) { if (c && c.C && c.C.opti) { delete c.C.opti; } return c; }
    var params = new URLSearchParams(location.search);
    if (params.get('cat') === 'opti') { location.replace('/optimization'); return; }
    CAT = shopOnly(CAT);
    var state = { cat: params.get('cat') || 'all', q: params.get('q') || '', page: Math.max(1, Number(params.get('page')) || 1) };
    var chipsEl = $('pchips'), gridEl = $('pgrid'), noneEl = $('pnone'), metaEl = $('pmeta'), qEl = $('pq'), pagerEl = $('ppager');
    qEl.value = state.q;

    function all() {
      var out = [];
      Object.keys(CAT.C).forEach(function (c) { CAT.C[c].items.forEach(function (k) { out.push({ key: k, cat: c, p: CAT.P[k] }); }); });
      return out;
    }
    function syncUrl() {
      var sp = new URLSearchParams();
      if (state.cat !== 'all') sp.set('cat', state.cat);
      if (state.q) sp.set('q', state.q);
      if (state.page > 1) sp.set('page', state.page);
      var qs = sp.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }
    function matches(it) {
      if (state.cat !== 'all' && it.cat !== state.cat) return false;
      if (!state.q) return true;
      var hay = (it.p.name + ' ' + (it.p.summary || '') + ' ' + CAT.C[it.cat].label + ' ' + (it.p.groups || []).map(function (g) { return g[0] + ' ' + g[1].join(' '); }).join(' ') + ' ' + (it.p.tiers || []).map(function (t) { return t.tier; }).join(' ')).toLowerCase();
      return state.q.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
    }
    function renderChips() {
      var items = all();
      if (state.cat !== 'all' && !CAT.C[state.cat]) state.cat = 'all';
      var mk = function (id, label, n) { return '<button class="chip' + (state.cat === id ? ' on' : '') + '" role="tab" aria-selected="' + (state.cat === id) + '" data-cat="' + esc(id) + '">' + esc(label) + ' <em>' + n + '</em></button>'; };
      chipsEl.innerHTML = mk('all', 'All', items.length) + Object.keys(CAT.C).map(function (c) { return mk(c, CAT.C[c].label, CAT.C[c].items.length); }).join('');
    }
    function renderGrid(scroll) {
      // Until the shop's own data arrives, show placeholder cards (never old built-in text).
      if (!CAT.live) { gridEl.innerHTML = new Array(6).join('<div class="pcard pskel" aria-hidden="true"><span></span><span></span><span></span></div>'); noneEl.hidden = true; metaEl.textContent = 'Loading products…'; return; }
      var total = all(), items = total.filter(matches);
      var pages = Math.max(1, Math.ceil(items.length / PER_PAGE));
      if (state.page > pages) state.page = pages;
      var slice = items.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);
      setHTML(gridEl, slice.map(function (it) {
        // The whole card opens the product's tiers, prices and features.
        var pb = prodBanner(it.p.cat, it.p.name);
        return '<button type="button" class="pcard' + (pb ? ' has-img' : '') + '" data-prod="' + esc(it.key) + '">' +
          (pb ? '<span class="pimg"><img src="' + esc(pb.url) + '" alt="" loading="lazy" decoding="async"></span>' : '') +
          '<span class="ptop"><span class="pcat">' + esc(CAT.C[it.cat].label) + '</span>' + (it.p.live ? (it.p.status ? '<span class="stock' + (it.p.inStock ? '' : ' off') + '">' + esc(it.p.status) + '</span>' : '') : it.p.inStock ? '<span class="stock">In stock</span>' : '') + '</span>' +
          '<h3 title="' + esc(it.p.name) + '">' + esc(it.p.name) + '</h3>' +
          '<p>' + esc(plain(it.p.summary)) + '</p>' +
          '<span class="pfoot"><span class="pprice">' + esc(it.p.price) + '</span><span class="pmore">View details</span></span></button>';
      }).join(''));
      noneEl.hidden = items.length > 0;
      var from = items.length ? (state.page - 1) * PER_PAGE + 1 : 0, to = Math.min(items.length, state.page * PER_PAGE);
      metaEl.textContent = (items.length ? 'Showing ' + from + '–' + to + ' of ' + items.length : '0') + ' products' +
        (state.cat !== 'all' && CAT.C[state.cat] ? ' in ' + CAT.C[state.cat].label : '') + (state.q ? ' matching “' + state.q + '”' : '');
      pager(pagerEl, state.page, pages, function (n) { state.page = n; renderGrid(true); });
      syncUrl();
      if (scroll) { var top = chipsEl.getBoundingClientRect().top + scrollY - 90; if (scrollY > top) scrollTo({ top: top, behavior: 'smooth' }); }
    }
    chipsEl.addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (!b) return; state.cat = b.dataset.cat; state.page = 1; renderChips(); renderGrid(); });
    qEl.addEventListener('input', function () { state.q = qEl.value.trim(); state.page = 1; renderGrid(); });
    gridEl.addEventListener('click', function (e) { var b = e.target.closest('[data-prod]'); if (b) openProduct(b.dataset.prod); });
    renderChips(); renderGrid();
    var opened = CAT.live ? fromHash() : false;
    RERENDER.push(function (api) { CAT = shopOnly(buildCatalog(api)); renderChips(); renderGrid(); });
    loadShop().then(function (api) {
      if (!api) return;
      CAT = shopOnly(buildCatalog(api));
      renderChips(); renderGrid();
      // Refresh an open product with live tiers and prices, or open a Vault-only product from the link.
      if (openKey && movl.classList.contains('on')) openProduct(openKey, true); else if (!opened) fromHash();
    });
  })();

  /* ---------- discount code checker (footer → Help) ---------- */
  (function () {
    var col = [].slice.call(document.querySelectorAll('footer .fcol')).filter(function (c) { var h = c.querySelector('h4'); return h && h.textContent.trim() === 'Help'; })[0];
    if (!col) return;
    var link = document.createElement('a'); link.href = '#check-code'; link.textContent = 'Check a discount code';
    col.insertBefore(link, col.children[2] || null);
    var box = document.createElement('div');
    box.className = 'movl'; box.id = 'ccOvl'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<div class="mbox cdlg" role="dialog" aria-modal="true" aria-labelledby="ccTitle"><div class="mtop"><div class="mh"><h3 id="ccTitle">Check a discount code</h3><button class="mx" id="ccClose" aria-label="Close">&#10005;</button></div></div>' +
      '<form class="mbody cc" id="ccForm"><div class="co-coderow"><input id="ccIn" type="text" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Enter code" aria-label="Discount code"><button class="btn btn-p" type="submit">Check</button></div><div id="ccOut" aria-live="polite"></div></form></div>';
    document.body.appendChild(box);
    var open = function (e) { if (e) e.preventDefault(); box.classList.add('on'); box.setAttribute('aria-hidden', 'false'); $('ccIn').focus(); };
    var shut = function () { box.classList.remove('on'); box.setAttribute('aria-hidden', 'true'); if (location.hash === '#check-code') history.replaceState(null, '', location.pathname + location.search); };
    link.addEventListener('click', open);
    $('ccClose').addEventListener('click', shut);
    box.addEventListener('click', function (e) { if (e.target === box) shut(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
    if (location.hash === '#check-code') open();
    var left = function (iso) {
      var ms = new Date(iso) - Date.now(); if (!(ms > 0)) return 'a moment';
      var d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.max(1, Math.floor(ms % 36e5 / 6e4));
      return d ? d + ' day' + (d === 1 ? '' : 's') + (h ? ' ' + h + ' hr' + (h === 1 ? '' : 's') : '') : h ? h + ' hr' + (h === 1 ? '' : 's') + ' ' + m + ' min' : m + ' min';
    };
    $('ccForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var code = $('ccIn').value.trim(); if (!code) return;
      $('ccOut').innerHTML = '<p class="cc-r">Checking…</p>';
      fetch('/api/code-check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code }) }).then(function (r) { return r.json(); }).then(function (c) {
        if (!c.found) { $('ccOut').innerHTML = '<p class="cc-r bad">That code doesn\'t exist.</p>'; return; }
        var when = function (iso) { return new Date(iso).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); };
        var rows = [['Discount', c.discount || c.label], ['Status', c.active ? 'Active' : (c.reason || 'Not active')]];
        if (c.minPurchase) rows.push(['Minimum order', peso(c.minPurchase)]);
        if (c.active) rows.push(['Expires', c.expiresAt ? when(c.expiresAt) + ' (' + left(c.expiresAt) + ' left)' : 'No end date']);
        if (c.personal) rows.push(['Who can use it', 'Only the account it was given to']);
        $('ccOut').innerHTML = '<p class="cc-r ' + (c.active ? 'ok' : 'bad') + '"><b>' + esc(c.code) + '</b> is ' + (c.active ? 'active' : 'not active') + '</p><div class="cc-t">' +
          rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>';
      }).catch(function () { $('ccOut').innerHTML = '<p class="cc-r bad">Couldn\'t check right now. Try again.</p>'; });
    });
  })();

  /* ---------- home page ---------- */
  if (page === 'home') {
    var renderCounts = function () {
      document.querySelectorAll('[data-catcount]').forEach(function (el) {
        var c = CAT.C[el.dataset.catcount], n = c ? c.items.length : 0;
        el.textContent = n + (n === 1 ? ' product' : ' products');
      });
    };
    // Category cards follow the Vault: renamed, new and emptied categories show up correctly.
    var ART = { opti: 'art-op', robrun: 'art-rr', fivem: 'art-fv', discord: 'art-dc', steam: 'art-st' }, CYCLE = ['art-rr', 'art-fv', 'art-dc', 'art-st', 'art-op'];
    var renderCats = function () {
      var box = document.querySelector('.cats'); if (!box) return;
      var keys = Object.keys(CAT.C).sort(function (a, b) { return (b === 'opti') - (a === 'opti'); });
      // Uploaded pictures are 2:1, so their cards take that shape and nothing is cut off.
      var pics = keys.some(function (c) { return BANNERS[CAT.C[c].label] || (c === 'opti' && BANNERS['PC Optimization']); });
      box.classList.toggle('wide', pics); box.classList.toggle('pairs', pics && (keys.length === 2 || keys.length === 4));
      setHTML(box, keys.map(function (c, i) {
        var opti = c === 'opti', n = CAT.C[c].items.length;
        var bn = BANNERS[CAT.C[c].label] || (opti ? BANNERS['PC Optimization'] : null);
        var art = bn ? '<div class="catart has-img lay-' + esc(bn.layout || (bn.name === false ? 'n' : 'c')) + '"><img src="' + esc(bn.url) + '" alt="" loading="lazy" decoding="async"><span class="catmark">' + (bn.logo && bn.logoShow !== false ? '<img class="catlogo" src="' + esc(bn.logo) + '" alt="" decoding="async">' : '') + '<span class="catname">' + esc(CAT.C[c].label) + '</span></span></div>'
          : '<div class="catart ' + (ART[c] || CYCLE[i % CYCLE.length]) + '"><span class="catname">' + esc(CAT.C[c].label) + '</span></div>';
        return '<a class="catcard" data-label="' + (opti ? '' : esc(CAT.C[c].label)) + '" href="' + (opti ? '/optimization' : '/shop?cat=' + encodeURIComponent(c)) + '">' + art +
          '<div class="catbody"><div class="cn">' + n + (n === 1 ? ' product' : ' products') + '</div><span class="cv">' + (opti ? 'See tiers' : 'Browse') + '</span></div></a>';
      }).join(''));
    };
    renderCounts();
    var BANNERS = {};
    var homeDraw = function (api) { if (api) { BANNERS = api.banners || {}; CAT = buildCatalog(api); renderCats(); renderOptiPrices(); if (EDITING) initSort(); } };
    loadShop().then(homeDraw); RERENDER.push(homeDraw);
  }

  /* ---------- checkout page: 1 Cart · 2 Your details · 3 Confirm ---------- */
  if (page === 'checkout') (function () {
    // Buy now from Discord: /checkout?buy=["Category","Product","Tier"] checks out only that item.
    // The customer's saved cart is left as it is.
    var BUY = null;
    try {
      var bp = new URLSearchParams(location.search).get('buy');
      if (bp) {
        var a = JSON.parse(bp);
        if (Array.isArray(a) && a.length === 3) BUY = [{ category: String(a[0]), product: String(a[1]), tier: String(a[2]), qty: 1 }];
        if (BUY) { sessionStorage.setItem('seershop_buynow', JSON.stringify(BUY)); history.replaceState(null, '', location.pathname + '?buynow=1'); }
      } else if (/[?&]buynow=1/.test(location.search)) BUY = JSON.parse(sessionStorage.getItem('seershop_buynow') || 'null');
    } catch (e) {}
    var cGet = function () { return BUY ? BUY.map(function (x) { return Object.assign({}, x); }) : getCart(); };
    var cSet = function (c) { if (BUY) { BUY = c; try { sessionStorage.setItem('seershop_buynow', JSON.stringify(c)); } catch (e) {} } else setCart(c); };
    if (BUY) {
      var bn = document.createElement('div'); bn.className = 'ck-buynow';
      bn.innerHTML = '<b>Buy now</b><span>You\'re buying just this item. Your cart isn\'t changed.</span>' + (getCart().length ? '<a href="/checkout">Go to my cart (' + getCart().reduce(function (a, l) { return a + l.qty; }, 0) + ')</a>' : '');
      var steps = $('ckSteps'); if (steps) steps.parentNode.insertBefore(bn, steps);
      var more = document.querySelector('.ck-panel[data-step="1"] .ck-ghost'); if (more) more.hidden = true;
    }
    var code = '', items = $('coItems');
    function post(url, body) { return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.'); return d; }); }); }
    var MAXQ = 50, quoteOk = false, seq = 0, LASTQ = null, STEP = 1, WHO = null, TOS = '', CO_PAUSED = false, BUSY = false;
    var key = function (l) { return l.category + '\u0000' + l.product + '\u0000' + l.tier; };

    // ----- steps -----
    function go(n) {
      if (n > 1 && (!cGet().length || !quoteOk)) n = 1;
      if (n > 2 && !WHO) n = 2;
      STEP = n;
      document.querySelectorAll('.ck-panel').forEach(function (p) { p.hidden = Number(p.dataset.step) !== n; });
      document.querySelectorAll('#ckSteps li').forEach(function (li) {
        var s = Number(li.dataset.go); li.className = s === n ? 'on' : s < n ? 'done' : '';
        li.querySelector('button').disabled = s > n; if (s === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      });
      if (n === 2) setTimeout(function () { $('coDiscord').focus(); }, 30);
      if (n === 3) drawReview();
      drawBar(); setPlace();
      var top = $('ckSteps').getBoundingClientRect().top; if (top < 0 || top > innerHeight * .6) scrollTo({ top: scrollY + top - 90, behavior: 'smooth' });
    }
    document.querySelectorAll('[data-next]').forEach(function (b) { b.addEventListener('click', function () { var n = Number(b.dataset.next); if (n === 2 && STEP === 1) return next1(); go(n); }); });
    document.querySelectorAll('#ckSteps li').forEach(function (li) { li.querySelector('button').addEventListener('click', function () { var n = Number(li.dataset.go); if (n < STEP) go(n); }); });
    function next1() { if (!cGet().length || !quoteOk) { if ($('coErr').textContent) siteToast(esc($('coErr').textContent)); return; } go(2); }

    // ----- step 1: cart -----
    function drawItems(c, q) {
      var by = {}; if (q) q.lines.forEach(function (l) { by[key(l)] = l; });
      var n = c.reduce(function (a, it) { return a + it.qty; }, 0);
      $('ckCount').textContent = n ? n + (n === 1 ? ' item' : ' items') : '';
      items.innerHTML = c.map(function (it, i) {
        var l = by[key(it)];
        return '<div class="ck-item">' +
          '<span class="ck-ic" aria-hidden="true">' + esc((it.product || '?').charAt(0)) + '</span>' +
          '<div class="ck-info"><b>' + esc(it.product) + '</b><span>' + esc(it.category) + ' · ' + esc(it.tier) + (l ? ' · ' + peso(l.unit) + ' each' : '') + '</span>' + (l && l.bulk ? '<span class="ck-bulk">Bulk price: ' + esc(l.bulk) + '</span>' : '') +
            '<span class="ck-acts">' + (warOf(it) ? '<button type="button" class="co-war" data-war="' + i + '"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z"/></svg>Warranty</button>' : '') + '<button type="button" class="co-rm" data-rm="' + i + '">Remove</button></span></div>' +
          '<div class="co-qty"><button type="button" data-q="' + i + '" data-d="-1" aria-label="One less">−</button><span>' + it.qty + '</span>' +
            '<button type="button" data-q="' + i + '" data-d="1" aria-label="One more"' + (it.qty >= Math.min(MAXQ, roomFor(it.category, it.product, it.tier, c, true)) ? ' disabled' : '') + '>+</button></div>' +
          '<b class="ck-price">' + (l ? peso(l.line) : '…') + '</b>' +
          (function () { var r = roomFor(it.category, it.product, it.tier, c, true); return isFinite(r) && it.qty >= r ? '<span class="ck-max">Max ' + r + ' · only ' + (tierOf(it.category, it.product, it.tier) || { t: {} }).t.stock + ' in stock</span>' : ''; })() + '</div>';
      }).join('');
    }
    // Warranty per cart item (a tier can have its own), shown in a pop-up from the Warranty buttons.
    function warOf(it) {
      if (!SHOPDATA || !SHOPDATA.warrantyCheckout) return null;
      var x = tierOf(it.category, it.product, it.tier); if (!x) return null;
      return (x.p.tierWarranty && x.p.tierWarranty[it.tier]) || x.p.warrantyBase || null;
    }
    function warPop(focus) {
      var c = cGet().filter(function (it) { return warOf(it); }); if (!c.length) return;
      var o = document.createElement('div'); o.className = 'movl on'; o.id = 'warOvl';
      o.innerHTML = '<div class="mbox cdlg war-box" role="dialog" aria-modal="true" aria-labelledby="warT"><div class="mtop"><div class="mh"><h3 id="warT">Warranty</h3><button class="mx" data-x aria-label="Close">&#10005;</button></div></div><div class="mbody">' + (SHOPDATA.warrantyNote && c.some(function (it) { return it.category !== 'PC Optimization'; }) ? '<div class="war-note">' + md(SHOPDATA.warrantyNote) + '</div>' : '') + '<div class="war-list">' +
        c.map(function (it, i) {
          var w = warOf(it);
          return '<div class="war-it' + (focus && focus.product === it.product && focus.tier === it.tier ? ' on' : '') + '"><div class="war-h"><b>' + esc(it.product) + ' · ' + esc(it.tier) + '</b><span class="war-tag' + (w.none ? ' off' : '') + '">' + (w.none ? 'No warranty' : esc((w.line || '').split(' from ')[0] || 'Warranty')) + '</span></div>' +
            (w.none ? '<p>This tier has no warranty.</p>' : (w.line ? '<p class="war-line">' + esc(w.line) + '.</p>' : '') + (w.text ? '<div class="md">' + md(w.text) + '</div>' : '')) + '</div>';
        }).join('') + '</div></div><div class="mfoot"><button type="button" class="btn btn-p" data-x>Got it</button></div></div>';
      document.body.appendChild(o); document.body.classList.add('mlock');
      var on = o.querySelector('.war-it.on'); if (on) on.scrollIntoView({ block: 'nearest' });
      var shut = function () { o.remove(); document.body.classList.remove('mlock'); document.removeEventListener('keydown', k); };
      var k = function (e) { if (e.key === 'Escape') shut(); };
      document.addEventListener('keydown', k);
      o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-x]')) shut(); });
      o.querySelector('.mfoot [data-x]').focus();
    }
    function drawWarBtn() {
      var b = $('ckWar'); if (!b) return;
      b.hidden = !cGet().some(function (it) { return warOf(it); });
    }
    function drawLines(c, q) {
      drawWarBtn();
      var by = {}; if (q) q.lines.forEach(function (l) { by[key(l)] = l; });
      $('ckLines').innerHTML = c.map(function (it) {
        var l = by[key(it)];
        return '<div><span>' + esc(it.product) + ' · ' + esc(it.tier) + ' <i>×' + it.qty + '</i></span><b>' + (l ? peso(l.line) : '…') + '</b></div>';
      }).join('') || '<div class="ck-none">No items yet</div>';
    }
    function setPlace() {
      var ok = quoteOk && cGet().length && !CO_PAUSED && WHO && !BUSY;
      $('coPlace').disabled = !ok;
    }
    function drawBar() {
      var has = cGet().length && !CO_PAUSED && !$('coDone').innerHTML;
      $('ckBar').hidden = !has;
      $('ckBarTotal').textContent = $('coTotal').textContent;
      $('ckBarBtn').textContent = STEP === 1 ? 'Continue' : STEP === 2 ? 'Review order' : 'Place order';
      $('ckBarBtn').disabled = STEP === 3 ? $('coPlace').disabled : STEP === 1 ? !quoteOk : false;
    }
    $('ckBarBtn').addEventListener('click', function () { if (STEP === 1) next1(); else if (STEP === 2) $('coForm').requestSubmit(); else $('coPlace').click(); });

    // Lowers quantities that are more than the stock (it can drop while something sits in a cart).
    function clampToStock() {
      if (!SHOPDATA) return false;
      var c = cGet(), changed = false;
      c.forEach(function (l) { var r = roomFor(l.category, l.product, l.tier, c, true); if (isFinite(r) && l.qty > r) { l.qty = r; changed = true; } });
      if (changed) { cSet(c.filter(function (x) { return x.qty > 0; })); siteToast('Some items were lowered to what\'s in stock.'); }
      return changed;
    }
    function render() {
      clampToStock();
      var c = cGet(), my = ++seq;
      if (!c.length) {
        items.innerHTML = '<div class="ck-emptybox"><b>Your cart is empty</b><span>Pick a product and its tier, then come back here.</span><a class="btn btn-p" href="/shop">Browse the shop</a></div>';
        $('ckCount').textContent = ''; drawLines([], null);
        $('coSub').textContent = $('coTotal').textContent = '₱0'; $('coDiscRow').hidden = true; $('coErr').textContent = '';
        $('ckNext1').hidden = true; quoteOk = false; if (STEP !== 1) go(1); setPlace(); drawBar(); return;
      }
      $('ckNext1').hidden = false;
      drawItems(c, LASTQ); drawLines(c, LASTQ);
      post('/api/checkout/quote', { items: c, code: code, discord: WHO && WHO.reseller ? WHO.input : '' }).then(function (q) {
        if (my !== seq) return;
        LASTQ = q; drawItems(c, q); drawLines(c, q);
        quoteOk = true; $('coErr').textContent = ''; $('ckNext1').disabled = false;
        // Just came back from "Continue with Discord": go straight back to the details step.
        try { if (sessionStorage.getItem('seershop_ck_resume') && STEP === 1) { sessionStorage.removeItem('seershop_ck_resume'); setTimeout(function () { go(2); }, 0); } } catch (e) {}
        $('coSub').textContent = peso(q.subtotal); $('coTotal').textContent = peso(q.total);
        $('coDiscRow').hidden = !q.discount; $('coDisc').textContent = '−' + peso(q.discount);
        var cm = $('coCodeMsg');
        // One coupon per order: once a code is applied, the box closes until it is removed.
        document.querySelector('.ck-code').classList.toggle('has', !!q.code);
        // A code that doesn't work is taken off by itself, with the reason, so the order can go through without it.
        if (q.codeError && code) { dropCode(q.codeError); return; }
        if (codeNote && !q.code) { cm.textContent = codeNote; cm.className = 'co-msg err'; }
        else if (q.codeError) { cm.textContent = q.codeError; cm.className = 'co-msg err'; }
        else if (q.code) { cm.innerHTML = '<b>' + esc(q.code.code) + ' applied</b> <button type="button" class="co-rm" id="coCodeRm">Remove</button>'; cm.className = 'co-msg ok'; }
        else { cm.textContent = ''; cm.className = 'co-msg'; }
        if (STEP === 3) drawReview();
        setPlace(); drawBar();
      }).catch(function (e) {
        if (my !== seq) return;
        quoteOk = false; $('ckNext1').disabled = true;
        $('coSub').textContent = $('coTotal').textContent = '—'; $('coDiscRow').hidden = true;
        $('coErr').textContent = e.message;
        items.insertAdjacentHTML('beforeend', '<div class="co-msg err ck-cerr">' + esc(e.message) + '</div>');
        if (STEP !== 1) go(1); setPlace(); drawBar();
      });
    }
    items.addEventListener('click', function (e) {
      var wb = e.target.closest('[data-war]'); if (wb) { warPop(cGet()[Number(wb.dataset.war)]); return; }
      var c = cGet(), r = e.target.closest('[data-rm]');
      if (r) { c.splice(Number(r.dataset.rm), 1); cSet(c); render(); return; }
      var b = e.target.closest('[data-q]'); if (!b) return;
      var l = c[Number(b.dataset.q)]; if (!l) return;
      var want = l.qty + Number(b.dataset.d), cap = Math.min(MAXQ, roomFor(l.category, l.product, l.tier, c, true));
      if (want > cap) { siteToast(esc(stockNote(l.category, l.product, l.tier))); return; }
      l.qty = want; cSet(c.filter(function (x) { return x.qty > 0; })); render();
    });
    var codeNote = '';
    function dropCode(why) {
      var bad = code; code = ''; $('coCode').value = '';
      codeNote = bad.toUpperCase() + ': ' + String(why || "This code doesn't work.").replace(/\.?$/, '.') + ' It was removed.';
      try {
        var sv = JSON.parse(localStorage.getItem('seershop_promo_code') || 'null');
        if (sv && String(sv.code).toUpperCase() === bad.toUpperCase()) { localStorage.removeItem('seershop_promo_code'); sessionStorage.setItem('seershop_promo_off', '1'); }
      } catch (e) {}
      render();
    }
    function applyCode() { code = $('coCode').value.trim(); codeNote = ''; if (WHO) WHO.codeChecked = false; render(); }
    $('coApply').addEventListener('click', applyCode);
    $('coCode').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyCode(); } });
    document.addEventListener('click', function (e) { if (e.target.id === 'coCodeRm') { code = ''; codeNote = ''; $('coCode').value = ''; render(); } });
    $('coCode').addEventListener('input', function () { if (codeNote && $('coCode').value.trim()) { codeNote = ''; $('coCodeMsg').textContent = ''; $('coCodeMsg').className = 'co-msg'; } });

    // ----- step 2: details (checks the Discord account before the confirm step) -----
    $('coDiscord').addEventListener('input', function () { WHO = null; $('ckUserErr').textContent = ''; this.value = this.value.replace(/^@+/, ''); });
    $('coForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('coDiscord').value.trim().replace(/^@+/, ''), btn = $('ckNext2');
      if (!name) { $('ckUserErr').textContent = 'Enter your Discord username.'; $('coDiscord').focus(); return; }
      if (WHO && WHO.input === name) { go(3); return; }
      btn.disabled = true; btn.textContent = 'Checking…'; $('ckUserErr').textContent = '';
      post('/api/checkout/member', { discord: name, items: cGet(), code: code }).then(function (m) {
        WHO = { input: name, username: m.username, display: m.display, avatar: m.avatar, reseller: !!m.reseller };
        if (m.codeError && code) dropCode(m.codeError);
        // Reseller or not changes the prices: ask for a fresh quote whenever that differs from the last one.
        if (!!(LASTQ && LASTQ.reseller) !== WHO.reseller) render();
        if (WHO.reseller) siteToast('Reseller prices applied');
        go(3);
      }).catch(function (x) { $('ckUserErr').textContent = x.message; $('coDiscord').focus(); })
        .then(function () { btn.disabled = false; btn.textContent = 'Review order'; });
    });

    // ----- step 3: review and confirm -----
    function drawReview() {
      var q = LASTQ; if (!q || !WHO) return;
      var av = WHO.avatar ? '<img src="' + esc(WHO.avatar) + '" alt="">' : '<span>' + esc(WHO.username.charAt(0).toUpperCase()) + '</span>';
      var note = $('coNote').value.trim();
      $('ckRev').innerHTML =
        '<div class="ck-rb"><div class="ck-rh"><b>Items</b><button type="button" class="co-link" data-edit-step="1">Edit</button></div>' +
          q.lines.map(function (l) { return '<div class="ck-rl"><span>' + esc(l.product) + ' · ' + esc(l.tier) + '<i>' + esc(l.category) + ' · ' + l.qty + ' × ' + peso(l.unit) + (l.reseller ? ' · reseller price' : l.bulk ? ' · bulk price' : '') + '</i></span><b>' + peso(l.line) + '</b></div>'; }).join('') +
          (q.discount ? '<div class="ck-rl ck-rd"><span>Discount' + (q.code ? ' <i class="ck-tag">' + esc(q.code.code) + '</i>' : '') + '</span><b class="ck-off">−' + peso(q.discount) + '</b></div>' : '') +
          '<div class="ck-rl ck-rt"><span>Total to pay</span><b>' + peso(q.total) + '</b></div></div>' +
        '<div class="ck-rb"><div class="ck-rh"><b>Discord account</b><button type="button" class="co-link" data-edit-step="2">Change</button></div>' +
          '<div class="ck-who"><span class="ck-av">' + av + '</span><div><b>' + esc(WHO.display) + '</b><span>@' + esc(WHO.username) + '</span></div><em>' + (WHO.reseller ? 'Reseller ✓' : 'In our server ✓') + '</em></div>' +
          (note ? '<div class="ck-rnote"><span>Note</span>' + esc(note) + '</div>' : '') + '</div>';
      setPlace(); drawBar();
    }
    $('ckRev').addEventListener('click', function (e) { var b = e.target.closest('[data-edit-step]'); if (b) go(Number(b.dataset.editStep)); });
    $('coTos').addEventListener('change', function () { if (this.checked) $('coErr').textContent = ''; setPlace(); drawBar(); });

    // Final confirmation before the order is sent.
    $('coPlace').addEventListener('click', function () {
      if ($('coPlace').disabled) return;
      if (TOS && !$('coTos').checked) {
        $('coErr').textContent = 'Please tick the box to agree to the Terms of Service first.';
        var row = $('coTerms'); row.classList.remove('ck-shake'); void row.offsetWidth; row.classList.add('ck-shake');
        row.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
      }
      var q = LASTQ, n = q.lines.reduce(function (a, l) { return a + l.qty; }, 0), o = document.createElement('div'); o.className = 'movl on'; o.id = 'ckConfirm';
      o.innerHTML = '<div class="mbox cdlg ck-cdlg" role="alertdialog" aria-modal="true" aria-labelledby="ckcT" aria-describedby="ckcD"><div class="mtop"><div class="mh"><h3 id="ckcT">Place this order?</h3><button class="mx" data-x aria-label="Close">&#10005;</button></div></div>' +
        '<div class="mbody" id="ckcD"><div class="ck-clist">' +
          q.lines.map(function (l) { return '<div><span><b>' + esc(l.product) + ' · ' + esc(l.tier) + '</b><i>' + esc(l.category) + ' · ' + l.qty + ' × ' + peso(l.unit) + '</i></span><b>' + peso(l.line) + '</b></div>'; }).join('') +
          (q.discount ? '<div class="ck-cdisc"><span>Discount' + (q.code ? ' <i class="ck-tag">' + esc(q.code.code) + '</i>' : '') + '</span><b class="ck-off">−' + peso(q.discount) + '</b></div>' : '') +
          '<div class="ck-ctot"><span>Total to pay</span><b>' + peso(q.total) + '</b></div></div>' +
          '<p>' + n + (n === 1 ? ' item' : ' items') + ' for <b>@' + esc(WHO.username) + '</b>. A private ticket opens in our Discord where you pay and get your order.</p></div>' +
        '<div class="mfoot"><button type="button" class="btn btn-g" data-x>Go back</button><button type="button" class="btn btn-p" id="ckYes">Yes, place order</button></div></div>';
      document.body.appendChild(o); document.body.classList.add('mlock'); $('ckYes').focus();
      var shut = function () { o.remove(); document.body.classList.remove('mlock'); document.removeEventListener('keydown', esc1); };
      var esc1 = function (e) { if (e.key === 'Escape') shut(); };
      document.addEventListener('keydown', esc1);
      o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-x]')) shut(); });
      $('ckYes').addEventListener('click', function () { shut(); place(); });
    });
    function place() {
      BUSY = true; setPlace(); drawBar(); $('coErr').textContent = '';
      var btn = $('coPlace'); btn.textContent = 'Placing order…';
      post('/api/checkout', { items: cGet(), code: code, discord: WHO.input, note: $('coNote').value, website: $('coWeb').value, tos: !!TOS && $('coTos').checked, ref: seerRef() }).then(function (r) {
        var q = LASTQ || { lines: [], discount: 0 };
        var rows = [['Order', r.ref]].concat(q.lines.map(function (l) { return [l.product + ' · ' + l.tier, l.qty + ' × ' + peso(l.unit)]; }))
          .concat(q.discount ? [['Discount', '−' + peso(q.discount)]] : []).concat([['Total to pay', peso(r.total)]]);
        var table = '<div class="cc-t">' + rows.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div>';
        var ticketBtn = '<a class="btn btn-p" href="' + esc(r.ticketUrl) + '" target="_blank" rel="noopener">Open my ticket</a>';
        cSet([]); $('coGrid').hidden = true; $('coPaused').hidden = true; $('ckBar').hidden = true;
        var d = $('coDone'); d.hidden = false;
        d.innerHTML = '<div class="done-h"><span class="done-ic" aria-hidden="true">' + check + '</span><div><h2>Order placed</h2><p>Your private ticket is open in our Discord.</p></div></div>' + table +
          '<ol class="steps-ol"><li>Open your private ticket in our Discord.</li><li>Pay with the details staff send you.</li><li>Get your order in the same ticket.</li><li>Leave a vouch. It gives you the Customer role, which lets you join exclusive giveaways.</li></ol>' +
          '<div class="done-acts">' + ticketBtn + (r.ref ? '<a class="btn btn-g" href="/track?id=' + encodeURIComponent(r.ref) + '">Track this order</a>' : '') + '<a class="btn btn-g" href="/shop">Continue shopping</a></div>';
        scrollTo({ top: 0, behavior: 'smooth' });
        var o = document.createElement('div'); o.className = 'movl on'; o.id = 'doneOvl';
        o.innerHTML = '<div class="mbox cdlg" role="dialog" aria-modal="true" aria-labelledby="doneT"><div class="mtop"><div class="mh"><h3 id="doneT">Order placed</h3><button class="mx" id="doneX" aria-label="Close">&#10005;</button></div></div><div class="mbody">' + table +
          '</div><div class="mfoot">' + ticketBtn + '</div></div>';
        document.body.appendChild(o); document.body.classList.add('mlock');
        var shut = function () { o.remove(); document.body.classList.remove('mlock'); };
        $('doneX').addEventListener('click', shut); o.addEventListener('click', function (e) { if (e.target === o) shut(); });
      }).catch(function (x) {
        BUSY = false; btn.textContent = 'Place order';
        // The code stopped working while they were checking out: take it off, show the new total, let them place again.
        if (code && /code/i.test(x.message || '')) { dropCode(x.message); go(1); $('coErr').textContent = ''; siteToast('Your code was removed. Check the new total, then place your order.'); return; }
        $('coErr').textContent = x.message; setPlace(); drawBar();
      });
    }

    loadShop().then(function (api) {
      render();
      TOS = (api && api.tos) || '';
      if ($('coTosBody')) $('coTosBody').innerHTML = md(TOS);
      $('coTerms').hidden = !TOS;
      if (!api || !api.checkout) { CO_PAUSED = true; $('coPaused').hidden = false; $('coGrid').hidden = true; }
      setPlace(); drawBar();
    });
    if ($('ckWar')) $('ckWar').addEventListener('click', function () { warPop(null); });
    $('coTosOpen').addEventListener('click', function () { $('tosOvl').classList.add('on'); $('tosClose').focus(); });
    $('tosClose').addEventListener('click', function () { $('tosOvl').classList.remove('on'); });
    $('tosOvl').addEventListener('click', function (e) { if (e.target.id === 'tosOvl') $('tosOvl').classList.remove('on'); });
    go(1); render();
  })();
  /* ---------- faster page changes: fetch the next page as soon as a link is pointed at or touched ---------- */
  (function () {
    if (window.EDITING || /[?&]edit=1/.test(location.search)) return;
    var done = {};
    function warm(e) {
      var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
      if (u.origin !== location.origin || /^\/(vault|api)/.test(u.pathname) || u.pathname === location.pathname) return;
      if (done[u.pathname]) return; done[u.pathname] = 1;
      var l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname; document.head.appendChild(l);
    }
    document.addEventListener('pointerover', warm, { passive: true });
    document.addEventListener('touchstart', warm, { passive: true });
    document.addEventListener('focusin', warm);
  })();
})();

/* ---------- FAQ: "Still have a question?" sends it to a private Inquiries ticket in Discord ---------- */
(function () {
  var f = document.getElementById('askForm'); if (!f) return;
  var openBtn = document.getElementById('askOpen'), view = document.getElementById('askView');
  // The form stays hidden until "Ask a question" is pressed (or the visitor comes from Discord's Question button, /faq#ask).
  function openForm(scroll) {
    f.hidden = false; openBtn.hidden = true; openBtn.setAttribute('aria-expanded', 'true');
    if (scroll) document.getElementById('ask').scrollIntoView({ block: 'start', behavior: 'smooth' });
    setTimeout(function () { try { document.getElementById('askSubject').focus({ preventScroll: true }); } catch (e) {} }, scroll ? 350 : 0);
  }
  var closeX = document.getElementById('askClose'), cancel = document.getElementById('askCancel');
  function closeForm() {
    f.hidden = true; openBtn.hidden = false; openBtn.setAttribute('aria-expanded', 'false'); if (closeX) closeX.hidden = true;
    var m = document.getElementById('askMsg'); if (m) { m.className = 'ask-msg'; m.textContent = ''; }
    try { openBtn.focus({ preventScroll: true }); } catch (e) {}
  }
  var _open = openForm; openForm = function (scroll) { _open(scroll); if (closeX) closeX.hidden = false; };
  if (closeX) closeX.addEventListener('click', closeForm);
  if (cancel) cancel.addEventListener('click', closeForm);
  f.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeForm(); });
  openBtn.addEventListener('click', function () { openForm(false); });
  if (location.hash === '#ask') setTimeout(function () { openForm(true); }, 250);
  var msg = document.getElementById('askMsg'), btn = document.getElementById('askSend');
  var val = function (id) { return (document.getElementById(id).value || '').trim(); };
  var say = function (t, ok, html) { msg.className = 'ask-msg ' + (ok ? 'ok' : 'err'); if (html) msg.innerHTML = t; else msg.textContent = t; };
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (val('askWeb')) return;
    var subject = val('askSubject'), question = val('askQ'), discord = val('askUser').replace(/^@+/, '');
    if (!subject) return say('Add a subject.'), document.getElementById('askSubject').focus();
    if (question.length < 5) return say('Write your question.'), document.getElementById('askQ').focus();
    if (!discord) return say('Enter your Discord username.'), document.getElementById('askUser').focus();
    btn.disabled = true; btn.textContent = 'Sending…'; say('', true); view.hidden = true;
    fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subject: subject, question: question, discord: discord }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (x) {
        btn.disabled = false; btn.textContent = 'Send question';
        if (!x.ok) return say(x.d.error || 'Something went wrong. Please try again, or ask on Discord.');
        say(x.d.existing ? 'Added to your open question ticket in our Discord.' : 'Sent! Your private ticket is open in our Discord.', true);
        if (x.d.url) { view.href = x.d.url; view.hidden = false; }
        document.getElementById('askQ').value = ''; document.getElementById('askSubject').value = '';
      }, function () { btn.disabled = false; btn.textContent = 'Send question'; say('Couldn\'t reach the shop. Check your connection and try again.'); });
  });
})();


/* ---------- "Continue with Discord": website forms use the customer's own Discord account ----------
   When login is on (Vault → Bot check), the username box is replaced by a Discord login button,
   so nobody can open orders, questions or applications in someone else's name. */
(function () {
  var inputs = ['coDiscord', 'askUser', 'rslUser'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if (!inputs.length) return;
  var DRAFT = 'seershop_login_draft', ME = null;
  var DC = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A18 18 0 0 0 15.8 3l-.3.6a16 16 0 0 1 4 1.4 17 17 0 0 0-14.9 0 16 16 0 0 1 4-1.4L8.2 3a18 18 0 0 0-4.5 1.4A18.4 18.4 0 0 0 .6 17a18 18 0 0 0 5.5 2.8l.6-1a12 12 0 0 1-1.9-.9l.5-.3a13 13 0 0 0 11.4 0l.5.3a12 12 0 0 1-1.9.9l.6 1A18 18 0 0 0 23.4 17a18.4 18.4 0 0 0-3.1-12.6ZM8.3 14.3c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Zm7.4 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Z"/></svg>';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var why = (new URLSearchParams(location.search)).get('login');
  var whyText = why === 'cancelled' ? 'Discord login was cancelled. Press Continue with Discord to try again.' : why ? "Discord login didn't finish. Please try again." : '';
  if (why) { var u = new URL(location.href); u.searchParams.delete('login'); history.replaceState(null, '', u.pathname + u.search + u.hash); }

  function saveDraft(inp) {
    var form = inp.closest('form'), f = {};
    if (form) form.querySelectorAll('input[id],textarea[id]').forEach(function (el) { if (el.type !== 'hidden' && el.id !== inp.id && el.value) f[el.id] = el.value; });
    try { sessionStorage.setItem(DRAFT, JSON.stringify({ path: location.pathname, f: f })); if (inp.id === 'coDiscord') sessionStorage.setItem('seershop_ck_resume', '1'); } catch (e) {}
  }
  function restoreDraft() {
    var d = null; try { d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); sessionStorage.removeItem(DRAFT); } catch (e) {}
    if (!d || d.path !== location.pathname) return;
    Object.keys(d.f || {}).forEach(function (id) { var el = document.getElementById(id); if (el && !el.value) el.value = d.f[id]; });
  }
  function start(inp) {
    saveDraft(inp);
    if (typeof window.seerPreviewLogin === 'function') { window.seerPreviewLogin(); return load(); } // preview only
    var hash = inp.id === 'askUser' ? '#ask' : '';
    seerNav('/api/auth/discord?next=' + encodeURIComponent(location.pathname + hash));
  }
  function draw(inp) {
    var box = inp._dlog, u = ME && ME.user;
    if (u) {
      var av = u.avatar ? '<img src="' + esc(u.avatar) + '" alt="">' : '<span>' + esc((u.username || '?').charAt(0).toUpperCase()) + '</span>';
      box.innerHTML = '<label class="ck-l">Discord account</label><div class="dlog-who"><span class="ck-av">' + av + '</span><div><b>' + esc(u.display || u.username) + '</b><span>@' + esc(u.username) + '</span></div><button type="button" class="co-link" data-dlog-out>Log out</button></div>' +
        '<div class="ck-hint">Logged in with Discord. Anything you send here is linked to this account only.</div>';
      if (inp.value !== u.username) { inp.value = u.username; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    } else {
      box.innerHTML = '<label class="ck-l">Discord account</label><button type="button" class="btn dlog-btn" data-dlog-in>' + DC + 'Continue with Discord</button>' +
        '<div class="ck-hint">You come straight back here. We only see your username and picture, and it stops anyone using your name. You must be in our <a class="accent" href="https://discord.gg/zyQ7qDM5mC" target="_blank" rel="noopener">Discord server</a>.</div>' +
        (whyText ? '<div class="co-msg err">' + esc(whyText) + '</div>' : '');
      if (inp.value) { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    }
  }
  function setup(inp) {
    if (inp._dlog) return draw(inp);
    var wrap = inp.closest('.ck-at') || inp, lab = document.querySelector('label[for="' + inp.id + '"]'), hint = wrap.nextElementSibling;
    [lab, wrap, hint && hint.classList.contains('ck-hint') ? hint : null].forEach(function (el) { if (el) { el.hidden = true; el.style.display = 'none'; } });
    // Also hide the old "your username, not your display name" tip wherever it sits in the form.
    var form = inp.closest('form'); if (form) form.querySelectorAll('.ck-hint').forEach(function (h) { if (/display name/i.test(h.textContent)) { h.hidden = true; h.style.display = 'none'; } });
    inp.required = false;
    var box = document.createElement('div'); box.className = 'dlog'; wrap.parentNode.insertBefore(box, wrap.nextSibling); inp._dlog = box;
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-dlog-in]')) start(inp);
      if (e.target.closest('[data-dlog-out]')) fetch('/api/auth/logout', { method: 'POST' }).then(function () { whyText = ''; load(); });
    });
    draw(inp);
  }
  // Forms say "Continue with Discord first" instead of "Enter your username".
  document.addEventListener('submit', function (e) {
    if (!ME || !ME.login || (ME.user)) return;
    var inp = inputs.filter(function (i) { return e.target.contains(i); })[0]; if (!inp) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var b = inp._dlog && inp._dlog.querySelector('[data-dlog-in]');
    if (b) { b.classList.remove('ck-shake'); void b.offsetWidth; b.classList.add('ck-shake'); b.focus(); }
  }, true);
  function load() {
    return fetch('/api/me', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (me) {
      ME = me; if (!me || !me.login) return;
      inputs.forEach(setup);
    }).catch(function () {});
  }
  restoreDraft();
  load();
})();


/* ---------- Referral links: ?ref=CODE is remembered for 30 days and sent with the first order ---------- */
(function () {
  var q = new URLSearchParams(location.search), r = (q.get('ref') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (!r) return;
  try { localStorage.setItem('seershop_ref', JSON.stringify({ code: r, until: Date.now() + 30 * 864e5 })); } catch (e) {}
  q.delete('ref'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  var t = document.createElement('div'); t.className = 'ref-toast'; t.innerHTML = '<b>🎁 You were invited!</b><span>After your first order is delivered, you and your friend both get a discount code.</span>';
  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(t); setTimeout(function () { t.classList.add('on'); }, 400); setTimeout(function () { t.classList.remove('on'); }, 7000); });
  if (document.readyState !== 'loading') { document.body.appendChild(t); setTimeout(function () { t.classList.add('on'); }, 400); setTimeout(function () { t.classList.remove('on'); }, 7000); }
})();
function seerRef() { try { var r = JSON.parse(localStorage.getItem('seershop_ref') || 'null'); return r && r.until > Date.now() ? r.code : ''; } catch (e) { return ''; } }

/* ---------- My account (/account) and the account button in the top bar ----------
   Shown only when "Continue with Discord" is on. Customers see their own orders,
   purchases (with Transaction IDs and vouch status), tickets and reward codes. */
(function () {
  var PREVIEW = typeof window.seerPreviewLogin === 'function';
  var DC = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A18 18 0 0 0 15.8 3l-.3.6a16 16 0 0 1 4 1.4 17 17 0 0 0-14.9 0 16 16 0 0 1 4-1.4L8.2 3a18 18 0 0 0-4.5 1.4A18.4 18.4 0 0 0 .6 17a18 18 0 0 0 5.5 2.8l.6-1a12 12 0 0 1-1.9-.9l.5-.3a13 13 0 0 0 11.4 0l.5.3a12 12 0 0 1-1.9.9l.6 1A18 18 0 0 0 23.4 17a18.4 18.4 0 0 0-3.1-12.6ZM8.3 14.3c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Zm7.4 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Z"/></svg>';
  var USER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function peso(n) { return '₱' + Number(n || 0).toLocaleString('en-PH', { maximumFractionDigits: 2 }); }
  function login(next) {
    if (PREVIEW) { window.seerPreviewLogin(); location.reload(); return; }
    seerNav('/api/auth/discord?next=' + encodeURIComponent(next || location.pathname));
  }
  var meSaved = null; try { meSaved = JSON.parse(sessionStorage.getItem('seershop_me') || 'null'); } catch (e) {}
  var me = fetch('/api/me', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (m) { try { sessionStorage.setItem('seershop_me', JSON.stringify(m)); } catch (e) {} return m; }).catch(function () { return null; });

  // Top bar: a round account button right after the cart. Logged out it logs in; logged in it shows your picture and a menu.
  function topBar(m) {
    var icons = document.querySelector('.nav-icons'); if (!icons) return;
    var old = icons.querySelector('.acwrap'); if (old) old.remove();
    if (!m || !m.login) return;
    var here = document.body.dataset.page === 'account', u = m.user;
    var wrap = document.createElement('div'); wrap.className = 'acwrap';
    var av = !u ? USER : u.avatar ? '<img src="' + esc(u.avatar) + '" alt="">' : '<span class="acini">' + esc(u.username.charAt(0).toUpperCase()) + '</span>';
    wrap.innerHTML = '<button type="button" class="iconbtn acbtn' + (here ? ' on' : '') + (u ? '' : ' out') + '" aria-haspopup="' + (u ? 'true' : 'false') + '" aria-expanded="false" aria-label="' + (u ? 'Account menu (@' + esc(u.username) + ')' : 'Log in with Discord') + '" title="' + (u ? 'My account' : 'Log in with Discord') + '">' + av + '</button>' +
      (u ? '<div class="acmenu" role="menu" hidden><div class="acm-who"><b>' + esc(u.display || u.username) + '</b><span>@' + esc(u.username) + '</span></div>' +
        '<a role="menuitem" href="/account#orders">My orders</a><a role="menuitem" href="/account#purchases">Purchases &amp; warranty</a><a role="menuitem" href="/account#tickets">My tickets</a><a role="menuitem" href="/account#rewards">Reward codes</a>' +
        '<button type="button" role="menuitem" data-acm-out>Log out</button></div>' : '');
    var btn = wrap.querySelector('.acbtn'), menu = wrap.querySelector('.acmenu');
    var shut = function () { if (menu) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); } };
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!u) return login(location.pathname === '/' || here ? '/account' : location.pathname);
      var open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    });
    if (menu) {
      document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) shut(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
      menu.addEventListener('click', function (e) {
        if (e.target.closest('[data-acm-out]')) fetch('/api/auth/logout', { method: 'POST' }).then(function () { try { sessionStorage.removeItem('seershop_me'); } catch (x) {} seerNav('/'); });
        var a = e.target.closest('a'); if (a && here) { e.preventDefault(); shut(); location.hash = a.getAttribute('href').split('#')[1]; }
      });
    }
    var cart = icons.querySelector('#cartLink');
    if (cart && cart.parentNode === icons) icons.insertBefore(wrap, cart.nextSibling); else icons.appendChild(wrap);
    var nl = document.getElementById('navLinks');
    if (nl) { var x = nl.querySelector('.nav-acc'); if (!x) { x = document.createElement('a'); x.className = 'nav-acc'; x.href = '/account'; nl.appendChild(x); x.addEventListener('click', function (e) { if (!(window.__me && window.__me.user)) { e.preventDefault(); login('/account'); } }); } x.textContent = u ? 'My account' : 'Log in with Discord'; x.classList.toggle('active', here); }
  }
  var drawn = '';
  function drawTop(m) { var k = JSON.stringify(m); if (k === drawn) return; drawn = k; window.__me = m; topBar(m); }
  if (meSaved) drawTop(meSaved);
  me.then(drawTop);

  var out = document.getElementById('acOut'); if (!out) return;
  var A = null, TAB = (location.hash || '').replace('#', '') || 'orders';
  var ST = { pending: ['Pending', 'due'], waiting: ['Pending', 'due'], delivered: ['Delivered', 'ok'], cancelled: ['Cancelled', 'off'], refunded: ['Refunded', 'off'] };
  // Keys are hidden until shown, and copy with one tap.
  function keyList(keys) {
    if (!keys || !keys.length) return '';
    return '<div class="ac-keys"><div class="ac-keysh"><span>' + (keys.length > 1 ? keys.length + ' keys' : 'Your key') + '</span><button type="button" class="ac-kshow" data-kshow>Show</button>' +
      '<button type="button" class="ac-kshow" data-copy="' + esc(keys.join('\n')) + '">Copy' + (keys.length > 1 ? ' all' : '') + '</button></div>' +
      keys.map(function (k) { return '<code class="ac-key">' + esc(k) + '</code>'; }).join('') + '</div>';
  }
  // Concern opens a warranty ticket; it only works while the purchase is under warranty.
  function concernBtn(dls) {
    var live = dls.filter(function (d) { return d.warranty && d.warranty.state === 'active'; })[0];
    if (live) return '<button type="button" class="btn btn-g btn-sm" data-report="' + esc(live.ref) + '">Concern</button>';
    var why = !dls.length ? 'Available once your order is delivered' : dls.some(function (d) { return d.warranty && d.warranty.state === 'ended'; }) ? 'The warranty for this order has ended' : 'This order has no warranty';
    return '<button type="button" class="btn btn-g btn-sm" disabled title="' + esc(why) + '" aria-label="Concern (' + esc(why) + ')">Concern</button>';
  }
  var CODE = { ready: ['Ready to use', 'ok'], used: ['Used', 'off'], expired: ['Expired', 'off'], off: ['Turned off', 'off'] };
  function chip(pair) { return '<span class="ac-chip ' + pair[1] + '">' + esc(pair[0]) + '</span>'; }
  function empty(text, cta) { return '<div class="ac-empty"><p>' + text + '</p>' + (cta || '') + '</div>'; }
  var shopBtn = '<a class="btn btn-p" href="/shop">Browse the shop</a>';
  var tabs = {
    orders: function () {
      if (!A.orders.length) return empty('No website orders yet.', shopBtn);
      return A.orders.map(function (o) {
        var dls = A.deliveries.filter(function (d) { return d.order === o.ref; });
        var st = ST[o.status] || [o.status, ''];
        if (o.status === 'pending' && o.done && o.items.length > 1) st = ['Pending · ' + o.done + ' of ' + o.items.length + ' delivered', 'due'];
        return '<article class="ac-card"><div class="ac-ch"><div><b class="ac-ref">Order ' + esc(o.ref) + '</b><small>' + esc(o.placed) + '</small></div>' + chip(st) + '</div>' +
          '<div class="ac-items">' + o.items.map(function (l) {
            var mine = dls.filter(function (d) { return d.product === l.product && d.tier === l.tier; });
            return '<div><span>' + esc(l.product) + ' · ' + esc(l.tier) + '</span><span>× ' + esc(l.qty) + (l.delivered ? ' <i class="ac-tick">✓</i>' : '') + '</span></div>' +
              keyList([].concat.apply([], mine.map(function (d) { return d.keys || []; })));
          }).join('') + '</div>' +
          '<div class="ac-cf"><span>' + (o.discount ? 'Saved ' + peso(o.discount) + (o.code ? ' with <code>' + esc(o.code) + '</code>' : '') : '') + '</span><b>' + peso(o.total) + '</b></div>' +
          '<div class="ac-acts">' + (o.ticket ? '<a class="btn btn-p btn-sm" href="' + esc(o.ticket) + '" target="_blank" rel="noopener">' + DC + 'Open my ticket</a>' : '') + (o.status === 'cancelled' || o.status === 'refunded' ? '' : concernBtn(dls)) +
          (o.items.some(function (l) { return l.category; }) ? '<button type="button" class="btn btn-g btn-sm" data-again="' + esc(JSON.stringify(o.items.filter(function (l) { return l.category; }).map(function (l) { return [l.category, l.product, l.tier, l.qty]; }))) + '">Buy again</button>' : '') + '</div></article>';
      }).join('');
    },
    purchases: function () {
      if (!A.deliveries.length) return empty('Nothing delivered yet. Your keys and accounts show here once staff deliver them in your ticket.', shopBtn);
      return '<div class="ac-list">' + A.deliveries.map(function (d) {
        var v = d.vouched ? ['Vouched' + (d.stars ? ' ' + '★'.repeat(d.stars) : ''), 'ok'] : ['Not vouched yet', 'off'];
        var w = d.warranty || {}, wc = { active: ['Warranty until ' + (w.until || ''), 'ok'], ended: ['Warranty ended', 'off'], none: ['No warranty', 'off'] }[w.state];
        var name = d.product ? d.product + (d.tier ? ' · ' + d.tier : '') : d.item;
        return '<div class="ac-row ac-buy" data-ref="' + esc(d.ref) + '"><div><b>' + esc(name) + (d.qty > 1 ? ' × ' + d.qty : '') + '</b><small>Transaction ID <button type="button" class="ac-copy" data-copy="' + esc(d.ref) + '" title="Copy">' + esc(d.ref) + '</button> · ' + esc(d.at) + '</small>' +
          '<div class="ac-badges">' + (d.noVouch && !d.vouched ? '' : chip(v)) + (wc ? '<span class="ac-chip ' + wc[1] + '" title="' + esc(w.why || '') + '">' + esc(wc[0]) + '</span>' : '') + '</div>' + keyList(d.keys) + '</div>' +
          '<div class="ac-acts">' + concernBtn([d]) +
          (d.category && d.product && d.tier ? '<button type="button" class="btn btn-p btn-sm" data-again="' + esc(JSON.stringify([[d.category, d.product, d.tier, 1]])) + '">Buy again</button>' : '') + '</div></div>';
      }).join('') + '</div><p class="ac-note">Something stopped working? Press Concern while it\'s under warranty.</p>';
    },
    tickets: function () {
      if (!A.tickets.length) return empty('No tickets yet.', '<a class="btn btn-g" href="/faq#ask">Ask a question</a>');
      return '<div class="ac-list">' + A.tickets.map(function (t) {
        var os = t.orderStatus ? ' ' + chip({ pending: ['Pending', 'due'], delivered: ['Delivered', 'ok'], cancelled: ['Cancelled', 'off'] }[t.orderStatus]) : '';
        return '<div class="ac-row"><div><b><span class="ac-kind">' + esc(t.kindName) + '</span>' + esc(t.subject || (t.orderRef ? 'Order ' + t.orderRef : 'Ticket')) + os + '</b><small>Opened ' + esc(t.opened) + (t.closed ? ' · closed ' + esc(t.closed) : '') + '</small></div>' +
          (t.url ? '<a class="btn btn-p btn-sm" href="' + esc(t.url) + '" target="_blank" rel="noopener">Open</a>' : chip(t.status === 'open' ? ['Open', 'due'] : ['Closed', 'off'])) + '</div>';
      }).join('') + '</div>';
    },
    points: function () {
      var P = A.points;
      return '<div class="ac-pts"><div class="ac-ptsb"><small>Your points</small><b>' + P.balance.toLocaleString() + '</b><span>' + P.earned.toLocaleString() + ' earned · ' + P.spent.toLocaleString() + ' used</span></div>' +
        '<div class="ac-ptsh"><b>How to earn</b><span>' + esc(P.perHundred) + ' point' + (P.perHundred == 1 ? '' : 's') + ' for every ₱100 you spend</span>' + (P.vouch ? '<span>' + esc(P.vouch) + ' points for every vouch</span>' : '') + '<small>Points arrive once your order is delivered.</small></div></div>' +
        '<h3 class="ac-h3">Swap points for a code</h3><div class="ac-swap">' + P.rewards.map(function (r) {
          var can = P.balance >= r.points, pct = Math.min(100, Math.round(P.balance / r.points * 100));
          return '<div class="ac-sw' + (can ? ' can' : '') + '"><b>' + esc(r.label) + '</b><span>' + r.points.toLocaleString() + ' points</span><div class="ac-bar"><i style="width:' + pct + '%"></i></div>' +
            (can ? '<button type="button" class="btn btn-p btn-sm" data-redeem="' + r.i + '" data-pts="' + r.points + '" data-lbl="' + esc(r.label) + '">Swap</button>' : '<small>' + (r.points - P.balance).toLocaleString() + ' more to go</small>') + '</div>';
        }).join('') + '</div>' +
        (P.history.length ? '<h3 class="ac-h3">Swapped</h3><div class="ac-list">' + P.history.map(function (h) { return '<div class="ac-row"><div><b><button type="button" class="ac-copy" data-copy="' + esc(h.code) + '">' + esc(h.code) + '</button></b><small>' + esc(h.at) + '</small></div><span class="ac-chip off">−' + h.points + ' points</span></div>'; }).join('') + '</div>' : '');
    },
    invite: function () {
      var R = A.referral;
      return '<div class="ac-inv"><div class="ac-invh"><b>Invite friends, both get a reward</b><p>Share your link. When a friend\'s <b>first order</b> is delivered, you get <b>' + esc(R.you) + '</b> and they get <b>' + esc(R.friend) + '</b>.</p></div>' +
        '<div class="ac-link"><input readonly value="' + esc(R.link) + '" aria-label="Your invite link"><button type="button" class="btn btn-p btn-sm" data-copy="' + esc(R.link) + '">Copy link</button></div>' +
        '<div class="ac-share"><a class="btn btn-g btn-sm" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(R.link) + '">Share on Facebook</a><a class="btn btn-g btn-sm" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?url=' + encodeURIComponent(R.link) + '">Share on X</a></div></div>' +
        '<h3 class="ac-h3">Friends you invited</h3>' + (R.friends.length ? '<div class="ac-list">' + R.friends.map(function (f, i) { return '<div class="ac-row"><div><b>Friend ' + (R.friends.length - i) + '</b><small>Joined ' + esc(f.at) + '</small></div>' + chip(f.done ? ['Reward sent ✓', 'ok'] : ['Waiting for their first delivery', 'due']) + '</div>'; }).join('') + '</div>' : empty('No one yet. Send your link to a friend!'));
    },
    rewards: function () {
      if (!A.codes.length) return empty('No reward codes yet. You get one for boosting our server.');
      return '<div class="ac-list">' + A.codes.map(function (c) {
        return '<div class="ac-row"><div><b><button type="button" class="ac-copy big" data-copy="' + esc(c.code) + '" title="Copy">' + esc(c.code) + '</button></b><small>' + esc(c.label) + (c.expires ? ' · until ' + esc(c.expires) : '') + '</small></div>' +
          (c.status === 'ready' ? '<button type="button" class="btn btn-p btn-sm" data-use="' + esc(c.code) + '">Use at checkout</button>' : chip(CODE[c.status] || [c.status, 'off'])) + '</div>';
      }).join('') + '</div>';
    }
  };
  function draw() {
    var u = A.user, s = A.stats;
    var av = u.avatar ? '<img src="' + esc(u.avatar) + '" alt="">' : '<span>' + esc(u.username.charAt(0).toUpperCase()) + '</span>';
    var T = [['orders', 'Orders', A.orders.length], ['purchases', 'Purchases', A.deliveries.length], ['tickets', 'Tickets', A.tickets.length], ['rewards', 'Rewards', s.codesReady]];
    if (A.points && A.points.on) T.push(['points', 'Points', A.points.balance]);
    if (A.referral && A.referral.on) T.push(['invite', 'Invite friends', 0]);
    if (!tabs[TAB] || (TAB === 'points' && !(A.points && A.points.on)) || (TAB === 'invite' && !(A.referral && A.referral.on))) TAB = 'orders';
    out.innerHTML =
      '<div class="ac-head"><span class="ac-av">' + av + '</span><div class="ac-who"><b>' + esc(u.display || u.username) + '</b><span>@' + esc(u.username) + '</span>' +
        '<div class="ac-badges">' + (A.reseller ? '<span class="ac-chip ok">Reseller prices</span>' : '') + (A.inServer ? '' : '<a class="ac-chip due" href="https://discord.gg/zyQ7qDM5mC" target="_blank" rel="noopener">Join our Discord to order</a>') + '</div></div>' +
        '<button type="button" class="btn btn-g btn-sm" id="acOut2">Log out</button></div>' +
      '<div class="ac-stats">' +
        [['Spent', peso(s.spent)], ['Purchases', s.purchases], ['Pending orders', s.openOrders], A.points && A.points.on ? ['Points', A.points.balance.toLocaleString()] : ['Open tickets', s.openTickets]].map(function (x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
      '<div class="ac-tabs-w"><button type="button" class="ac-arr l" data-tabs-go="-1" aria-label="Previous tabs" tabindex="-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m15 6-6 6 6 6"/></svg></button>' +
      '<div class="ac-tabs" role="tablist">' + T.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (TAB === t[0]) + '" data-tab="' + t[0] + '">' + t[1] + (t[2] ? ' <i>' + t[2] + '</i>' : '') + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="ac-arr r" data-tabs-go="1" aria-label="More tabs" tabindex="-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m9 6 6 6-6 6"/></svg></button></div>' +
      '<div class="ac-panel" role="tabpanel">' + tabs[TAB]() + '</div>';
    tabSlider();
  }
  // Tabs slide sideways: swipe/scroll, or the arrows when there are more tabs than fit. The spot is kept between redraws.
  var tabX = 0;
  function tabSlider() {
    var w = out.querySelector('.ac-tabs-w'); if (!w) return;
    var bar = w.querySelector('.ac-tabs'), on = bar.querySelector('[aria-selected="true"]');
    bar.scrollLeft = tabX;
    var edges = function () {
      var max = bar.scrollWidth - bar.clientWidth;
      w.classList.toggle('can-l', bar.scrollLeft > 4); w.classList.toggle('can-r', bar.scrollLeft < max - 4);
      tabX = bar.scrollLeft;
    };
    if (on) { var a = on.offsetLeft - 36, b = on.offsetLeft + on.offsetWidth - bar.clientWidth + 36; if (bar.scrollLeft > a) bar.scrollLeft = Math.max(0, a); else if (bar.scrollLeft < b) bar.scrollLeft = b; }
    edges();
    bar.addEventListener('scroll', edges, { passive: true });
    if (!tabSlider.rs) { tabSlider.rs = 1; window.addEventListener('resize', function () { var x = out.querySelector('.ac-tabs-w'); if (x) tabSlider(); }); }
  }
  out.addEventListener('click', function (e) {
    var go = e.target.closest('[data-tabs-go]');
    if (go) { var bar = out.querySelector('.ac-tabs'); bar.scrollBy({ left: Number(go.dataset.tabsGo) * Math.max(160, bar.clientWidth * 0.7), behavior: 'smooth' }); return; }
    var t = e.target.closest('[data-tab]'); if (t) { TAB = t.dataset.tab; history.replaceState(null, '', '#' + TAB); draw(); return; }
    var c = e.target.closest('[data-copy]');
    if (c) { (navigator.clipboard ? navigator.clipboard.writeText(c.dataset.copy) : Promise.reject()).then(function () { c.classList.add('done'); setTimeout(function () { c.classList.remove('done'); }, 1200); }, function () {}); return; }
    var rd = e.target.closest('[data-redeem]');
    if (rd) {
      if (rd.dataset.sure !== '1') { rd.dataset.sure = '1'; rd.textContent = 'Use ' + rd.dataset.pts + ' points?'; rd.classList.add('ask'); setTimeout(function () { if (rd.isConnected) { rd.dataset.sure = ''; rd.textContent = 'Swap'; rd.classList.remove('ask'); } }, 4000); return; }
      rd.disabled = true; rd.textContent = 'Swapping…';
      fetch('/api/points/redeem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ i: Number(rd.dataset.redeem) }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (x) {
          if (!x.ok) { rd.disabled = false; rd.textContent = 'Swap'; rd.dataset.sure = ''; rd.insertAdjacentHTML('afterend', '<small class="ac-err">' + esc(x.d.error || 'Something went wrong.') + '</small>'); return; }
          var card = rd.closest('.ac-sw'); card.classList.add('got');
          card.innerHTML = '<b>Your code</b><span class="wh-code"><b>' + esc(x.d.code) + '</b><button type="button" class="wh-copy" data-copy="' + esc(x.d.code) + '">Copy</button></span><small>' + esc(x.d.label) + (x.d.expires ? ' · use it by ' + esc(x.d.expires) : '') + '</small><button type="button" class="btn btn-p btn-sm" data-use="' + esc(x.d.code) + '">Use at checkout</button>';
          setTimeout(function () { fetch('/api/account', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { if (d && d.user) { A = d; } }); }, 300);
        });
      return;
    }
    var ag = e.target.closest('[data-again]');
    if (ag) {
      var add = []; try { add = JSON.parse(ag.dataset.again); } catch (x) {}
      var cart = []; try { cart = JSON.parse(localStorage.getItem('seershop_cart') || '[]') || []; } catch (x) {}
      // An older order could mix both; the other products are added and PC Optimization is left out.
      if (add.some(function (l) { return l[0] !== OPTI; })) add = add.filter(function (l) { return l[0] !== OPTI; });
      if (add.length && cartClash(add[0][0], cart)) {
        if (add.length === 1) { seerNav(buyUrl(add[0][0], add[0][1], add[0][2])); return; }
        siteToast('PC Optimization is a separate order. <a href="/checkout">Finish or clear your cart first</a>'); return;
      }
      add.forEach(function (l) { var hit = cart.filter(function (c) { return c.category === l[0] && c.product === l[1] && c.tier === l[2]; })[0]; if (hit) hit.qty = Math.min(50, hit.qty + (l[3] || 1)); else cart.push({ category: l[0], product: l[1], tier: l[2], qty: l[3] || 1 }); });
      try { localStorage.setItem('seershop_cart', JSON.stringify(cart)); } catch (x) {}
      seerNav('/checkout'); return;
    }
    var ks = e.target.closest('[data-kshow]');
    if (ks) { var kb = ks.closest('.ac-keys'), on = kb.classList.toggle('shown'); ks.textContent = on ? 'Hide' : 'Show'; return; }
    var rp = e.target.closest('[data-report]');
    if (rp) {
      var row = rp.closest('.ac-row, .ac-card'), open = row.nextElementSibling && row.nextElementSibling.classList.contains('ac-claim');
      out.querySelectorAll('.ac-claim').forEach(function (x) { x.remove(); });
      if (open) return;
      var f = document.createElement('form'); f.className = 'ac-claim'; f.noValidate = true;
      f.innerHTML = '<label class="ck-l" for="acProb">What\'s wrong with <b>' + esc(rp.dataset.report) + '</b>?</label><textarea id="acProb" class="ask-in" rows="3" maxlength="1000" placeholder="For example: the key says it\'s already used."></textarea>' +
        '<div class="ac-acts"><button class="btn btn-p btn-sm" type="submit">Send my concern</button><button type="button" class="btn btn-g btn-sm" data-claim-x>Cancel</button></div><div class="ask-msg" aria-live="polite"></div>';
      row.parentNode.insertBefore(f, row.nextSibling); f.querySelector('textarea').focus();
      f.addEventListener('click', function (ev) { if (ev.target.closest('[data-claim-x]')) f.remove(); });
      f.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var msg = f.querySelector('.ask-msg'), b = f.querySelector('[type=submit]'), prob = f.querySelector('textarea').value.trim();
        if (prob.length < 5) { msg.className = 'ask-msg err'; msg.textContent = 'Tell us what\'s wrong.'; return; }
        b.disabled = true; b.textContent = 'Opening…';
        fetch('/api/warranty-claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ref: rp.dataset.report, problem: prob }) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
          .then(function (x) {
            b.disabled = false; b.textContent = 'Send my concern';
            if (!x.ok) { msg.className = 'ask-msg err'; msg.textContent = x.d.error || 'Something went wrong. Please try again.'; return; }
            f.innerHTML = '<div class="ask-msg ok">' + (x.d.existing ? 'Added to your open warranty ticket.' : 'Your warranty ticket is open.') + ' ' + esc(x.d.why || '') + '</div>' + (x.d.url ? '<div class="ac-acts"><a class="btn btn-p btn-sm" href="' + esc(x.d.url) + '" target="_blank" rel="noopener">' + DC + 'Go to my ticket</a></div>' : '');
          }, function () { b.disabled = false; b.textContent = 'Send my concern'; msg.className = 'ask-msg err'; msg.textContent = 'Couldn\'t reach the shop. Try again.'; });
      });
      return;
    }
    var u = e.target.closest('[data-use]');
    if (u) { try { localStorage.setItem('seershop_promo_code', u.dataset.use); sessionStorage.removeItem('seershop_promo_off'); } catch (x) {} seerNav('/checkout'); return; }
    if (e.target.closest('#acOut2')) fetch('/api/auth/logout', { method: 'POST' }).then(function () { seerNav('/'); });
    if (e.target.closest('[data-login]')) login('/account');
  });
  function load() {
    me.then(function (m) {
      if (!m || !m.login) { out.innerHTML = '<div class="ac-gate"><h2>Accounts are coming soon</h2><p>For now, check an order with its number on the Order status page.</p><a class="btn btn-p" href="/track">Order status</a></div>'; return; }
      if (!m.user) { out.innerHTML = '<div class="ac-gate"><h2>Log in to see your account</h2><p>Your orders, purchases, tickets and reward codes, all in one place. We only see your Discord username and picture.</p><button type="button" class="btn dlog-btn" data-login>' + DC + 'Continue with Discord</button></div>'; return; }
      return fetch('/api/account', { cache: 'no-store' }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); }).then(function (x) {
        if (!x.ok) { out.innerHTML = '<div class="ac-gate"><h2>Couldn\'t load your account</h2><p>' + esc(x.d.error || 'Please try again.') + '</p><button type="button" class="btn dlog-btn" data-login>' + DC + 'Continue with Discord</button></div>'; return; }
        A = x.d; draw();
      });
    }).catch(function () { out.innerHTML = '<div class="ac-gate"><h2>Couldn\'t reach the shop</h2><p>Check your connection and refresh.</p></div>'; });
  }
  load();
  addEventListener('hashchange', function () { var h = location.hash.replace('#', ''); if (A && tabs[h] && h !== TAB) { TAB = h; draw(); } });
  // Stays current: a new order, delivery or ticket shows up without refreshing.
  setInterval(function () { if (A && !document.hidden) fetch('/api/account', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && JSON.stringify(d) !== JSON.stringify(A)) { A = d; draw(); } }).catch(function () {}); }, 60000);
})();


/* ---------- Discount wheel: spin for a one-time code (set up in Vault → Website → Discount wheel) ---------- */
(function () {
  var PREVIEW = typeof window.seerPreviewLogin === 'function';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // still spins, just shorter
  var DC = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A18 18 0 0 0 15.8 3l-.3.6a16 16 0 0 1 4 1.4 17 17 0 0 0-14.9 0 16 16 0 0 1 4-1.4L8.2 3a18 18 0 0 0-4.5 1.4A18.4 18.4 0 0 0 .6 17a18 18 0 0 0 5.5 2.8l.6-1a12 12 0 0 1-1.9-.9l.5-.3a13 13 0 0 0 11.4 0l.5.3a12 12 0 0 1-1.9.9l.6 1A18 18 0 0 0 23.4 17a18.4 18.4 0 0 0-3.1-12.6ZM8.3 14.3c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Zm7.4 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Z"/></svg>';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function J(url, opt) { return fetch(url, Object.assign({ cache: 'no-store' }, opt || {})).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); }); }
  function until(iso) { var ms = Date.parse(iso) - Date.now(); if (!(ms > 0)) return 'now'; var h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4); return h >= 24 ? 'in ' + Math.floor(h / 24) + 'd ' + (h % 24) + 'h' : h ? 'in ' + h + 'h ' + m + 'm' : 'in ' + m + 'm'; }
  // ---- tick sound (a tiny click), can be muted ----
  var AC = null, muted = false; try { muted = localStorage.getItem('seershop_wheel_mute') === '1'; } catch (e) {}
  function tick(pitch) {
    if (muted) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
      o.type = 'triangle'; o.frequency.setValueAtTime(pitch || 1400, t); o.frequency.exponentialRampToValueAtTime(500, t + .04);
      g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .06);
    } catch (e) {}
  }
  function fanfare() { if (muted) return; [660, 880, 1320].forEach(function (f, i) { setTimeout(function () { tick(f); }, i * 110); }); }
  // ---- drawing: a rim with lights (still), a disc with the slices (turns), a hub and a pointer (still) ----
  function discSvg(slices) {
    var n = slices.length, seg = 360 / n, R = 150, out = '';
    function pt(a, r) { var t = (a - 90) * Math.PI / 180; return [(r * Math.cos(t)).toFixed(2), (r * Math.sin(t)).toFixed(2)]; }
    slices.forEach(function (sl, i) {
      var a0 = i * seg, p0 = pt(a0, R), p1 = pt(a0 + seg, R), mid = a0 + seg / 2;
      out += '<g class="wh-sl" data-i="' + i + '"><path d="M0 0 L' + p0[0] + ' ' + p0[1] + ' A' + R + ' ' + R + ' 0 ' + (seg > 180 ? 1 : 0) + ' 1 ' + p1[0] + ' ' + p1[1] + ' Z" fill="' + esc(sl.color) + '"/>' +
        '<path d="M0 0 L' + p0[0] + ' ' + p0[1] + ' A' + R + ' ' + R + ' 0 0 1 ' + pt(a0 + seg * .5, R)[0] + ' ' + pt(a0 + seg * .5, R)[1] + ' Z" fill="#fff" opacity=".07"/>' +
        '<text transform="rotate(' + (mid - 90) + ') translate(' + (R * .6) + ' 0)" text-anchor="middle" dominant-baseline="middle" font-size="' + (n > 9 ? 11 : n > 6 ? 13 : 15) + '" font-weight="800" fill="#fff" stroke="#0007" stroke-width="3" paint-order="stroke">' + esc(sl.label) + '</text></g>';
    });
    slices.forEach(function (sl, i) { var e = pt(i * seg, R); out += '<line x1="0" y1="0" x2="' + e[0] + '" y2="' + e[1] + '" stroke="#0005" stroke-width="2"/><circle cx="' + pt(i * seg, R - 4)[0] + '" cy="' + pt(i * seg, R - 4)[1] + '" r="3" fill="#fff" opacity=".85"/>'; });
    return '<svg viewBox="-150 -150 300 300" aria-hidden="true">' + out + '</svg>';
  }
  function rimSvg(n) {
    var R = 159, l = ''; for (var k = 0; k < Math.max(16, n * 3); k++) { var a = (k * 360 / Math.max(16, n * 3) - 90) * Math.PI / 180; l += '<circle class="wh-bulb" style="--k:' + k + '" cx="' + (R * Math.cos(a)).toFixed(1) + '" cy="' + (R * Math.sin(a)).toFixed(1) + '" r="3.4"/>'; }
    return '<svg viewBox="-172 -172 344 344" class="wh-rim" aria-hidden="true"><defs><radialGradient id="whG" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="scale(172)"><stop offset=".86" stop-color="#2b2244"/><stop offset="1" stop-color="#140f22"/></radialGradient></defs><circle r="170" fill="url(#whG)"/><circle r="' + R + '" fill="none" stroke="#3a2f5c" stroke-width="14"/>' + l + '</svg>';
  }
  var W = null, box = null, ang = 0, idle = null, busy = false;
  function curAngle(el) { var m = getComputedStyle(el).transform; if (!m || m === 'none') return ang; var v = m.match(/matrix\(([^)]+)\)/); if (!v) return ang; var q = v[1].split(',').map(Number); return Math.atan2(q[1], q[0]) * 180 / Math.PI; }
  function startIdle() { var d = box && box.querySelector('.wh-disc'); if (!d || !d.animate || calm) return; idle = d.animate([{ transform: 'rotate(' + ang + 'deg)' }, { transform: 'rotate(' + (ang + 360) + 'deg)' }], { duration: 40000, iterations: Infinity }); }
  function confetti(host) {
    var c = document.createElement('canvas'); c.className = 'wh-conf'; host.appendChild(c);
    var w = c.width = host.clientWidth * 2, h = c.height = host.clientHeight * 2, x = c.getContext('2d'), cols = ['#F472B6', '#F2C46D', '#6FD3FF', '#5CF0B5', '#A78BFA', '#fff'];
    var P = []; for (var i = 0; i < (calm ? 60 : 160); i++) P.push({ x: w / 2 + (Math.random() - .5) * 80, y: h * .4, vx: (Math.random() - .5) * 28, vy: -Math.random() * 28 - 8, s: 7 + Math.random() * 9, c: cols[i % cols.length], r: Math.random() * 6, vr: (Math.random() - .5) * .45 });
    var t0 = performance.now();
    (function f(t) { x.clearRect(0, 0, w, h); P.forEach(function (p) { p.vy += .75; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }); if (t - t0 < 2800) requestAnimationFrame(f); else c.remove(); })(t0);
  }
  function foot(html) { box.querySelector('.wh-foot').innerHTML = html; }
  function useBtn(code) { return window.seerWheelTest ? '' : '<button type="button" class="btn btn-p" data-wh-use="' + esc(code) + '">Use at checkout</button>'; }
  var per = function () { return W.every === 'once' ? 'person' : W.every; };
  function state() {
    if (!W.loggedIn) return foot('<button type="button" class="btn dlog-btn" data-wh-login>' + DC + 'Log in with Discord to spin</button><p class="wh-fine">One spin per ' + esc(per()) + '. Prizes are one-time codes for your account.</p>');
    if (W.canSpin) return foot('<button type="button" class="btn btn-p wh-go" data-wh-spin>Spin the wheel</button><p class="wh-fine">One spin per ' + esc(per()) + '. Prizes are one-time codes for your account.</p>');
    var l = W.last;
    foot((l && l.code ? '<div class="wh-had">Your prize<span class="wh-code"><b>' + esc(l.code) + '</b><button type="button" class="wh-copy" data-wh-copy="' + esc(l.code) + '">Copy</button></span>' + (l.label ? '<small>' + esc(l.label) + '</small>' : '') + (l.used ? '<small>Already used</small>' : l.expires ? '<small>Use it by ' + esc(l.expires) + '</small>' : '') + '</div>' + (l.used ? '' : useBtn(l.code)) : '') +
      '<p class="wh-fine">' + (W.nextAt ? 'Next spin ' + until(W.nextAt) + '.' : "You've used your spin.") + '</p>');
  }
  function open() {
    if (box) return;
    box = document.createElement('div'); box.className = 'wh-ovl';
    box.innerHTML = '<div class="wh-box" role="dialog" aria-modal="true" aria-labelledby="whT"><button type="button" class="wh-x" aria-label="Close">&times;</button>' +
      '<button type="button" class="wh-snd" aria-label="Sound" aria-pressed="' + !muted + '" title="Sound">' + (muted ? '🔇' : '🔊') + '</button>' +
      '<h2 id="whT">' + esc(W.title) + '</h2>' + (W.text ? '<p class="wh-sub">' + esc(W.text) + '</p>' : '') +
      '<div class="wh-stage">' + rimSvg(W.slices.length) + '<div class="wh-disc">' + discSvg(W.slices) + '</div><div class="wh-hub">SPIN</div><div class="wh-pin" aria-hidden="true"></div></div>' +
      '<div class="wh-res" aria-live="polite"></div><div class="wh-foot"></div></div>';
    document.body.appendChild(box); document.body.classList.add('mlock');
    requestAnimationFrame(function () { box.classList.add('on'); });
    ang = Math.random() * 360; box.querySelector('.wh-disc').style.transform = 'rotate(' + ang + 'deg)';
    startIdle(); state();
    box.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
  }
  function close() { if (!box || busy) return; var b = box; box = null; if (idle) idle.cancel(); b.classList.remove('on'); document.body.classList.remove('mlock'); document.removeEventListener('keydown', onKey); setTimeout(function () { b.remove(); }, 250); }
  function onKey(e) { if (e.key === 'Escape') close(); }
  function onClick(e) {
    if (e.target === box || e.target.closest('.wh-x')) return close();
    var sn = e.target.closest('.wh-snd'); if (sn) { muted = !muted; try { localStorage.setItem('seershop_wheel_mute', muted ? '1' : '0'); } catch (x) {} sn.textContent = muted ? '🔇' : '🔊'; sn.setAttribute('aria-pressed', String(!muted)); if (!muted) tick(); return; }
    if (e.target.closest('[data-wh-login]')) { if (PREVIEW) { window.seerPreviewLogin(); return load().then(function () { state(); }); } seerNav('/api/auth/discord?next=' + encodeURIComponent(location.pathname + '#spin')); return; }
    var cp = e.target.closest('[data-wh-copy]'); if (cp) { (navigator.clipboard ? navigator.clipboard.writeText(cp.dataset.whCopy) : Promise.reject()).then(function () { cp.textContent = 'Copied'; }, function () {}); return; }
    var u = e.target.closest('[data-wh-use]'); if (u) { try { localStorage.setItem('seershop_promo_code', JSON.stringify({ code: u.dataset.whUse, until: Date.now() + 7 * 864e5 })); sessionStorage.removeItem('seershop_promo_off'); } catch (x) {} seerNav('/checkout'); return; }
    if (e.target.closest('[data-wh-spin]')) spin();
    if (e.target.closest('[data-wh-again]')) { box.querySelector('.wh-stage').classList.remove('won', 'spinning'); box.querySelector('.wh-res').classList.remove('on'); box.querySelectorAll('.wh-sl.win').forEach(function (x) { x.classList.remove('win'); }); state(); startIdle(); }
  }
  function testPick() {
    var t = window.seerWheelTest, tot = t.reduce(function (a, x) { return a + x.chance; }, 0) || 1, r = Math.random() * tot, i = 0;
    for (; i < t.length - 1; i++) { r -= t[i].chance; if (r < 0) break; }
    var x = t[i]; return Promise.resolve({ ok: true, d: { index: i, label: x.label, prize: x.prize, code: x.prize ? (x.kind === 'code' && x.code ? x.code : 'TEST-CODE') : null, codeLabel: x.prize ? (x.kind === 'code' ? 'Your existing code' : x.kind === 'amount' ? '₱' + x.value + ' off' : x.value + '% off') + ' (test spin)' : '', nextAt: null } });
  }
  function spin() {
    if (busy) return; busy = true;
    var go = box.querySelector('[data-wh-spin]'); go.disabled = true; go.textContent = 'Good luck…';
    if (AC && AC.state === 'suspended') AC.resume(); else tick(900); // unlock sound on the click
    (window.seerWheelTest ? testPick() : J('/api/wheel/spin', { method: 'POST' })).then(function (x) {
      if (!x.ok) { busy = false; foot('<p class="wh-err">' + esc(x.d.error || 'Something went wrong. Please try again.') + '</p>'); return; }
      var r = x.d, n = W.slices.length, seg = 360 / n, disc = box.querySelector('.wh-disc'), pin = box.querySelector('.wh-pin'), stage = box.querySelector('.wh-stage');
      var from = curAngle(disc); if (idle) { idle.cancel(); idle = null; } disc.style.transform = 'rotate(' + from + 'deg)';
      // Land with the middle of the winning slice (give or take a little) under the pointer at the top.
      var center = r.index * seg + seg / 2, jitter = (Math.random() - .5) * seg * .55;
      var land = ((360 - center + jitter) % 360 + 360) % 360, base = from - (((from % 360) + 360) % 360);
      var target = base + 360 * (calm ? 4 : 8) + land, dur = calm ? 3600 : 6800;
      foot(''); stage.classList.add('spinning');
      if (disc.animate) {
        var anim = disc.animate([
          { transform: 'rotate(' + from + 'deg)', easing: 'cubic-bezier(.3,0,.6,1)' },
          { transform: 'rotate(' + (from - 18) + 'deg)', offset: .05, easing: 'cubic-bezier(.08,.6,.1,1)' },
          { transform: 'rotate(' + target + 'deg)' }
        ], { duration: dur, fill: 'forwards' });
        anim.onfinish = function () { disc.style.transform = 'rotate(' + target + 'deg)'; anim.cancel(); };
      } else { disc.style.transition = 'transform ' + dur + 'ms cubic-bezier(.11,.72,.12,1)'; disc.style.transform = 'rotate(' + target + 'deg)'; }
      ang = target;
      // The pointer flicks (and clicks) every time a slice edge passes under it.
      var last = null, t0 = performance.now();
      (function loop(t) {
        var a = ((curAngle(disc) % 360) + 360) % 360, k = Math.floor(a / seg);
        if (last !== null && k !== last) { pin.classList.remove('tk'); void pin.offsetWidth; pin.classList.add('tk'); tick(1500 - Math.min(700, (t - t0) / dur * 700)); }
        last = k;
        if (t - t0 < dur + 80) requestAnimationFrame(loop);
      })(t0);
      setTimeout(function () {
        stage.classList.remove('spinning'); stage.classList.add('won');
        var w = box.querySelector('.wh-sl[data-i="' + r.index + '"]'); if (w) w.classList.add('win');
        if (r.prize) fanfare();
        setTimeout(function () {
          var res = box.querySelector('.wh-res');
          res.innerHTML = r.prize
            ? '<div class="wh-card"><small>You won</small><b class="wh-prize">' + esc(r.label) + '</b><span class="wh-code"><b>' + esc(r.code) + '</b><button type="button" class="wh-copy" data-wh-copy="' + esc(r.code) + '">Copy</button></span><p>' + esc(r.codeLabel || '') + (r.expires ? ' · use it by ' + esc(r.expires) : '') + '</p>' + useBtn(r.code) + '</div>'
            : '<div class="wh-card miss"><small>Aww</small><b class="wh-prize">' + esc(r.label) + '</b><p>No prize this time.' + (r.nextAt ? ' Spin again ' + until(r.nextAt) + '.' : '') + '</p></div>';
          res.classList.add('on'); if (r.prize) confetti(box.querySelector('.wh-box'));
          busy = false; W.canSpin = !!window.seerWheelTest; W.nextAt = r.nextAt;
          if (r.prize) W.last = { code: r.code, label: r.codeLabel, expires: r.expires };
          foot(window.seerWheelTest ? '<button type="button" class="btn btn-p wh-go" data-wh-again>Test again</button>' : '<p class="wh-fine">' + (r.nextAt ? 'Next spin ' + until(r.nextAt) + '.' : '') + '</p>');
        }, 700);
      }, dur + 120);
    }, function () { busy = false; foot('<p class="wh-err">Couldn\'t reach the shop. Try again.</p>'); });
  }
  function load() { return J('/api/wheel').then(function (x) { if (x.ok && x.d.on) W = x.d; return W; }); }
  window.seerWheelOpen = function () { return load().then(function (w) { if (w) open(); return !!w; }); };
  window.seerWheelPreview = function (w) { W = Object.assign({ loggedIn: true, canSpin: true }, w); if (box) { box.remove(); box = null; } open(); };
  // A floating "Spin & win" button on the pages the owner picked (if they turned it on).
  function launcher(cfg) {
    var page = document.body.dataset.page || 'home';
    if (location.hash === '#spin') window.seerWheelOpen();
    return; // no floating button: the wheel opens from a promo pop-up set to "Spin the wheel"
    var b = document.createElement('button'); b.type = 'button'; b.className = 'wh-launch';
    b.innerHTML = '<span class="wh-mini" aria-hidden="true"></span><span>' + esc(cfg.title || 'Spin & win') + '</span>';
    b.addEventListener('click', function () { b.disabled = true; window.seerWheelOpen().then(function () { b.disabled = false; }); });
    document.body.appendChild(b);
  }
  if (!window.seerShop) return;
  window.seerShop().then(function (api) { if (api && api.wheel) launcher(api.wheel); });
})();


/* ---------- Reseller packages (/resellers): pick products, at least N pieces each, name your price ---------- */
(function () {
  var f = document.getElementById('dealForm'); if (!f || !window.seerShop) return;
  var box = document.getElementById('dealLines'), sum = document.getElementById('dealSum'), out = document.getElementById('dealOut');
  var OPTS = [], MIN = 5, rows = [];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function peso(n) { return '₱' + Number(n || 0).toLocaleString('en-PH', { maximumFractionDigits: 2 }); }
  function select(sel) {
    var h = '<option value="">Choose a product…</option>', g = null;
    OPTS.forEach(function (o, i) { if (o.category !== g) { if (g !== null) h += '</optgroup>'; g = o.category; h += '<optgroup label="' + esc(g) + '">'; } h += '<option value="' + i + '"' + (String(i) === String(sel) ? ' selected' : '') + '>' + esc(o.product + ' · ' + o.tier) + '</option>'; });
    return h + (g !== null ? '</optgroup>' : '');
  }
  function draw() {
    box.innerHTML = rows.map(function (r, i) {
      var o = OPTS[r.i];
      return '<div class="deal-row" data-i="' + i + '"><div class="deal-p"><select data-f="i" aria-label="Product">' + select(r.i) + '</select>' + (o && o.price != null ? '<small>Regular ' + peso(o.price) + ' each' + (o.stock != null ? ' · ' + o.stock + ' in stock' : '') + '</small>' : '') + '</div>' +
        '<input type="number" inputmode="numeric" min="' + MIN + '" step="1" data-f="qty" value="' + esc(r.qty) + '" aria-label="Pieces">' +
        '<div class="deal-ask"><span>₱</span><input type="number" inputmode="decimal" min="0" step="0.01" data-f="ask" value="' + esc(r.ask) + '" placeholder="' + (o && o.price != null ? esc(o.price) : 'Your price') + '" aria-label="Your price per piece"></div>' +
        '<b class="deal-t" data-t>' + (r.ask && r.qty ? peso(r.ask * r.qty) : '—') + '</b>' +
        '<button type="button" class="deal-x" data-x aria-label="Remove"' + (rows.length < 2 ? ' disabled' : '') + '>&times;</button></div>';
    }).join('');
    total();
  }
  function total() {
    var pcs = 0, offer = 0, reg = 0, regOk = true, short = false;
    rows.forEach(function (r, i) {
      var o = OPTS[r.i], q = Math.floor(Number(r.qty) || 0), a = Number(r.ask) || 0;
      var row = box.querySelector('[data-i="' + i + '"]'); if (row) { row.querySelector('[data-t]').textContent = a && q ? peso(a * q) : '—'; row.classList.toggle('low', !!o && q > 0 && q < MIN); }
      if (!o) return;
      pcs += q; offer += a * q; if (o.price != null) reg += o.price * q; else regOk = false; if (q < MIN) short = true;
    });
    sum.innerHTML = '<div><small>Pieces</small><b>' + pcs.toLocaleString() + '</b></div><div><small>Your offer</small><b>' + peso(offer) + '</b></div>' +
      (regOk && reg ? '<div><small>Regular price</small><b>' + peso(reg) + '</b>' + (offer && offer < reg ? '<em>' + Math.round((1 - offer / reg) * 100) + '% less</em>' : '') + '</div>' : '') +
      (short ? '<p class="deal-warn">Each product needs at least ' + MIN + ' pieces.</p>' : '');
  }
  box.addEventListener('input', function (e) { var row = e.target.closest('.deal-row'); if (!row) return; var r = rows[Number(row.dataset.i)]; r[e.target.dataset.f] = e.target.value; if (e.target.dataset.f === 'i') { r.ask = ''; draw(); } else total(); });
  box.addEventListener('change', function (e) { if (e.target.dataset.f === 'i') { var row = e.target.closest('.deal-row'); rows[Number(row.dataset.i)].i = e.target.value; draw(); } });
  box.addEventListener('click', function (e) { var x = e.target.closest('[data-x]'); if (!x) return; rows.splice(Number(x.closest('.deal-row').dataset.i), 1); draw(); });
  document.getElementById('dealAdd').addEventListener('click', function () { if (rows.length >= 20) return; rows.push({ i: '', qty: MIN, ask: '' }); draw(); var s = box.querySelectorAll('select'); if (s.length) s[s.length - 1].focus(); });
  window.seerShop().then(function (api) {
    if (!api) return;
    MIN = (api.deal && api.deal.min) || 5;
    document.querySelectorAll('.dealMinTxt').forEach(function (x) { x.textContent = MIN; });
    if (api.deal && api.deal.on === false) { f.innerHTML = '<h3>Reseller packages are closed right now</h3><p class="ask-hint">Ask our staff on Discord about bulk deals.</p>'; return; }
    (api.products || []).forEach(function (p) { (p.tiers || []).forEach(function (t) { if (!(t.bundleQty > 1)) OPTS.push({ category: p.category, product: p.product, tier: t.tier, price: t.price, stock: typeof t.stock === 'number' ? t.stock : null }); }); });
    rows = [{ i: '', qty: MIN, ask: '' }]; draw();
  });
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var lines = rows.filter(function (r) { return OPTS[r.i]; }).map(function (r) { var o = OPTS[r.i]; return { category: o.category, product: o.product, tier: o.tier, qty: Math.floor(Number(r.qty) || 0), ask: Number(r.ask) || 0 }; });
    var bad = !lines.length ? 'Add at least one product.' : lines.filter(function (l) { return l.qty < MIN; }).length ? 'Each product needs at least ' + MIN + ' pieces.' : lines.filter(function (l) { return !(l.ask > 0); }).length ? 'Enter your price per piece for every product.' : '';
    if (bad) { out.className = 'ask-msg err'; out.textContent = bad; return; }
    var b = document.getElementById('dealSend'); b.disabled = true; b.textContent = 'Sending…'; out.textContent = '';
    fetch('/api/reseller-deal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines: lines, note: document.getElementById('dealNote').value, discord: (document.getElementById('rslUser') || {}).value, website: document.getElementById('dealWeb').value }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (x) {
        b.disabled = false; b.textContent = 'Send my offer';
        if (!x.ok) { out.className = 'ask-msg err'; out.textContent = x.d.error || 'Something went wrong. Please try again.'; return; }
        out.className = 'ask-msg ok'; out.innerHTML = 'Offer sent! Your private deal ticket is open in Discord. ' + (x.d.url ? '<a class="accent" href="' + esc(x.d.url) + '" target="_blank" rel="noopener">Go to my ticket ↗</a>' : '');
        rows = [{ i: '', qty: MIN, ask: '' }]; draw(); document.getElementById('dealNote').value = '';
      }, function () { b.disabled = false; b.textContent = 'Send my offer'; out.className = 'ask-msg err'; out.textContent = 'Couldn\'t reach the shop. Try again.'; });
  });
})();

/* ---------- Order status page (/track) ---------- */
(function () {
  var f = document.getElementById('trkForm'); if (!f) return;
  var inp = document.getElementById('trkId'), msg = document.getElementById('trkMsg'), out = document.getElementById('trkOut'), btn = document.getElementById('trkGo');
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function peso(n) { return '₱' + Number(n || 0).toLocaleString('en-PH', { maximumFractionDigits: 2 }); }
  var LABEL = { pending: ['Pending', 'Your ticket is open in our Discord. Pay there and staff deliver your order.'], delivered: ['Delivered', 'Your order was delivered in your Discord ticket.'], cancelled: ['Cancelled', 'This order was cancelled.'], refunded: ['Refunded', 'This order was refunded.'] };
  LABEL.waiting = LABEL.pending;
  function show(d) {
    var st = LABEL[d.status] || [d.status, ''];
    var dl = (d.deliveries || []).map(function (x) {
      return '<div class="trk-dl"><div><b>' + esc(x.item) + '</b>' + (x.qty > 1 ? ' × ' + x.qty : '') + '<small>Transaction ID <code>' + esc(x.ref) + '</code> · ' + esc(x.at) + '</small></div>' + (x.noVouch && !x.vouched ? '' : '<span class="trk-v ' + (x.vouched ? 'ok' : 'late') + '">' + (x.vouched ? 'Vouched ✓' : 'Not vouched yet') + '</span>') + '</div>';
    }).join('');
    out.innerHTML = '<div class="trk-card"><div class="trk-head"><span class="trk-st ' + esc(d.status) + '">' + esc(st[0]) + '</span>' + (d.ref ? '<b>Order ' + esc(d.ref) + '</b>' : '') + (d.placed ? '<small>Placed ' + esc(d.placed) + '</small>' : '') + '</div>' +
      '<p class="trk-note">' + esc(st[1]) + '</p>' +
      (d.items && d.items.length ? '<div class="trk-items">' + d.items.map(function (l) { return '<div><span>' + esc(l.product) + ' · ' + esc(l.tier) + '</span><span>× ' + esc(l.qty) + '</span></div>'; }).join('') + (d.total != null ? '<div class="trk-total"><span>Total</span><b>' + peso(d.total) + '</b></div>' : '') + '</div>' : '') +
      (dl ? '<h4>Deliveries</h4>' + dl : '') +
      (d.ticket ? '<a class="btn btn-p" href="' + esc(d.ticket) + '" target="_blank" rel="noopener">Open my ticket</a>' : '') + '</div>';
    out.hidden = false;
  }
  function look(id) {
    id = String(id || '').trim(); if (!id) { msg.className = 'ask-msg err'; msg.textContent = 'Enter your order number or Transaction ID.'; return; }
    btn.disabled = true; btn.textContent = 'Checking…'; msg.textContent = ''; out.hidden = true;
    history.replaceState(null, '', '/track?id=' + encodeURIComponent(id));
    fetch('/api/track?id=' + encodeURIComponent(id)).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (x) { if (x.ok) show(x.d); else { msg.className = 'ask-msg err'; msg.textContent = x.d.error || 'Something went wrong.'; } }, function () { msg.className = 'ask-msg err'; msg.textContent = "Couldn't reach the shop. Try again."; })
      .then(function () { btn.disabled = false; btn.textContent = 'Check'; });
  }
  f.addEventListener('submit', function (e) { e.preventDefault(); look(inp.value); });
  var q = new URLSearchParams(location.search).get('id'); if (q) { inp.value = q; look(q); } else inp.focus();
})();

/* ---------- Become a reseller (/resellers) ---------- */
(function () {
  var f = document.getElementById('rslForm'); if (!f) return;
  var msg = document.getElementById('rslMsgOut'), btn = document.getElementById('rslSend');
  var val = function (id) { return (document.getElementById(id).value || '').trim(); };
  var say = function (t, ok) { msg.className = 'ask-msg ' + (ok ? 'ok' : 'err'); msg.textContent = t; };
  f.addEventListener('submit', function (e) {
    e.preventDefault(); if (val('rslWeb')) return;
    var body = { discord: val('rslUser').replace(/^@+/, ''), where: val('rslWhere'), volume: val('rslVol'), message: val('rslMsg') };
    if (!body.discord) return say('Enter your Discord username.');
    if (!body.where) return say('Tell us where you sell.');
    if (!body.volume) return say('Tell us roughly how much you expect to buy.');
    btn.disabled = true; btn.textContent = 'Sending…'; say('', true);
    fetch('/api/reseller-apply', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (x) {
        if (!x.ok) return say(x.d.error || 'Something went wrong. Please try again.');
        say(x.d.already ? "You're already a reseller! Your prices show at checkout." : x.d.pending ? "Your application is already in. We'll message you on Discord." : "Application sent! We'll message you on Discord once it's reviewed.", true);
        if (!x.d.already && !x.d.pending) f.querySelectorAll('input:not([type=hidden]),textarea').forEach(function (el) { if (el.id !== 'rslUser') el.value = ''; });
      }, function () { say("Couldn't reach the shop. Try again."); })
      .then(function () { btn.disabled = false; btn.textContent = 'Send application'; });
  });
})();

/* ---------- Seasonal themes, decorations and the promo pop-up (set in Vault → Themes & promos) ---------- */
(function () {
  var root = document.documentElement, page = document.body.dataset.page, PREVIEW = /[?&]vaultpreview=1/.test(location.search);
  // Colours that belong together for each season (lights, confetti, hearts…).
  var PAL = { christmas: ['#E5484D', '#F2C46D', '#3FAE7A', '#FFF1DA'], halloween: ['#F0882B', '#9C74E0', '#F5B841'], newyear: ['#A9ECFC', '#FFFFFF', '#7FB4F5', '#CFE6FF', '#5AA8F5'], valentines: ['#E86A92', '#F6C3D3', '#C2416A'], summer: ['#3BBFB0', '#E9B949', '#F08A6B'] };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Many tuned PCs have Windows animations switched off, which browsers report as "less motion".
  // Those visitors get still pictures and a button to play them; their choice is remembered.
  var still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), calm = still, mBtn = null, now = null;
  if (still) try { if (localStorage.getItem('seershop_motion') === '1') calm = false; } catch (e) {}
  if (still && !calm) root.dataset.motion = '';
  function motionButton(show) {
    if (!still || !show) { if (mBtn) { mBtn.remove(); mBtn = null; } return; }
    if (!mBtn) {
      mBtn = document.createElement('button'); mBtn.type = 'button'; mBtn.className = 'motion-btn'; document.body.appendChild(mBtn);
      mBtn.addEventListener('click', function () {
        calm = !calm; if (calm) delete root.dataset.motion; else root.dataset.motion = '';
        try { localStorage.setItem('seershop_motion', calm ? '0' : '1'); } catch (e) {}
        current = ''; applyTheme(now);
      });
    }
    mBtn.innerHTML = calm ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>Play animation' : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>Stop animation';
  }

  // The seertweaks page has the app's own colours, so season themes skip it.
  var appOn = document.body.classList.contains('app'), real = null;
  var current = '';
  function applyTheme(t) {
    t = t || { name: 'default' }; real = t;
    if (appOn) t = { name: 'default' };
    var key = JSON.stringify([t.name, !!t.lights, !!t.particles, !!t.cardLights, !!t.scrollbar, t.scene !== false, t.banner || null, t.colors || null]);
    root.classList.remove('th-wait');
    if (key === current) return; // same theme: leave everything as it is (no flicker)
    current = key; now = t;
    var on = t.name !== 'default';
    root.dataset.theme = t.name;
    // The phone's address bar takes the theme's menu colour.
    var tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = { christmas: '#0D2A20', halloween: '#0A0612', newyear: '#112A5C', valentines: '#FFF8F6', summer: '#8FDCEB' }[t.name] || '#070B14';
    // Your own colours (Vault → Themes & promos) replace the theme's.
    if (t.colors && t.colors.accent) { root.style.setProperty('--accent', t.colors.accent); root.style.setProperty('--accent2', t.colors.accent2 || t.colors.accent); root.style.setProperty('--glow', t.colors.accent + '55'); root.dataset.custom = ''; }
    else { ['--accent', '--accent2', '--glow'].forEach(function (v) { root.style.removeProperty(v); }); delete root.dataset.custom; }
    [['fxLights', on && t.lights], ['fxCards', on && t.cardLights], ['fxScroll', on && t.scrollbar]].forEach(function (x) { if (x[1]) root.dataset[x[0]] = ''; else delete root.dataset[x[0]]; });
    if (!PREVIEW) try { localStorage.setItem('seershop_theme', JSON.stringify(real)); } catch (e) {}
    particles(on && t.particles && !calm ? t.name : null);
    season(on ? t : null);
    motionButton(on && (t.scene !== false || t.banner || t.particles));
  }
  // Moving artwork and the home page banner live in season.js, loaded only while a season theme is on.
  var seasonT = null, seasonAsked = false;
  function season(t) {
    seasonT = t;
    if (window.seerSeason) return window.seerSeason(t, calm);
    if (!t || seasonAsked || (t.scene === false && !t.banner)) return;
    seasonAsked = true;
    var s = document.createElement('script'); s.src = '/assets/season.js?v=116'; s.onload = function () { window.seerSeason(seasonT, calm); }; s.onerror = function () { seasonAsked = false; }; document.head.appendChild(s);
  }
  // Snow for Christmas, confetti for New Year, embers for Halloween, hearts for Valentine's, sparkles for summer.
  var fx = null;
  function particles(name) {
    if (fx) { cancelAnimationFrame(fx.raf); fx.cv.remove(); fx = null; }
    if (!name) return;
    var cv = document.createElement('canvas'); cv.className = 'fx-canvas'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
    var g = cv.getContext('2d'), cols = PAL[name] || ['#fff'], W, H, dpr = Math.min(2, devicePixelRatio || 1);
    function size() { W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; }
    size(); addEventListener('resize', size);
    var N = innerWidth < 700 ? 22 : 40, P = [];
    function make(top) {
      var up = name === 'halloween';
      return { x: Math.random() * W, y: top ? (up ? H + 10 : -10) : Math.random() * H, r: (name === 'christmas' ? 1 + Math.random() * 2 : name === 'summer' ? 1 + Math.random() * 1.5 : 1.8 + Math.random() * 2.4) * dpr, vy: (up ? -1 : 1) * (0.25 + Math.random() * 0.7) * dpr, vx: (Math.random() - .5) * .4 * dpr, a: Math.random() * 6.28, va: (Math.random() - .5) * .06, c: cols[Math.floor(Math.random() * cols.length)], o: (name === 'christmas' ? .35 : .25) + Math.random() * .4 };
    }
    for (var i = 0; i < N; i++) P.push(make(false));
    function heart(x, y, r) { g.beginPath(); g.moveTo(x, y + r * .3); g.bezierCurveTo(x, y - r * .5, x - r * 1.2, y - r * .2, x, y + r); g.bezierCurveTo(x + r * 1.2, y - r * .2, x, y - r * .5, x, y + r * .3); g.fill(); }
    function tick() {
      fx.raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      g.clearRect(0, 0, W, H);
      for (var i = 0; i < P.length; i++) {
        var p = P[i]; p.y += p.vy; p.x += p.vx + Math.sin(p.a) * .3 * dpr; p.a += p.va;
        if (p.y > H + 12 || p.y < -14 || p.x < -14 || p.x > W + 14) P[i] = make(true);
        g.globalAlpha = p.o; g.fillStyle = name === 'christmas' ? '#F4F7FF' : p.c;
        if (name === 'newyear') { g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillRect(-p.r, -p.r / 2.4, p.r * 2, p.r / 1.2); g.restore(); }
        else if (name === 'valentines') heart(p.x, p.y, p.r * 1.3);
        else { g.beginPath(); g.arc(p.x, p.y, name === 'halloween' ? p.r * .7 : p.r, 0, 6.28); g.fill(); }
      }
      g.globalAlpha = 1;
    }
    fx = { cv: cv, raf: 0 }; tick();
  }

  // Original seasonal artwork for the pop-up banner (an uploaded picture replaces it).
  function scene(name) {
    var y = new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0);
    var stars = ''; for (var i = 0; i < 26; i++) stars += '<circle cx="' + ((i * 37) % 430) + '" cy="' + ((i * 53) % 110 + 6) + '" r="' + (i % 3 ? .9 : 1.5) + '" fill="#fff" opacity="' + (i % 2 ? .5 : .85) + '"/>';
    var S = {
      christmas: '<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E1230"/><stop offset="1" stop-color="#3A1424"/></linearGradient></defs><rect width="430" height="200" fill="url(#sk)"/>' + stars +
        '<circle cx="70" cy="58" r="30" fill="#F4F0DC"/><circle cx="60" cy="50" r="5" fill="#E2DCC0"/><circle cx="80" cy="66" r="4" fill="#E2DCC0"/><path d="M0 170 Q110 120 220 160 T430 150 V200 H0Z" fill="#E9F1FF"/><path d="M0 182 Q140 160 260 178 T430 172 V200 H0Z" fill="#fff"/>' +
        '<g transform="translate(40 96)"><path d="M30 0 L56 44 H44 L64 76 H-4 L16 44 H4Z" fill="#2E7D55"/><rect x="25" y="76" width="10" height="12" fill="#5B3A22"/><circle cx="30" cy="-2" r="5" fill="#F2C46D"/><circle cx="20" cy="40" r="3" fill="#E5484D"/><circle cx="42" cy="58" r="3" fill="#F2C46D"/><circle cx="24" cy="66" r="3" fill="#F2C46D"/></g>' +
        '<g transform="translate(330 112)"><path d="M24 0 L44 34 H35 L50 60 H-2 L13 34 H4Z" fill="#276B49"/><rect x="20" y="60" width="8" height="10" fill="#5B3A22"/><circle cx="24" cy="-2" r="4" fill="#F2C46D"/></g>' +
        '<g transform="translate(150 150)"><rect width="34" height="26" rx="3" fill="#E5484D"/><rect x="14" width="6" height="26" fill="#F2C46D"/><rect y="9" width="34" height="6" fill="#F2C46D"/><rect x="44" y="6" width="26" height="20" rx="3" fill="#3FAE7A"/><rect x="54" y="6" width="5" height="20" fill="#fff"/><rect x="80" y="2" width="22" height="24" rx="3" fill="#F2C46D"/><rect x="89" y="2" width="4" height="24" fill="#fff"/></g>' +
        '<g fill="#fff" opacity=".9"><circle cx="250" cy="40" r="2"/><circle cx="300" cy="70" r="1.6"/><circle cx="200" cy="90" r="1.8"/><circle cx="380" cy="34" r="2"/><circle cx="120" cy="110" r="1.5"/></g>',
      halloween: '<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140A26"/><stop offset="1" stop-color="#3B1640"/></linearGradient></defs><rect width="430" height="200" fill="url(#sk)"/>' + stars +
        '<circle cx="330" cy="70" r="40" fill="#F3D9A4"/><circle cx="330" cy="70" r="40" fill="url(#sk)" opacity=".15"/><path d="M0 168 Q120 130 230 165 T430 150 V200 H0Z" fill="#1A0E24"/>' +
        '<g transform="translate(70 138)"><ellipse cx="30" cy="24" rx="34" ry="24" fill="#F0882B"/><ellipse cx="30" cy="24" rx="14" ry="24" fill="#D9741C"/><rect x="27" y="-6" width="6" height="10" rx="2" fill="#3C6B1E"/><path d="M14 18 l8 -6 l2 8z M46 18 l-8 -6 l-2 8z M16 32 q14 10 28 0 l-4 6 l-4 -4 l-4 4 l-4 -4 l-4 4z" fill="#2A1200"/></g>' +
        '<g transform="translate(170 154)"><ellipse cx="20" cy="16" rx="22" ry="16" fill="#F0882B"/><rect x="18" y="-4" width="4" height="7" fill="#3C6B1E"/></g>' +
        '<g fill="#0A0510"><path d="M200 50 q10 -8 20 0 q10 -8 20 0 q-10 2 -10 8 q-10 -6 -20 0 q0 -6 -10 -8z"/><path d="M260 90 q7 -6 14 0 q7 -6 14 0 q-7 1 -7 5 q-7 -4 -14 0 q0 -4 -7 -5z"/><path d="M140 70 q6 -5 12 0 q6 -5 12 0 q-6 1 -6 4 q-6 -3 -12 0 q0 -3 -6 -4z"/></g>',
      newyear: '<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#112A5C"/><stop offset=".55" stop-color="#326FAC"/><stop offset="1" stop-color="#A9D9F6"/></linearGradient></defs><rect width="430" height="200" fill="url(#sk)"/>' + stars +
        [[90, 70, '#7FD3FF'], [220, 50, '#EAF7FF'], [340, 80, '#8FB8FF']].map(function (f) { var l = ''; for (var k = 0; k < 14; k++) { var a = k / 14 * 6.283; l += '<line x1="' + f[0] + '" y1="' + f[1] + '" x2="' + (f[0] + Math.cos(a) * 34).toFixed(1) + '" y2="' + (f[1] + Math.sin(a) * 34).toFixed(1) + '" stroke="' + f[2] + '" stroke-width="2" stroke-linecap="round" opacity=".85"/>'; } return l + '<circle cx="' + f[0] + '" cy="' + f[1] + '" r="4" fill="' + f[2] + '"/>'; }).join('') +
        '<text x="215" y="172" text-anchor="middle" font-family="Bagel Fat One, Arial Black, sans-serif" font-weight="400" font-size="60" fill="#A9ECFC" stroke="#1B437E" stroke-width="5" paint-order="stroke" letter-spacing="4">' + y + '</text>',
      valentines: '<defs><linearGradient id="sk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3A0F2A"/><stop offset="1" stop-color="#7A1F4A"/></linearGradient></defs><rect width="430" height="200" fill="url(#sk)"/>' +
        [[215, 100, 60, '#E86A92'], [110, 70, 28, '#F6C3D3'], [330, 60, 34, '#C2416A'], [80, 150, 20, '#EE9AB5'], [360, 150, 24, '#F6C3D3']].map(function (h) { var x = h[0], yy = h[1], r = h[2]; return '<path d="M' + x + ' ' + (yy + r * .9) + ' C' + (x - r * 1.6) + ' ' + (yy - r * .1) + ' ' + (x - r * .7) + ' ' + (yy - r * 1.1) + ' ' + x + ' ' + (yy - r * .35) + ' C' + (x + r * .7) + ' ' + (yy - r * 1.1) + ' ' + (x + r * 1.6) + ' ' + (yy - r * .1) + ' ' + x + ' ' + (yy + r * .9) + 'Z" fill="' + h[3] + '"/>'; }).join(''),
      summer: '<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E6E8C"/><stop offset="1" stop-color="#7FD8E8"/></linearGradient></defs><rect width="430" height="200" fill="url(#sk)"/><circle cx="330" cy="60" r="34" fill="#E9B949"/><circle cx="330" cy="60" r="48" fill="#E9B949" opacity=".25"/>' +
        '<path d="M0 140 Q55 128 110 140 T220 140 T330 140 T430 140 V200 H0Z" fill="#0B7A8A"/><path d="M0 158 Q55 146 110 158 T220 158 T330 158 T430 158 V200 H0Z" fill="#3BBFB0" opacity=".8"/><path d="M0 180 Q100 170 200 182 T430 178 V200 H0Z" fill="#F4E1A8"/>',
      birthday: '<defs><linearGradient id="sk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2A1446"/><stop offset="1" stop-color="#5B1F5E"/></linearGradient></defs><rect width="430" height="200" fill="url(#sk)"/>' +
        [[40, 30, '#F472B6'], [92, 70, '#A78BFA'], [150, 22, '#F2C46D'], [300, 26, '#6FD3FF'], [360, 64, '#F472B6'], [395, 120, '#F2C46D'], [30, 140, '#6FD3FF'], [250, 60, '#A78BFA']].map(function (c, i) { return '<rect x="' + c[0] + '" y="' + c[1] + '" width="7" height="12" rx="2" fill="' + c[2] + '" transform="rotate(' + (i * 37 % 90 - 45) + ' ' + c[0] + ' ' + c[1] + ')" opacity=".9"/>'; }).join('') +
        [[60, 70, '#F472B6'], [100, 50, '#6FD3FF'], [335, 55, '#F2C46D'], [375, 80, '#A78BFA']].map(function (b) { return '<g><path d="M' + b[0] + ' ' + (b[1] + 34) + ' q-6 30 6 60" stroke="#ffffff55" stroke-width="1.2" fill="none"/><ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="20" ry="25" fill="' + b[2] + '"/><ellipse cx="' + (b[0] - 7) + '" cy="' + (b[1] - 9) + '" rx="5" ry="8" fill="#fff" opacity=".35"/><path d="M' + (b[0] - 4) + ' ' + (b[1] + 24) + ' h8 l-4 6z" fill="' + b[2] + '"/></g>'; }).join('') +
        '<g transform="translate(160 92)"><rect x="0" y="40" width="110" height="52" rx="8" fill="#F6C3D3"/><path d="M0 52 q14 12 27 0 t27 0 t28 0 t28 0 V40 H0z" fill="#fff" opacity=".9"/><rect x="12" y="8" width="86" height="34" rx="6" fill="#E86A92"/><path d="M12 18 q11 9 21 0 t22 0 t21 0 t22 0 V8 H12z" fill="#fff" opacity=".9"/>' +
        [26, 55, 84].map(function (x, i) { return '<rect x="' + (x - 3) + '" y="-16" width="6" height="24" rx="2" fill="' + ['#6FD3FF', '#F2C46D', '#A78BFA'][i] + '"/><path d="M' + x + ' -30 q6 8 0 13 q-6 -5 0 -13z" fill="#F5B841"/>'; }).join('') +
        '<rect x="-8" y="90" width="126" height="8" rx="4" fill="#ffffff33"/></g>',
      default: '<defs><linearGradient id="sk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B1630"/><stop offset="1" stop-color="#1B3A78"/></linearGradient></defs><rect width="430" height="200" fill="url(#sk)"/>' + stars +
        '<circle cx="320" cy="80" r="70" fill="#F2C46D" opacity=".18"/><circle cx="120" cy="140" r="90" fill="#3B7BFF" opacity=".18"/><path d="M215 60 l10 26 26 10 -26 10 -10 26 -10 -26 -26 -10 26 -10z" fill="#BFE9FF"/>'
    };
    return '<svg viewBox="0 0 430 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + (S[name] || S.default) + '</svg>';
  }
  var PROMO = null, tmr = null;
  var seenKey = 'seershop_promo_seen';
  // When the pop-up opens by itself: once per visit (a visit lasts until the tab or browser is closed).
  // After that, and after it's closed, only the bonus badge shows in the bottom-right corner; tapping it reopens the pop-up.
  // A new or changed promo counts as new, so it opens once more.
  // "Home page only" waits until the visitor reaches the home page.
  var CLOSED_KEY = 'seershop_promo_closed', SHOWN_KEY = 'seershop_promo_shown', closedNow = false;
  function shownThisVisit(p) { try { return sessionStorage.getItem(SHOWN_KEY) === String(p.version); } catch (e) { return false; } }
  function markShown(p) { try { sessionStorage.setItem(SHOWN_KEY, String(p.version)); } catch (e) {} }
  function shouldShow(p) {
    if (/[?&]promo=preview/.test(location.search)) return true;
    if (page === 'checkout' || page === 'track' || closedNow) return false;
    if (p.pages === 'home' && page !== 'home') return false;
    return !shownThisVisit(p);
  }
  // The bonus badge (bottom right): shown whenever a promo is on and its pop-up is closed.
  function promoBadge() {
    var p = PROMO, b = document.getElementById('prBadge');
    var want = !PREVIEW && p && p.title && page !== 'checkout' && page !== 'track' && !document.getElementById('promoOvl');
    if (!want) { if (b) b.remove(); return; }
    var label = fillName(p.badge || p.badgeText || (p.code ? 'Bonus code' : 'Bonus'), p);
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.id = 'prBadge'; b.className = 'pr-fab';
      b.addEventListener('click', function () { closedNow = false; b.remove(); if (PROMO) { shownV = String(PROMO.version); showPromo(PROMO, lastTheme); } });
      document.body.appendChild(b);
    }
    b.setAttribute('aria-label', 'Open the offer: ' + label);
    var html = '<span class="pr-fab-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/></svg></span><span class="pr-fab-t">' + esc(label) + '</span>';
    if (b.innerHTML !== html) b.innerHTML = html;
    if (p.colors && p.colors.accent) { b.style.setProperty('--accent', p.colors.accent); b.style.setProperty('--accent2', p.colors.accent2 || p.colors.accent); } else { b.style.removeProperty('--accent'); b.style.removeProperty('--accent2'); }
  }
  function markSeen(p) { if (PREVIEW) return; try { sessionStorage.setItem(seenKey, String(p.version)); localStorage.setItem(seenKey, JSON.stringify({ v: p.version, at: Date.now() })); } catch (e) {} }
  function saveCode(p) { if (p.code) try { localStorage.setItem('seershop_promo_code', JSON.stringify({ code: p.code, until: p.endsAt ? Date.parse(p.endsAt) : Date.now() + 30 * 864e5 })); sessionStorage.removeItem('seershop_promo_off'); } catch (e) {} }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // Staff birthday: a "Happy Birthday" banner of flags, the staff member's photo in a ring (or a cake), and their name.
  function birthdayArt(p) {
    var nm = String(p.name || '').trim(), letters = 'HAPPY BIRTHDAY'.split(''), cols = ['#F472B6', '#F2C46D', '#6FD3FF', '#A78BFA', '#5CF0B5'];
    var flags = letters.map(function (ch, i) { var x = 30 + i * 25.6, y = 12 + Math.sin(i / 13 * Math.PI) * 12; return ch === ' ' ? '' : '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"><path d="M0 0 H22 L11 26Z" fill="' + cols[i % cols.length] + '"/><text x="11" y="12" text-anchor="middle" font-family="Bagel Fat One, Arial Black, sans-serif" font-weight="400" font-size="11" fill="#2A1446">' + ch + '</text></g>'; }).join('');
    var string = '<path d="M22 12 Q205 40 388 12" stroke="#ffffff88" stroke-width="1.4" fill="none"/>';
    var conf = ''; for (var i = 0; i < 26; i++) conf += '<rect x="' + ((i * 61) % 420 + 5) + '" y="' + ((i * 37) % 150 + 45) + '" width="5" height="9" rx="1.5" fill="' + cols[i % cols.length] + '" opacity=".75" transform="rotate(' + (i * 47 % 180) + ' ' + ((i * 61) % 420 + 5) + ' ' + ((i * 37) % 150 + 45) + ')"/>';
    var balloon = function (x, y, c) { return '<path d="M' + x + ' ' + (y + 28) + ' q-5 24 5 48" stroke="#ffffff55" stroke-width="1.2" fill="none"/><ellipse cx="' + x + '" cy="' + y + '" rx="17" ry="21" fill="' + c + '"/><ellipse cx="' + (x - 6) + '" cy="' + (y - 8) + '" rx="4" ry="7" fill="#fff" opacity=".35"/>'; };
    var mid = p.image
      ? '<defs><clipPath id="bdC"><circle cx="215" cy="104" r="46"/></clipPath></defs><circle cx="215" cy="104" r="53" fill="none" stroke="url(#bdR)" stroke-width="6"/><image href="' + esc(p.image) + '" x="169" y="58" width="92" height="92" preserveAspectRatio="xMidYMid slice" clip-path="url(#bdC)"/>' +
        '<g transform="translate(236 40) rotate(24)"><path d="M0 26 L14 -10 L28 26Z" fill="#6FD3FF"/><path d="M5 14 L23 14 L25.5 20 L2.5 20Z M9.5 2.5 L18.5 2.5 L20.5 8 L7.5 8Z" fill="#F472B6"/><circle cx="14" cy="-11" r="4.5" fill="#F2C46D"/><rect x="-2" y="24" width="32" height="5" rx="2.5" fill="#fff" opacity=".9"/></g>'
      : '<g transform="translate(170 62)"><rect x="0" y="40" width="90" height="44" rx="7" fill="#F6C3D3"/><path d="M0 50 q11 10 22 0 t23 0 t22 0 t23 0 V40 H0z" fill="#fff" opacity=".9"/><rect x="10" y="12" width="70" height="30" rx="6" fill="#E86A92"/><path d="M10 21 q9 8 17 0 t18 0 t17 0 t18 0 V12 H10z" fill="#fff" opacity=".9"/>' +
        [24, 45, 66].map(function (x, i) { return '<rect x="' + (x - 3) + '" y="-8" width="6" height="21" rx="2" fill="' + ['#6FD3FF', '#F2C46D', '#A78BFA'][i] + '"/><path class="bd-fl" d="M' + x + ' -20 q5 7 0 11 q-5 -4 0 -11z" fill="#F5B841"/>'; }).join('') + '</g>';
    var ribbon = nm ? '<g transform="translate(215 172)"><path d="M-112 -15 H112 L100 0 L112 15 H-112 L-100 0Z" fill="#F472B6"/><text y="1" text-anchor="middle" dominant-baseline="middle" font-family="Bagel Fat One, Arial Black, sans-serif" font-weight="400" font-size="' + (nm.length > 14 ? 15 : 19) + '" fill="#fff" letter-spacing="1">' + esc(nm.toUpperCase()) + '</text></g>' : '';
    return '<svg viewBox="0 0 430 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="bdS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2A1446"/><stop offset="1" stop-color="#5B1F5E"/></linearGradient><linearGradient id="bdR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F472B6"/><stop offset=".5" stop-color="#F2C46D"/><stop offset="1" stop-color="#6FD3FF"/></linearGradient></defs>' +
      '<rect width="430" height="200" fill="url(#bdS)"/>' + conf + string + flags + balloon(52, 92, '#F472B6') + balloon(92, 118, '#6FD3FF') + balloon(340, 96, '#F2C46D') + balloon(380, 122, '#A78BFA') + mid + ribbon + '</svg>';
  }
  // "{name}" in the title or text becomes the staff member's name.
  function fillName(t, p) { return String(t || '').replace(/\{name\}/gi, String(p.name || '').trim() || 'our team'); }
  function showPromo(p, theme) {
    if (!PREVIEW && !/[?&]promo=preview/.test(location.search)) markShown(p);
    var name = p.style === 'auto' ? (theme && theme.name) || 'default' : p.style;
    var wheel = p.reward === 'wheel' && typeof window.seerWheelOpen === 'function';
    var o = document.createElement('div'); o.className = 'pr-ovl'; o.id = 'promoOvl';
    o.innerHTML = '<div class="pr-box" role="dialog" aria-modal="true" aria-labelledby="prT">' + '<div class="pr-stripe"></div>' +
      '<div class="pr-art">' + (name === 'birthday' ? birthdayArt(p) : p.image ? '<img src="' + esc(p.image) + '" alt="">' : scene(name)) + '<button class="pr-x" id="prX" aria-label="Close">&times;</button></div>' +
      '<div class="pr-body">' + (p.badge ? '<span class="pr-badge">' + esc(fillName(p.badge, p)) + '</span>' : '') + '<h2 class="pr-title" id="prT">' + esc(fillName(p.title, p)) + '</h2>' + (p.text ? '<p class="pr-text">' + esc(fillName(p.text, p)) + '</p>' : '') +
      (p.endsAt ? '<div class="pr-ends">Ends in</div><div class="pr-count" id="prC"><div><b>00</b><span>Days</span></div><div><b>00</b><span>Hours</span></div><div><b>00</b><span>Min</span></div><div><b>00</b><span>Sec</span></div></div>' : '') +
      (wheel ? '<button type="button" class="pr-spin" id="prSpin"><span class="wh-mini" aria-hidden="true"></span><span><b>Spin the wheel</b><small>for your discount code</small></span></button>' : p.code ? '<div class="pr-codel">Your code</div><div class="pr-code"><b>' + esc(p.code) + '</b><button type="button" class="pr-copy" id="prCopy"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>Copy</button></div><p class="pr-note">The code is applied automatically at checkout.</p>' : '') +
      '<a class="btn ' + (wheel ? 'btn-g' : 'btn-p') + ' pr-go" id="prGo" href="' + esc(p.link || '/shop') + '">' + esc(p.button || 'Shop now') + '</a><button type="button" class="pr-no" id="prNo">No thanks</button></div></div>';
    o.dataset.theme = name;
    // The pop-up's own colours (Vault → Themes & promos → Pop-up colours).
    if (p.colors && p.colors.accent) { o.dataset.pc = ''; o.style.setProperty('--accent', p.colors.accent); o.style.setProperty('--accent2', p.colors.accent2 || p.colors.accent); o.style.setProperty('--glow', p.colors.accent + '66'); o.style.setProperty('--b1', p.colors.accent); o.style.setProperty('--b2', p.colors.accent2 || p.colors.accent); }
    document.body.appendChild(o); requestAnimationFrame(function () { o.classList.add('on'); });
    var prev = document.activeElement;
    function close() {
      markSeen(p); clearInterval(tmr); o.classList.remove('on'); o.id = 'promoOvlClosing';
      if (!/[?&]promo=preview/.test(location.search)) { closedNow = true; try { sessionStorage.setItem(CLOSED_KEY, String(p.version)); } catch (e) {} }
      setTimeout(function () { o.remove(); promoBadge(); }, 250);
      if (prev && prev.focus) prev.focus(); document.removeEventListener('keydown', key);
    }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    o.addEventListener('click', function (e) { if (e.target === o) close(); });
    o.querySelector('#prX').addEventListener('click', close); o.querySelector('#prNo').addEventListener('click', close);
    o.querySelector('#prGo').addEventListener('click', function () { markSeen(p); if (!wheel) saveCode(p); });
    var sp = o.querySelector('#prSpin'); if (sp) sp.addEventListener('click', function () { close(); setTimeout(function () { window.seerWheelOpen(); }, 260); });
    var cp = o.querySelector('#prCopy'); if (cp) cp.addEventListener('click', function () { saveCode(p); try { navigator.clipboard.writeText(p.code); } catch (e) {} cp.lastChild.textContent = 'Copied!'; setTimeout(function () { cp.lastChild.textContent = 'Copy'; }, 1600); });
    if (p.endsAt) { var end = Date.parse(p.endsAt), cells = o.querySelectorAll('#prC b'); var t = function () { var ms = Math.max(0, end - Date.now()), s = Math.floor(ms / 1e3); cells[0].textContent = pad(Math.floor(s / 86400)); cells[1].textContent = pad(Math.floor(s % 86400 / 3600)); cells[2].textContent = pad(Math.floor(s % 3600 / 60)); cells[3].textContent = pad(s % 60); if (!ms) clearInterval(tmr); }; t(); tmr = setInterval(t, 1e3); }
    if (!PREVIEW) setTimeout(function () { o.querySelector(wheel ? '#prSpin' : '#prGo').focus({ preventScroll: true }); }, 50);
  }
  // Sale badges on the promo's categories (home cards) and their products (shop cards).
  function badges() {
    var p = PROMO; if (!p || !p.badgeText || !p.cats || !p.cats.length) { document.querySelectorAll('.fx-sale').forEach(function (b) { b.remove(); }); return; }
    var cats = p.cats.map(function (c) { return c.toLowerCase(); });
    document.querySelectorAll('.catcard').forEach(function (c) { var l = (c.dataset.label || (c.querySelector('.catname') || {}).textContent || '').trim().toLowerCase(); if (cats.indexOf(l) >= 0 && !c.querySelector('.fx-sale')) c.insertAdjacentHTML('beforeend', '<span class="fx-sale">' + esc(p.badgeText) + '</span>'); });
    document.querySelectorAll('.pcard').forEach(function (c) { var l = ((c.querySelector('.pcat') || {}).textContent || '').trim().toLowerCase(); if (cats.indexOf(l) >= 0 && !c.querySelector('.fx-sale')) { var st = c.querySelector('.stock'); c.insertAdjacentHTML('beforeend', '<span class="fx-sale"' + (st ? ' style="top:auto;bottom:62px"' : '') + '>' + esc(p.badgeText) + '</span>'); } });
  }
  (function watch() { if (!document.body) return document.addEventListener('DOMContentLoaded', watch); new MutationObserver(function () { if (PROMO) badges(); }).observe(document.body, { childList: true, subtree: true }); })();
  // Checkout: the promo code goes in by itself (unless the customer removed it).
  function autoCode(p) {
    if (page !== 'checkout') return;
    var code = p && p.code; if (!code) { try { var s = JSON.parse(localStorage.getItem('seershop_promo_code') || 'null'); if (s && s.until > Date.now()) code = s.code; } catch (e) {} }
    if (!code || sessionStorage.getItem('seershop_promo_off')) return;
    var inp = document.getElementById('coCode'), ap = document.getElementById('coApply');
    if (!inp || !ap || inp.value.trim()) return;
    var tries = 0, go = function () { if (document.querySelector('#coItems .co-empty') && tries++ < 20) return setTimeout(go, 250); inp.value = code; ap.click(); };
    setTimeout(go, 300);
    document.addEventListener('click', function (e) { if (e.target && e.target.id === 'coCodeRm') try { sessionStorage.setItem('seershop_promo_off', '1'); } catch (x) {} });
  }

  if (!window.seerShop) return;
  if (!PREVIEW) { try { var saved = JSON.parse(localStorage.getItem('seershop_theme') || 'null'); if (saved && saved.name) applyTheme(saved); } catch (e) {} }
  // The pop-up opens right away from the last promo this browser saw, then is checked against fresh data:
  // turned off → it closes; changed → it updates; new (first visit) → it opens as soon as the data arrives.
  var LAST_KEY = 'seershop_promo_last', shownV = null, lastTheme = null;
  function openNow(p, theme) {
    if (PREVIEW || !p || !p.title) return;
    if (shouldShow(p) && !document.getElementById('promoOvl')) { shownV = String(p.version); showPromo(p, theme); }
    promoBadge();
  }
  if (!PREVIEW) {
    var lastP = null; try { lastP = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); } catch (e) {}
    if (lastP && lastP.p && (!lastP.p.endsAt || Date.parse(lastP.p.endsAt) > Date.now())) {
      PROMO = lastP.p; lastTheme = lastP.t;
      var go = function () { setTimeout(function () { openNow(lastP.p, lastP.t); }, 200); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    }
  }
  // Fresh data: turned off → the pop-up and badge go; changed → the open pop-up shows the new one;
  // not opened yet (first visit) → it opens now. A pop-up the visitor closed stays closed.
  function apply(api, live) {
    if (!api) return;
    var was = PROMO; PROMO = api.promo || null; lastTheme = api.theme; badges(); autoCode(PROMO);
    try { if (PROMO && PROMO.title) localStorage.setItem(LAST_KEY, JSON.stringify({ p: PROMO, t: api.theme })); else localStorage.removeItem(LAST_KEY); } catch (e) {}
    if (PREVIEW) return;
    var open = document.getElementById('promoOvl');
    if (!PROMO || !PROMO.title) { if (open) open.remove(); promoBadge(); return; }
    var changed = !was || String(was.version) !== String(PROMO.version);
    if (open && shownV !== String(PROMO.version)) { open.remove(); open = null; shownV = String(PROMO.version); showPromo(PROMO, api.theme); return; }
    if (live && changed) closedNow = false; // a new or changed promo opens for people already on the site
    if (!open) openNow(PROMO, api.theme); else promoBadge();
  }
  window.seerShopFresh().then(function (api) { if (api && !PREVIEW) applyTheme(api.theme); apply(api); if (api && !last) last = JSON.stringify([api.theme, api.promo]); });
  // Used by the Vault's live preview (Themes & promos).
  window.seerPromoPreview = function (p, theme) { var old = document.getElementById('promoOvl'); if (old) old.remove(); clearInterval(tmr); applyTheme(theme); PROMO = p; document.querySelectorAll('.fx-sale').forEach(function (b) { b.remove(); }); badges(); showPromo(p, theme); if (old) { var n = document.getElementById('promoOvl'); if (n) n.classList.add('instant', 'on'); } };
  window.seerThemePreview = function (theme, p) { var old = document.getElementById('promoOvl'); if (old) old.remove(); clearInterval(tmr); applyTheme(theme); PROMO = p || null; document.querySelectorAll('.fx-sale').forEach(function (b) { b.remove(); }); badges(); };
  // Live: a theme or promo changed in the Vault shows up without a reload.
  var last = '';
  setInterval(function () { if (document.hidden || PREVIEW) return; window.seerShop().then(function (api) { if (!api) return; var k = JSON.stringify([api.theme, api.promo]); if (last && k !== last) { applyTheme(api.theme); document.querySelectorAll('.fx-sale').forEach(function (b) { b.remove(); }); apply(api, true); } last = k; }); }, 60000);
})();

/* ---------- FAQ: category tabs and search (works with the Vault's edited list too) ---------- */
(function () {
  var list = document.getElementById('faqList'), nav = document.getElementById('faqNav'), search = document.getElementById('faqSearch');
  if (!list || !nav) return;
  var none = document.getElementById('faqNone');
  var st = { cat: 'all', q: '' };
  try { var c0 = new URLSearchParams(location.search).get('cat'); if (c0) st.cat = c0; } catch (e) {}
  var esc2 = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var qs = function () { return [].slice.call(list.querySelectorAll('details.q')); };
  function cats() {
    var seen = {}, out = [];
    qs().forEach(function (d) { var c = d.dataset.cat || 'Other'; if (!seen[c]) { seen[c] = 0; out.push(c); } seen[c]++; });
    return out.map(function (c) { return [c, seen[c]]; });
  }
  function drawNav() {
    var cs = cats(), all = qs().length;
    if (st.cat !== 'all' && !cs.some(function (c) { return c[0] === st.cat; })) st.cat = 'all';
    var mk = function (id, label, n) { var on = st.cat === id && !st.q; return '<button type="button" class="chip' + (on ? ' on' : '') + '" role="tab" aria-selected="' + on + '" data-fcat="' + esc2(id) + '">' + esc2(label) + ' <em>' + n + '</em></button>'; };
    var h = mk('all', 'All', all) + cs.map(function (c) { return mk(c[0], c[0], c[1]); }).join('');
    if (nav.innerHTML !== h) nav.innerHTML = h;
    edges();
  }
  // Slider: swipe or use the arrows; the arrows only show when there are more categories than fit.
  var navW = document.getElementById('faqNavW');
  function edges() {
    if (!navW) return;
    var max = nav.scrollWidth - nav.clientWidth;
    navW.classList.toggle('can-l', nav.scrollLeft > 4); navW.classList.toggle('can-r', nav.scrollLeft < max - 4);
  }
  nav.addEventListener('scroll', edges, { passive: true }); window.addEventListener('resize', edges);
  if (navW) navW.addEventListener('click', function (e) { var g = e.target.closest('[data-fgo]'); if (g) nav.scrollBy({ left: Number(g.dataset.fgo) * Math.max(160, nav.clientWidth * 0.7), behavior: 'smooth' }); });
  function apply() {
    var q = st.q.trim().toLowerCase(), shown = 0;
    qs().forEach(function (d) {
      var ok = q ? d.textContent.toLowerCase().indexOf(q) >= 0 : (st.cat === 'all' || (d.dataset.cat || 'Other') === st.cat);
      d.hidden = !ok; if (ok) shown++;
    });
    list.classList.toggle('one-cat', !q && st.cat !== 'all');
    if (none) none.hidden = shown > 0;
    drawNav();
  }
  nav.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fcat]'); if (!b) return;
    st.cat = b.dataset.fcat; st.q = ''; if (search) search.value = '';
    apply();
    try { var u = new URL(location.href); if (st.cat === 'all') u.searchParams.delete('cat'); else u.searchParams.set('cat', st.cat); history.replaceState(history.state, '', u); } catch (e2) {}
    var top = nav.closest('.faq-tools').getBoundingClientRect().top;
    if (top < 0) window.scrollBy({ top: top - 80, behavior: 'smooth' });
    var on = nav.querySelector('.chip.on'); if (on) nav.scrollTo({ left: on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  });
  if (search) search.addEventListener('input', function () {
    st.q = search.value; apply();
  });
  // The Vault can replace the list; redraw the tabs when it changes.
  if (list) new MutationObserver(function (m) { if (m.some(function (x) { return x.target === list; })) apply(); }).observe(list, { childList: true });
  apply();
})();

/* v57: background music was removed; clear what older versions saved. */
try { localStorage.removeItem('seershop_music_cfg'); } catch (e) {}

/* seertweaks page: press a name to see that page of the app */
(function () {
  var tabs = [].slice.call(document.querySelectorAll('.flist [role=tab]'));
  if (location.pathname.indexOf('optimization') > 0 && location.hash === '#seertweaks') return location.replace('/seertweaks'); // the old address
  function show(n, focus) {
    tabs.forEach(function (t, k) { var on = k === n; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
    if (focus) tabs[n].focus();
  }
  tabs.forEach(function (t, n) {
    t.addEventListener('click', function () { show(n); });
    t.addEventListener('keydown', function (e) { var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show((n + d + tabs.length) % tabs.length, true); } });
  });
})();

/* During an update a browser can get the new page with the old style file. Then the right one is loaded by itself. */
(function () {
  var l = document.querySelector('link[href*="/assets/site.css?v="]'); if (!l || !window.fetch) return;
  var want = l.getAttribute('href').split('?')[1], url = l.href, tries = [0, 4000, 15000];
  function right() { return getComputedStyle(document.documentElement).getPropertyValue('--css').replace(/["'\s]/g, '') === want; }
  function fix(n) {
    if (right() || n >= tries.length) return;
    setTimeout(function () {
      if (right()) return;
      var all = [].slice.call(document.querySelectorAll('link[rel=stylesheet][href*="/assets/"]'));
      Promise.all(all.map(function (x) { return fetch(x.href, { cache: 'reload' }).then(function () { return x; }); })).then(function (xs) {
        var left = xs.length;
        xs.forEach(function (x) {
          var y = x.cloneNode(); y.href = x.href.split('&r=')[0] + '&r=' + Date.now();
          y.onload = y.onerror = function () { x.remove(); if (!--left) fix(n + 1); };
          x.after(y);
        });
      }).catch(function () { fix(n + 1); });
    }, tries[n]);
  }
  if (document.readyState === 'complete') fix(0); else addEventListener('load', function () { fix(0); });
})();
