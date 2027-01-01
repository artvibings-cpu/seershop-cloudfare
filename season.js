/* ======================================================================
   Season scenes: the moving artwork at the top of every page and the
   illustrated banner on the home page. site.js loads this file only while a
   season theme is on. Everything stops while it is off screen, and visitors
   who ask their device for less motion get one still picture instead.
   ====================================================================== */
(function () {
  var TAU = Math.PI * 2, page = document.body.dataset.page || '', live = [], timers = [], added = [];
  function R(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function seeded(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }

  /* ---------- One canvas that fills its box and only runs while it can be seen ---------- */
  function stage(host, make, calm, cls) {
    var cv = document.createElement('canvas'); cv.className = 'stage' + (cls ? ' ' + cls : ''); cv.setAttribute('aria-hidden', 'true');
    if (cls === 'front') host.appendChild(cv); else host.insertBefore(cv, host.firstChild);
    var g = cv.getContext('2d'), dpr = Math.min(innerWidth < 700 ? 1.5 : 2, devicePixelRatio || 1), W = 0, H = 0, sc = null, raf = 0, last = 0, t = 0, seen = true;
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || (w === W && h === H)) return;
      var wide = w !== W; W = w; H = h; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (!sc || wide) sc = make(W, H); else if (sc.size) sc.size(W, H); else sc = make(W, H);
      if (calm) { if (sc.still) sc.still(); paint(); }
    }
    function paint() { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); sc.draw(g, t); }
    function tick(now) {
      raf = 0; if (!seen || document.hidden) return;
      var dt = Math.min(.05, (now - (last || now)) / 1000); last = now; t += dt;
      if (sc) { sc.step(dt, t); paint(); }
      raf = requestAnimationFrame(tick);
    }
    function go() { if (!raf && !calm && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
    var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(cv); size();
    var io = window.IntersectionObserver ? new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; go(); }) : null; if (io) io.observe(cv);
    document.addEventListener('visibilitychange', go);
    function tap(e) { if (calm || !sc || !sc.tap || e.target.closest('a,button,input,select,textarea')) return; var b = cv.getBoundingClientRect(); sc.tap(e.clientX - b.left, e.clientY - b.top); }
    host.addEventListener('pointerdown', tap); go();
    live.push(function () { cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect(); document.removeEventListener('visibilitychange', go); host.removeEventListener('pointerdown', tap); cv.remove(); });
    return cv;
  }

  /* ---------- Fireworks ----------
     Every shell is a real sphere of sparks seen from the ground: it opens fast, hangs, then droops and glitters out.
     Sparks are painted on their own layer that slowly fades, which leaves smooth light trails, and that layer is laid
     over itself once more, blurred, for the glow. */
  var SILVER = '#EAF7FF', FW_COL = [['#D8F2FF', '#4FBDFF'], ['#E3FAFF', '#7FE3FA'], ['#CFE4FF', '#4C8DF5'], ['#F4FBFF', '#CFE6FF'], ['#D6FBFF', '#3FD6E6']];
  function Fireworks(W, H, o) {
    var q = Math.min(1.5, devicePixelRatio || 1), lay = document.createElement('canvas'), soft = document.createElement('canvas'), g = lay.getContext('2d'), b = soft.getContext('2d');
    lay.width = Math.ceil(W * q); lay.height = Math.ceil(H * q); soft.width = Math.ceil(W / 5); soft.height = Math.ceil(H / 5); g.setTransform(q, 0, 0, q, 0, 0); g.lineCap = 'round';
    var shells = [], S = [], glow = [], wait = .3, open = o.volley || 0, few = W < 700 ? .6 : 1, side = 0, idle = 0, fade = 0;
    function mix(c, d, k) { var x = parseInt(c.slice(1), 16), y = parseInt(d.slice(1), 16), f = function (n) { return Math.round((x >> n & 255) + ((y >> n & 255) - (x >> n & 255)) * k); }; return f(16) + ',' + f(8) + ',' + f(0); }
    function burst(x, y, kind, col, s) {
      kind = kind || pick(['peony', 'peony', 'chrys', 'willow', 'saturn']); col = col || pick(FW_COL); s = s || 1;
      var n = Math.round({ peony: 150, chrys: 120, willow: 110, saturn: 120 }[kind] * few), v = { peony: 500, chrys: 560, willow: 400, saturn: 430 }[kind] * s;
      glow.push({ x: x, y: y, r: 260 * s, l: 1, c: col[1] });
      for (var i = 0; i < n; i++) {
        var z = R(-1, 1), a = R(0, TAU), k = Math.sqrt(1 - z * z), sp = v * R(.9, 1.04), ring = kind === 'saturn' && i > n * .55;
        if (ring) { z = 0; sp = v * 1.5; } var dx = Math.cos(a) * (ring ? 1 : k), dy = ring ? Math.sin(a) * .3 + dx * .16 : Math.sin(a) * k;
        S.push({ x: x, y: y, px: x, py: y, vx: dx * sp, vy: dy * sp, d: kind === 'willow' ? 2.1 : kind === 'chrys' ? 2.7 : 3, gr: kind === 'willow' ? 74 : 46, t: 0, life: kind === 'willow' ? R(2.4, 3.6) : R(1.5, 2.4), w: kind === 'willow' ? 1.1 : R(1.1, 1.9), c: ring ? [col[1], '#FFFFFF'] : kind === 'willow' ? [SILVER, '#BFE3FF'] : col, tw: kind === 'willow' ? .35 : R(.45, .75), s: s });
      }
    }
    function launch(x, y, kind, col, s) { var y0 = H - (o.floor || 0); shells.push({ x: x + R(-30, 30), y: y0, px: x, py: y0, x0: 0, y0: y0, tx: x, ty: y, k: 0, d: R(1, 1.35), kind: kind, col: col, s: s, w: R(0, TAU) }); var p = shells[shells.length - 1]; p.x0 = p.px = p.x; }
    function spot() { side = 1 - side; var x = o.wide ? R(W < 760 ? .1 : .5, .94) * W : Math.random() < .84 ? (side ? R(.07, .23) : R(.77, .93)) * W : R(.3, .7) * W; return [x, R(o.top || .1, x > W * .28 && x < W * .72 && !o.wide ? .16 : o.low || .46) * H]; }
    return {
      launch: launch, burst: burst,
      step: function (dt) {
        if ((wait -= dt) <= 0) { var p = spot(); launch(p[0], p[1], null, null, (o.scale || 1) * R(.72, 1.12)); if (open > 0) { open--; wait = R(.25, .5); } else { wait = R(1.1, 2.2) * (o.pace || 1); if (Math.random() < .16) open = 2; } }
        // Faded in fewer, stronger steps: tiny ones round to nothing and would leave grey ghosts on the sky.
        fade += dt; if (fade > .06) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,' + (1 - Math.exp(-5.4 * fade)) + ')'; g.fillRect(0, 0, W, H); fade = 0; } g.globalCompositeOperation = 'lighter';
        shells = shells.filter(function (r) {
          r.k += dt / r.d; var k = Math.min(1, r.k), e = 1 - Math.pow(1 - k, 2); r.px = r.x; r.py = r.y; r.x = r.x0 + (r.tx - r.x0) * e + Math.sin(r.w + k * 9) * 1.6; r.y = r.y0 + (r.ty - r.y0) * e;
          g.strokeStyle = 'rgba(214,240,255,' + .75 * (1 - k * .75) + ')'; g.lineWidth = 1.7 - k; g.beginPath(); g.moveTo(r.px, r.py); g.lineTo(r.x, r.y); g.stroke();
          if (r.k >= 1) { burst(r.x, r.y, r.kind, r.col, r.s); return false; } return true;
        });
        S = S.filter(function (p) {
          p.t += dt; var u = p.t / p.life; if (u >= 1) return false; var f = Math.exp(-p.d * dt); p.vx *= f; p.vy = p.vy * f + p.gr * dt * (1 - f * .2); p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt + p.gr * u * dt * .5;
          var al = u < .5 ? 1 : 1 - (u - .5) * 2, tw = u > p.tw; if (tw && Math.random() < .5) al *= .12; // glitters before it goes out
          g.strokeStyle = 'rgba(' + mix(p.c[0], p.c[1], Math.min(1, u * 5)) + ',' + al * .95 + ')'; g.lineWidth = Math.max(.5, p.w * (1 - u * .55)); g.beginPath(); g.moveTo(p.px, p.py); g.lineTo(p.x + .01, p.y); g.stroke();
          if (tw && Math.random() < .035) { g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(p.x, p.y, p.w * 1.15, 0, TAU); g.fill(); }
          return true;
        });
        glow = glow.filter(function (x) { return (x.l -= dt * 1.25) > 0; });
        idle = S.length || shells.length ? 0 : idle + dt; if (idle > 1.4) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, lay.width, lay.height); g.restore(); idle = 0; }
      },
      draw: function (c) {
        c.save(); c.globalCompositeOperation = 'lighter';
        glow.forEach(function (x) { var r = c.createRadialGradient(x.x, x.y, 0, x.x, x.y, x.r); r.addColorStop(0, rgba(x.c, .34 * x.l * x.l)); r.addColorStop(.45, rgba(x.c, .1 * x.l)); r.addColorStop(1, rgba(x.c, 0)); c.fillStyle = r; c.fillRect(x.x - x.r, x.y - x.r, x.r * 2, x.r * 2); });
        b.clearRect(0, 0, soft.width, soft.height); b.drawImage(lay, 0, 0, soft.width, soft.height); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
        c.globalAlpha = .85; c.drawImage(soft, 0, 0, W, H); c.globalAlpha = 1; c.drawImage(lay, 0, 0, W, H); c.restore();
      }
    };
  }
  // Rooftops at midnight, with windows switching on and off.
  function skyline(W, H, base, tall) {
    var rnd = seeded(77), c = document.createElement('canvas'), q = 2; c.width = W * q; c.height = H * q; var g = c.getContext('2d'); g.scale(q, q); var win = [], WC = ['#FFD23F', '#FFF3C4', '#FFB3D7', '#FFD23F'];
    [['#1A2F9E', .55, 40, 80], ['#0B1450', 1, 44, 96]].forEach(function (L, l) {
      var x = -10;
      while (x < W + 10) {
        var w = L[2] + rnd() * (L[3] - L[2]), h = tall * (l ? .3 + rnd() * .42 : .58 + rnd() * .46), y = base - h, top = rnd();
        g.fillStyle = L[0]; g.fillRect(x, y, w, h + 2);
        if (top > .5) { g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + w / 2, y - w * .32); g.lineTo(x + w + 4, y); g.fill(); }
        else if (top > .3) { g.beginPath(); g.arc(x + w / 2, y, w * .26, Math.PI, 0); g.fill(); }
        else if (top > .15) g.fillRect(x + w * .2, y - 9, w * .6, 9);
        for (var wy = y + 11; wy < base - 8; wy += 14) for (var wx = x + 8; wx < x + w - 10; wx += 13) if (rnd() > (l ? .5 : .72)) { var lit = [wx, wy, l ? .95 : .5, WC[Math.floor(rnd() * 4)]]; if (rnd() > .86) win.push(lit); else { g.globalAlpha = lit[2]; g.fillStyle = lit[3]; g.fillRect(wx, wy, 5, 6.5); g.globalAlpha = 1; } }
        x += w + (l ? 3 + rnd() * 16 : 0);
      }
    });
    return function (g, t) { g.drawImage(c, 0, 0, W, H); win.forEach(function (w, i) { if (Math.sin(t * .5 + i * 2.4) > -.2) { g.globalAlpha = w[2]; g.fillStyle = w[3]; g.fillRect(w[0], w[1], 5, 6.5); g.globalAlpha = 1; } }); };
  }
  // Confetti and paper streamers blown out of a horn.
  function Confetti() {
    var P = [], C = ['#FFD23F', '#FF5A4D', '#38D6A5', '#FFFFFF', '#FF8FC7', '#5AB8FF'];
    return {
      blow: function (x, y, a, n, v) { for (var i = 0; i < n; i++) { var b = a + R(-.34, .34), k = R(.35, 1) * v; P.push({ x: x, y: y, vx: Math.cos(b) * k, vy: Math.sin(b) * k, r: R(3, 6.5), a: R(0, TAU), s: R(-7, 7), c: pick(C), round: Math.random() < .5, l: R(2.2, 4) }); } },
      step: function (dt) { var d = Math.exp(-1.15 * dt); P = P.filter(function (p) { p.vx *= d; p.vy = p.vy * d + 210 * dt; p.x += (p.vx + Math.sin(p.a) * 22) * dt; p.y += p.vy * dt; p.a += p.s * dt; p.l -= dt; return p.l > 0; }); },
      draw: function (g) { P.forEach(function (p) { g.save(); g.globalAlpha = Math.min(1, p.l * 1.6); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; if (p.round) { g.scale(1, .35 + .65 * Math.abs(Math.cos(p.a))); g.beginPath(); g.arc(0, 0, p.r * .8, 0, TAU); g.fill(); } else g.fillRect(-p.r, -p.r * .4, p.r * 2, p.r * .8); g.restore(); }); }
    };
  }
  // A torotot: a striped paper horn with a fringe at the mouth end. It swells a little when blown.
  function horn(g, x, y, a, len, cols, puff) {
    var bell = len * .2 * (1 + puff * .16), n = 7; g.save(); g.translate(x, y); g.rotate(a); g.scale(1 + puff * .05, 1);
    for (var i = 0; i < n; i++) { var p = i / n, q = (i + 1) / n, r1 = 5 + (bell - 5) * p, r2 = 5 + (bell - 5) * q, k = len * .05; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.moveTo(len * p, -r1); g.lineTo(len * q, -r2); g.quadraticCurveTo(len * q + k * q * 1.6, 0, len * q, r2); g.lineTo(len * p, r1); g.quadraticCurveTo(len * p + k * p * 1.6, 0, len * p, -r1); g.fill(); }
    g.fillStyle = '#0E1A5E'; g.beginPath(); g.ellipse(len, 0, bell * .3, bell, 0, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-len * .1, -5); g.lineTo(4, -7); g.lineTo(4, 7); g.lineTo(-len * .1, 5); g.closePath(); g.fill(); g.restore();
  }
  // New Year in ice blue, taken from the logo: star flares, soft clouds, chrome on a deep blue sky.
  function flare(g, x, y, r, a, glow) { // the star sparkle from the logo
    var q = g.createRadialGradient(x, y, 0, x, y, r * .72); q.addColorStop(0, rgba(glow, .7 * a)); q.addColorStop(1, rgba(glow, 0)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r * .72, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,' + a + ')'; g.beginPath(); for (var i = 0; i < 4; i++) { var t = i * TAU / 4, n = t + TAU / 8, m = t + TAU / 4; if (!i) g.moveTo(x + Math.cos(t) * r, y + Math.sin(t) * r); g.quadraticCurveTo(x + Math.cos(n) * r * .07, y + Math.sin(n) * r * .07, x + Math.cos(m) * r, y + Math.sin(m) * r); } g.fill();
  }
  function flares(W, H, n, low) {
    var S = []; for (var i = 0; i < n; i++) S.push({ x: R(.03, .97) * W, y: R(.04, low) * H, r: R(8, 30), a: R(0, TAU), s: R(.7, 1.7) });
    return function (g, t) { S.forEach(function (f) { var k = Math.max(0, Math.sin(t * f.s + f.a)); if (k > .05) flare(g, f.x, f.y, f.r * (.5 + .5 * k), k, '#8CCBFF'); }); };
  }
  function clouds(W, H, last) { // three banks of cloud, each drifting at its own pace
    var L = ['#6FAEDD', '#B4DAF3', last].map(function (c, l) { var P = [], x = -80, rnd = seeded(11 + l * 17), k = W < 700 ? .62 : 1; while (x < W + 240) { var r = (34 + rnd() * 44) * k; P.push([x, H - (108 - l * 42) * k + rnd() * 20, r]); x += r * 1.05; } return { c: c, P: P, w: x + 80, v: 5 + l * 4, y: H - (92 - l * 42) * k }; });
    return function (g, t) { L.forEach(function (l) { var o = Math.sin(t * l.v * .012) * 70 - 70; g.fillStyle = l.c; g.beginPath(); l.P.forEach(function (p) { g.moveTo(p[0] + o + p[2], p[1]); g.arc(p[0] + o, p[1], p[2], 0, TAU); }); g.fill(); g.fillRect(0, l.y, W, H - l.y + 2); }); };
  }
  function newYear(small) {
    return function (W, H) {
      var phone = W < 700, sky = small ? null : clouds(W, H, '#F1F8FE'), st = flares(W, H, small ? 6 : phone ? 7 : 13, small ? .8 : .72);
      var fw = Fireworks(W, H, small ? { top: .18, low: .5, scale: .42, pace: 1.5, volley: 1 } : { floor: 60, top: phone ? .05 : .1, low: phone ? .3 : .44, volley: 4, scale: phone ? .62 : 1 });
      return {
        step: fw.step, draw: function (g, t) { fw.draw(g); st(g, t); if (sky) sky(g, t); },
        tap: function (x, y) { fw.launch(x, Math.min(y, H * .7), null, null, small ? .6 : phone ? .75 : 1.15); },
        still: function () { [[.13, .3, 'peony'], [.86, .24, 'chrys'], [.8, .5, 'willow']].forEach(function (q, i) { fw.burst(W * q[0], H * q[1], q[2], FW_COL[i], small ? .42 : phone ? .55 : .9); }); for (var i = 0; i < 26; i++) fw.step(.03); }
      };
    };
  }
  // The banner: the year as chrome foil balloons floating over the clouds.
  function yearShow(year) {
    return function (W, H) {
      var phone = W < 760, sky = clouds(W, H, '#D3ECFB'), st = flares(W, H, phone ? 5 : 9, .8), fw = Fireworks(W, H, { floor: 70, wide: true, top: .08, low: .34, scale: phone ? .42 : .66, pace: 1.1, volley: 1 });
      var fs = phone ? Math.min(150, W * .36) : Math.min(290, W * .2), cx = phone ? W / 2 : W * .735, cy = phone ? H - 236 : H * .42, G = [], hopT = 9;
      var TONE = [['#E9FBFF', '#7FC9F5', '#2F6FD0', '#BDF1FF', '#4C8BE6'], ['#FFFFFF', '#BFE8FB', '#5E9BE0', '#F2FCFF', '#8CC4F2'], ['#E3ECFF', '#8FB0F7', '#2B4C9E', '#CFE0FF', '#5B80DE'], ['#F4FDFF', '#A9ECFC', '#3C8FD0', '#E0FAFF', '#6CC0EC']];
      function build() { // each digit is drawn once, then only moved
        G = String(year).split('').map(function (ch, n) {
          var c = document.createElement('canvas'), q = 2, w = fs * .95, h = fs * 1.25; c.width = w * q; c.height = h * q; var g = c.getContext('2d'); g.scale(q, q); g.font = '400 ' + fs + "px 'Bagel Fat One', 'Arial Black', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; var T = TONE[n % 4], x = w / 2, y = h / 2;
          var f = g.createLinearGradient(w * .2, h * .1, w * .8, h * .92); f.addColorStop(0, T[0]); f.addColorStop(.22, T[1]); f.addColorStop(.42, T[2]); f.addColorStop(.52, T[3]); f.addColorStop(.7, T[1]); f.addColorStop(.86, T[4]); f.addColorStop(1, T[0]);
          g.strokeStyle = T[2]; g.lineWidth = fs * .075; g.strokeText(ch, x, y + fs * .012); g.strokeStyle = T[3]; g.lineWidth = fs * .045; g.strokeText(ch, x, y); g.fillStyle = f; g.fillText(ch, x, y);
          g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = fs * .022; g.save(); g.translate(-fs * .022, -fs * .028); g.strokeText(ch, x, y); g.restore(); g.fillStyle = 'rgba(255,255,255,.32)'; g.beginPath(); g.ellipse(x - fs * .12, y - fs * .22, fs * .3, fs * .1, -.5, 0, TAU); g.fill();
          return { c: c, w: w, h: h, t: T };
        });
      }
      build(); if (document.fonts && document.fonts.load) document.fonts.load("40px 'Bagel Fat One'").then(build).catch(function () {});
      var pull = [0, 0, 0, 0], intro = 0;
      return {
        step: function (dt) { fw.step(dt); intro = Math.min(1, intro + dt * .7); hopT += dt; pull = pull.map(function (p) { return p * Math.exp(-1.6 * dt); }); },
        draw: function (g, t) {
          fw.draw(g); st(g, t); var gap = fs * .62;
          G.forEach(function (d, n) {
            var e = 1 - Math.pow(1 - Math.max(0, Math.min(1, intro * 1.6 - n * .15)), 3), x = cx + (n - 1.5) * gap, y = cy + (1 - e) * H * .8 + Math.sin(t * 1.1 + n * 1.3) * fs * .045 + (n % 2 ? fs * .06 : -fs * .02) - pull[n] * fs * .3, a = Math.sin(t * .8 + n) * .05 + pull[n] * .2 * (n % 2 ? 1 : -1);
            g.strokeStyle = d.t[4]; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y + fs * .36); g.bezierCurveTo(x + Math.sin(t + n) * 14, y + fs * .62, x - Math.sin(t + n) * 16, y + fs * .9, cx + (n - 1.5) * gap * .7, H); g.stroke();
            g.save(); g.translate(x, y); g.rotate(a); g.drawImage(d.c, -d.w / 2, -d.h / 2, d.w, d.h); g.restore(); var k = Math.max(0, Math.sin(t * 1.4 + n * 2)); if (k > .1) flare(g, x + fs * (n % 2 ? .2 : -.2), y - fs * .27, fs * .16 * k, k, '#8FC3FF');
          });
          sky(g, t);
        },
        tap: function (x, y) { G.forEach(function (d, n) { if (Math.abs(x - (cx + (n - 1.5) * fs * .62)) < fs * .34 && Math.abs(y - cy) < fs * .6) pull[n] = 1; }); fw.launch(x, y, null, null, .7); },
        still: function () { intro = 1; fw.burst(W * .62, H * .24, 'peony', FW_COL[0], phone ? .4 : .62); for (var i = 0; i < 24; i++) fw.step(.03); }
      };
    };
  }

  /* ---------- Christmas: a lit street under the snow ---------- */
  function snowfall(W, H, n) {
    var F = []; for (var i = 0; i < n; i++) { var z = R(.35, 1); F.push({ x: R(0, W), y: R(0, H), z: z, a: R(0, TAU) }); }
    return { step: function (dt) { F.forEach(function (f) { f.a += dt * 1.2; f.y += (22 + 46 * f.z) * dt; f.x += Math.sin(f.a) * 14 * f.z * dt + 5 * dt; if (f.y > H + 4) { f.y = -5; f.x = R(0, W); } if (f.x > W + 5) f.x = -5; }); },
      draw: function (g) { F.forEach(function (f) { g.fillStyle = 'rgba(255,250,238,' + (.25 + .6 * f.z) + ')'; g.beginPath(); g.arc(f.x, f.y, .7 + 2 * f.z, 0, TAU); g.fill(); }); } };
  }
  function christmas(small) {
    return function (W, H) {
      var s = snowfall(W, H, small ? 26 : W < 700 ? 46 : 100), rnd = seeded(31), houses = [], x = -20, phone = W < 700;
      var back = new Path2D('M0 78Q170 14 360 62T740 54T1200 70V130H0Z'), front = new Path2D('M0 98Q220 44 460 86T900 78T1200 96V130H0Z');
      while (x < W + 40) { var w = 46 + rnd() * 34; houses.push({ x: x, w: w, h: 38 + rnd() * 30, roof: 18 + rnd() * 14, p: rnd() * 9, c: pick2(rnd, ['#0C2A20', '#0F3226', '#0A231B']), star: rnd() > .6 }); x += w + 8 + rnd() * 30; }
      return {
        step: function (dt) { s.step(dt); },
        draw: function (g, t) {
          s.draw(g); if (small) return;
          g.save(); g.translate(0, H - 120); g.scale(W / 1200, 1); g.fillStyle = 'rgba(191,216,204,.35)'; g.fill(back); g.restore();
          var base = H - 28;
          houses.forEach(function (h) {
            var y = base - h.h - 26; g.fillStyle = h.c; g.fillRect(h.x, y, h.w, h.h + 40);
            g.fillStyle = '#081C15'; g.beginPath(); g.moveTo(h.x - 6, y); g.lineTo(h.x + h.w / 2, y - h.roof); g.lineTo(h.x + h.w + 6, y); g.fill();
            g.strokeStyle = '#FFF6E3'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(h.x - 6, y); g.lineTo(h.x + h.w / 2, y - h.roof); g.lineTo(h.x + h.w + 6, y); g.stroke();
            [.2, .6].forEach(function (k, i) { var on = .72 + .28 * Math.sin(t * 1.7 + h.p + i * 3); g.fillStyle = 'rgba(255,205,105,' + on + ')'; g.fillRect(h.x + h.w * k, y + 12, h.w * .2, 13); g.strokeStyle = h.c; g.lineWidth = 1.4; g.beginPath(); g.moveTo(h.x + h.w * (k + .1), y + 12); g.lineTo(h.x + h.w * (k + .1), y + 25); g.stroke(); });
            var cols = ['#F2B83A', '#E4474F', '#7FE0AE']; for (var b = 0; b < 6; b++) { g.fillStyle = cols[(b + Math.floor(t * 1.5 + h.p)) % 3]; g.beginPath(); g.arc(h.x + 4 + b * (h.w - 8) / 5, y + 5 + Math.sin(b / 5 * Math.PI) * 4, 1.9, 0, TAU); g.fill(); }
            if (h.star) { g.save(); g.translate(h.x + h.w / 2, y - h.roof - 9); g.fillStyle = 'rgba(242,184,58,' + (.2 + .15 * Math.sin(t * 3 + h.p)) + ')'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); star(g, 7, '#F2B83A'); g.restore(); }
          });
          g.save(); g.translate(0, H - 120); g.scale(W / 1200, 1); g.fillStyle = '#FFF6E3'; g.fill(front); g.restore();
        }
      };
    };
  }
  function pick2(rnd, a) { return a[Math.floor(rnd() * a.length)]; }
  function star(g, r, c) { g.fillStyle = c; g.beginPath(); for (var i = 0; i < 10; i++) { var a = i * TAU / 10 - Math.PI / 2, q = i % 2 ? r * .42 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); }
  // The parol: same drawing as the still one, with bulbs that chase round the ring.
  function parol(host) {
    function pt(r, a) { a = a * Math.PI / 180; return (210 + r * Math.sin(a)).toFixed(1) + ' ' + (190 - r * Math.cos(a)).toFixed(1); }
    var o = '<circle class="pg" cx="210" cy="190" r="172" fill="#F2B83A" opacity=".16"/><path d="M210 0V44" stroke="#F2B83A" stroke-width="3"/>', C = ['#F2B83A', '#E4474F', '#FFF6E3', '#4FB286'], k, p;
    for (k = 0; k < 40; k++) { p = pt(146, k * 9).split(' '); o += '<circle class="pb" style="animation-delay:-' + (k % 8 * .2).toFixed(1) + 's" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (k % 2 ? 5 : 6.5) + '" fill="' + C[k % 4] + '"/>'; }
    o += '<circle cx="210" cy="190" r="128" fill="#123D2D" stroke="#F2B83A" stroke-width="4"/>';
    for (k = 0; k < 5; k++) { var a = k * 72; o += '<path d="M' + pt(58, a + 36) + 'L' + pt(112, a + 22) + 'L' + pt(112, a + 50) + 'Z" fill="#2F8F66"/><g class="pf" style="animation-delay:-' + (k * .5) + 's"><path d="M210 190L' + pt(124, a) + 'L' + pt(50, a - 36) + 'Z" fill="#E4474F"/><path d="M210 190L' + pt(124, a) + 'L' + pt(50, a + 36) + 'Z" fill="#B31B26"/><path d="M' + pt(58, a) + 'L' + pt(96, a) + '" stroke="#FFD877" stroke-width="5" stroke-linecap="round"/></g>'; }
    o += '<circle cx="210" cy="190" r="26" fill="#F2B83A"/><circle cx="210" cy="190" r="15" fill="#FFF6E3"/>';
    [-84, 84].forEach(function (d) { var x = 210 + d, s = ''; for (var t = -3; t < 4; t++) s += '<path d="M' + x + ' 360L' + (x + t * 8) + ' ' + (420 - Math.abs(t) * 5) + '" stroke="' + (t % 2 ? '#FFF6E3' : '#F2B83A') + '" stroke-width="4" stroke-linecap="round"/>'; o += '<g class="pt" style="transform-origin:' + x + 'px 306px"><path d="M' + x + ' 306q' + (d < 0 ? -10 : 10) + ' 26 0 44" stroke="#F2B83A" stroke-width="4" fill="none"/><circle cx="' + x + '" cy="352" r="11" fill="#E4474F"/>' + s + '</g>'; });
    var d = document.createElement('div'); d.className = 'parol'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = '<svg viewBox="0 0 420 430">' + o + '</svg>'; host.appendChild(d); added.push(d);
  }

  /* ---------- Halloween: bats, a rising ghost, fog and eyes in the dark ---------- */
  function bat(g, x, y, s, flap, c) {
    var u = Math.sin(flap) * 9; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.moveTo(0, 5);
    [1, -1].forEach(function (d) { g.moveTo(0, 6); g.quadraticCurveTo(d * 3, 2, d * 3, -5); g.lineTo(d * 1.2, -2); g.lineTo(0, -2); g.moveTo(0, 6); g.quadraticCurveTo(d * 5, 1, d * 8, 5 + u * .2); g.quadraticCurveTo(d * 13, u * .4 + 1, d * 17, 5 + u * .6); g.quadraticCurveTo(d * 20, u * .8, d * 26, 3 + u); g.quadraticCurveTo(d * 20, u - 9, d * 10, -3 + u * .5); g.quadraticCurveTo(d * 5, -3, 0, -1); });
    g.fill(); g.restore();
  }
  function halloween(small) {
    return function (W, H) {
      var phone = W < 700, B = []; for (var i = 0; i < (small ? 4 : phone ? 6 : 11); i++) B.push(newBat(true));
      function newBat(any) { var d = Math.random() < .5 ? 1 : -1; return { d: d, x: any ? R(0, W) : d > 0 ? -40 : W + 40, y: R(.06, small ? .8 : .5) * H, s: R(.5, 1.25) * (phone ? .75 : 1), v: R(55, 130), a: R(0, 9), f: R(9, 14) }; }
      var gh = { x: W * .3, k: -.4 };
      return {
        step: function (dt) { B.forEach(function (b, i) { b.a += dt; b.x += b.d * b.v * dt; b.y += Math.sin(b.a * 1.7) * 24 * dt; if (b.x < -60 || b.x > W + 60) B[i] = newBat(false); }); gh.k += dt * .16; if (gh.k > 1.6) { gh.k = -R(.2, .7); gh.x = R(.08, .92) * W; } },
        draw: function (g) {
          B.forEach(function (b) { bat(g, b.x, b.y, b.s, b.a * b.f, b.s > .95 ? '#0A0612' : '#20123A'); });
          if (!small && gh.k > 0) { // the ghost climbs out from behind the stones and fades
            var y = H - 96 - gh.k * 150, a = Math.min(1, gh.k * 3) * Math.max(0, 1 - Math.max(0, gh.k - .9) / .6) * .85, x = gh.x + Math.sin(gh.k * 7) * 12;
            g.save(); g.translate(x, y); g.globalAlpha = a; g.fillStyle = '#F6EEDC'; g.beginPath(); g.moveTo(-21, 34); g.bezierCurveTo(-24, -30, 24, -30, 21, 34);
            for (var i = 0; i < 4; i++) g.quadraticCurveTo(21 - i * 10.5 - 5.2, 34 + (i % 2 ? -9 : 9) + Math.sin(gh.k * 22 + i) * 3, 21 - (i + 1) * 10.5, 34); g.fill();
            g.fillStyle = '#1B1030'; g.beginPath(); g.ellipse(-7, 1, 3.4, 5, 0, 0, TAU); g.ellipse(7, 1, 3.4, 5, 0, 0, TAU); g.ellipse(0, 13, 3.6, 4.6, 0, 0, TAU); g.fill(); g.restore();
          }
        }
      };
    };
  }
  function hallFront(W, H) {
    var F = [], E = []; for (var i = 0; i < 7; i++) F.push({ x: R(0, W), y: H - R(0, 70), r: R(130, 260), v: R(7, 20) * (i % 2 ? 1 : -1) }); for (i = 0; i < 4; i++) E.push({ x: R(.05, .95) * W, y: H - R(14, 34), k: R(-3, 3) });
    return {
      step: function (dt) { F.forEach(function (f) { f.x += f.v * dt; if (f.x > W + f.r) f.x = -f.r; if (f.x < -f.r) f.x = W + f.r; }); E.forEach(function (e) { e.k += dt; if (e.k > 4.5) { e.k = -R(1, 5); e.x = R(.05, .95) * W; } }); },
      draw: function (g, t) {
        E.forEach(function (e) { if (e.k < 0) return; var o = Math.min(1, e.k * 4, (4.5 - e.k) * 4), bl = (e.k % 1.9) < .12 ? .1 : 1; g.fillStyle = 'rgba(246,150,47,' + o + ')'; g.beginPath(); g.ellipse(e.x - 6, e.y, 3.6, 3 * bl, .3, 0, TAU); g.ellipse(e.x + 6, e.y, 3.6, 3 * bl, -.3, 0, TAU); g.fill(); });
        F.forEach(function (f) { var q = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); q.addColorStop(0, 'rgba(186,160,220,.17)'); q.addColorStop(1, 'rgba(186,160,220,0)'); g.save(); g.translate(0, f.y); g.scale(1, .32); g.translate(0, -f.y); g.fillStyle = q; g.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); g.restore(); });
      }
    };
  }

  /* ---------- Valentine's: petals, and a paper plane carrying the letter ---------- */
  function heartPath(g, r) { g.beginPath(); g.moveTo(0, r * .9); g.bezierCurveTo(-r * 1.6, -r * .1, -r * .7, -r * 1.15, 0, -r * .35); g.bezierCurveTo(r * .7, -r * 1.15, r * 1.6, -r * .1, 0, r * .9); }
  function valentines(small) {
    return function (W, H) {
      var phone = W < 700, P = [], C = ['#E2607F', '#F08CA6', '#C4173F', '#F7B4C4']; for (var i = 0; i < (small ? 14 : phone ? 18 : 38); i++) P.push({ x: R(0, W), y: R(-20, H), r: R(4, 10), a: R(0, TAU), s: R(.6, 1.6), v: R(18, 44), c: pick(C), heart: Math.random() < .3 });
      function at(k) { // one long loop across the page
        return [-60 + (W + 120) * k + Math.sin(k * TAU) * W * .05, H * (small ? .5 : .42) - Math.sin(k * TAU * 1.5) * H * (small ? .28 : .34)];
      }
      var fly = 0;
      return {
        step: function (dt) { fly += dt / (phone ? 9 : 13); if (fly > 1.25) fly = 0; P.forEach(function (p) { p.a += p.s * dt; p.y += p.v * dt; p.x += Math.sin(p.a) * 22 * dt; if (p.y > H + 14) { p.y = -14; p.x = R(0, W); } }); },
        still: function () { fly = .86; },
        draw: function (g) {
          P.forEach(function (p) { g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(p.a) * .8); g.scale(1, p.heart ? 1 : .45 + .55 * Math.abs(Math.cos(p.a))); g.globalAlpha = .8; g.fillStyle = p.c; if (p.heart) heartPath(g, p.r * .8); else { g.beginPath(); g.moveTo(0, -p.r); g.bezierCurveTo(p.r * 1.2, -p.r * .6, p.r * .8, p.r * .9, 0, p.r); g.bezierCurveTo(-p.r * .8, p.r * .9, -p.r * 1.2, -p.r * .6, 0, -p.r); } g.fill(); g.restore(); });
          g.save(); g.strokeStyle = '#C4173F'; g.globalAlpha = .55; g.lineWidth = 2; g.setLineDash([2, 9]); g.lineCap = 'round'; g.beginPath(); var a = Math.max(0, fly - .4), first = true; for (var k = a; k <= Math.min(1, fly - .012); k += .008) { var q = at(k); first ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); first = false; } g.stroke(); g.restore();
          if (fly < 1) { var p = at(fly), n = at(fly + .006), an = Math.atan2(n[1] - p[1], n[0] - p[0]); g.save(); g.translate(p[0], p[1]); g.rotate(an); g.scale(small ? .8 : 1.15, small ? .8 : 1.15); g.fillStyle = '#fff'; g.strokeStyle = '#C4173F'; g.lineWidth = 1.4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(24, 0); g.lineTo(-18, -15); g.lineTo(-9, 0); g.lineTo(-18, 13); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#F6CAD4'; g.beginPath(); g.moveTo(24, 0); g.lineTo(-9, 0); g.lineTo(-13, 11); g.closePath(); g.fill(); g.stroke(); g.translate(-2, -4); g.fillStyle = '#C4173F'; heartPath(g, 3.6); g.fill(); g.restore(); }
        }
      };
    };
  }

  /* ---------- Summer: rolling sea, turning sun, gulls and a vinta ---------- */
  function vinta(g, s) {
    g.save(); g.scale(s, s); g.fillStyle = '#7A4A21'; g.beginPath(); g.moveTo(-58, -4); g.quadraticCurveTo(0, 22, 62, -10); g.lineTo(50, 9); g.quadraticCurveTo(0, 26, -46, 9); g.closePath(); g.fill();
    g.strokeStyle = '#5A3415'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(2, 4); g.lineTo(2, -96); g.moveTo(-50, 18); g.lineTo(48, 18); g.stroke();
    var cols = ['#FF6B4A', '#FFC533', '#12355B', '#F58BB0', '#1FA3B8', '#FFC533', '#FF6B4A']; g.save(); g.beginPath(); g.moveTo(-34, -14); g.quadraticCurveTo(-24, -60, -8, -112); g.quadraticCurveTo(34, -78, 54, -22); g.quadraticCurveTo(8, -28, -34, -14); g.closePath(); g.clip();
    cols.forEach(function (c, i) { g.fillStyle = c; g.beginPath(); g.moveTo(-8, -114); g.lineTo(-36 + i * 13.2, 0); g.lineTo(-36 + (i + 1) * 13.2, 0); g.closePath(); g.fill(); }); g.restore(); g.restore();
  }
  function gull(g, x, y, s, a) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = '#12355B'; g.lineWidth = 2.6; g.lineCap = 'round'; var f = Math.sin(a) * 5; g.beginPath(); g.moveTo(-15, -4 - f); g.quadraticCurveTo(-7, -9 - f, 0, 0); g.quadraticCurveTo(7, -9 - f, 15, -4 - f); g.stroke(); g.restore(); }
  function cloud(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(0, 0, 22, 0, TAU); g.arc(26, -10, 28, 0, TAU); g.arc(56, 0, 21, 0, TAU); g.rect(0, 0, 56, 21); g.fill(); g.restore(); }
  function seaAt(x, t, L) { return Math.sin(x * L[0] + t * L[1]) * L[2] + Math.sin(x * L[0] * .47 - t * L[1] * .6) * L[2] * .55; }
  function summer(small) {
    return function (W, H) {
      var phone = W < 700, k = phone ? .7 : 1, C = [], G = []; for (var i = 0; i < (phone ? 2 : 4); i++) C.push({ x: R(0, W), y: R(.12, .42) * H, s: R(.6, 1.2) * k, v: R(5, 12) }); for (i = 0; i < 4; i++) G.push({ x: R(0, W), y: R(.12, .5) * H, a: R(0, 9), v: R(28, 50), s: R(.6, 1) * k });
      var boat = W * (phone ? .16 : .56);
      return {
        step: function (dt) { C.forEach(function (c) { c.x += c.v * dt; if (c.x > W + 40) c.x = -110; }); G.forEach(function (b) { b.a += dt * 5; b.x -= b.v * dt; b.y += Math.sin(b.a * .3) * 6 * dt; if (b.x < -30) { b.x = W + 30; b.y = R(.12, .5) * H; } }); boat += dt * 9; if (boat > W + 90) boat = -90; },
        draw: function (g, t) {
          if (!small) { // the sun
            var sz = phone ? 250 : 500, sx = phone ? W + 24 - sz / 2 : W - Math.max(-70, W / 2 - 640) - sz / 2, sy = (phone ? 84 : 128) + sz / 2, u = sz / 560; g.save(); g.translate(sx, sy); g.scale(u, u); g.save(); g.rotate(t * .06); g.strokeStyle = '#FFC533'; g.lineWidth = 22; g.lineCap = 'round'; for (var i = 0; i < 18; i++) { g.rotate(TAU / 18); g.beginPath(); g.moveTo(0, -206); g.lineTo(0, (i % 2 ? -262 : -240) - Math.sin(t * 2 + i) * 6); g.stroke(); } g.restore(); g.fillStyle = '#FFC533'; g.beginPath(); g.arc(0, 0, 172, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,158,44,.5)'; g.lineWidth = 12; g.stroke(); g.restore();
          }
          C.forEach(function (c) { cloud(g, c.x, c.y, c.s); }); G.forEach(function (b) { gull(g, b.x, b.y, b.s, b.a); }); if (small) return;
          var L = [[.013, .8, 13 * k, 150 * k, '#5CC9D6'], [.015, -1, 12 * k, 104 * k, '#1FA3B8'], [.008, .35, 9 * k, 46 * k, '#FFE7B0']];
          L.forEach(function (l, j) {
            if (j === 1) { var by = H - l[3] + seaAt(boat, t, l) - 15 * k, slope = (seaAt(boat + 20, t, l) - seaAt(boat - 20, t, l)) / 40; g.save(); g.translate(boat, by); g.rotate(slope * .8); vinta(g, phone ? .62 : 1.05); g.restore(); }
            g.fillStyle = l[4]; g.beginPath(); g.moveTo(0, H); for (var x = 0; x <= W + 8; x += 8) g.lineTo(x, H - l[3] + seaAt(x, t, l)); g.lineTo(W + 8, H); g.fill();
            if (j === 1) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5; g.lineCap = 'round'; for (var q = 0; q < W; q += 150) { var o = (q + t * 16) % (W + 150) - 40, yy = H - l[3] + 26 + (q % 4) * 5; g.beginPath(); g.moveTo(o, yy); g.quadraticCurveTo(o + 13, yy - 6, o + 26, yy); g.stroke(); } }
            if (j === 2) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5; g.beginPath(); for (x = 0; x <= W + 8; x += 8) g.lineTo(x, H - l[3] + seaAt(x, t, l) - 1); g.stroke(); }
          });
        }
      };
    };
  }

  /* ---------- Home page banner ---------- */
  var gift = function (x, y, w, h, c, r) { return '<g transform="translate(' + x + ' ' + y + ')"><rect width="' + w + '" height="' + h + '" rx="3" fill="' + c + '"/><path d="M' + w / 2 + ' 0V' + h + '" stroke="' + r + '" stroke-width="6"/><path d="M' + w / 2 + ' 0q-14-16-15-4 2 6 15 4 13 2 15-4-1-12-15 4z" fill="' + r + '"/></g>'; };
  function jeep() {
    function wheel(x) { return '<g class="bw" style="transform-origin:' + x + 'px 292px"><circle cx="' + x + '" cy="292" r="24" fill="#0A1812"/><circle cx="' + x + '" cy="292" r="12" fill="#CFD8D3"/><path d="M' + x + ' 280V304M' + (x - 12) + ' 292H' + (x + 12) + '" stroke="#0A1812" stroke-width="3"/></g>'; }
    var pass = ''; [0, 1, 2, 3].forEach(function (i) { var x = 648 + i * 46; pass += '<rect x="' + x + '" y="196" width="38" height="34" rx="4" fill="#FFD98A"/><circle cx="' + (x + 19) + '" cy="215" r="9" fill="' + ['#8A5A36', '#6B4226', '#9C6B43', '#7A4A2B'][i] + '"/><path d="M' + (x + 6) + ' 230q13-16 26 0z" fill="' + ['#C8232C', '#1F6B4C', '#F2B83A', '#fff'][i] + '"/><path d="M' + (x + 10) + ' 210q9-17 18-1z" fill="#C8232C"/><circle cx="' + (x + 28) + '" cy="203" r="3" fill="#fff"/>'; });
    return '<g class="bj">' + gift(660, 126, 44, 38, '#C8232C', '#F2B83A') + gift(712, 112, 52, 52, '#FFF6E3', '#C8232C') + gift(772, 132, 40, 32, '#F2B83A', '#C8232C') +
      '<path d="M632 164H846q18 2 22 26l4 24H632z" fill="#1F6B4C"/><path d="M628 158H850v9H628z" fill="#F2B83A"/>' + pass + '<path d="M834 190h24l10 36h-34z" fill="#BFE3F0"/>' +
      '<path d="M622 230H886q42 2 46 30l2 24H622z" fill="#C8232C"/><path d="M622 244H930M622 262H934" stroke="#F2B83A" stroke-width="4"/><path d="M640 253h190" stroke="#FFF6E3" stroke-width="5" stroke-dasharray="5 11" stroke-linecap="round"/><rect x="612" y="280" width="330" height="9" rx="4" fill="#CFD8D3"/><rect x="926" y="246" width="12" height="20" rx="3" fill="#CFD8D3"/><circle class="bh" cx="931" cy="256" r="9" fill="#FFF1B8"/><path class="bh" d="M938 250L1080 226V300L938 264z" fill="#FFF1B8" opacity=".2"/>' +
      '<g transform="translate(884 222)"><circle r="16" fill="#F2B83A" opacity=".35"/><path d="M0-14 4-4 14-4 6 3 9 13 0 7-9 13-6 3-14-4-4-4z" fill="#F2B83A"/></g>' + wheel(690) + wheel(880) + '</g>';
  }
  var ART = {
    christmas: function () {
      var h = '', i, C = ['#17493A', '#123D2D', '#1B5241'];
      for (i = 0; i < 11; i++) { var x = i * 112 - 20, t = 96 + (i * 47) % 58; h += '<g opacity="' + (x < 560 ? .32 : 1) + '"><path d="M' + x + ' 300V' + t + 'l50-34 50 34V300z" fill="' + C[i % 3] + '"/>' + [0, 1].map(function (r) { return [0, 1].map(function (c) { return '<rect class="bl" style="animation-delay:-' + ((i * 3 + r * 5 + c * 2) % 7) + 's" x="' + (x + 20 + c * 36) + '" y="' + (t + 18 + r * 46) + '" width="22" height="26" fill="#F2B83A"/>'; }).join(''); }).join('') + '</g>'; }
      var b = '';
      for (i = 0; i < 8; i++) { b += '<path d="M' + i * 150 + ' 8Q' + (i * 150 + 75) + ' 52 ' + (i + 1) * 150 + ' 8" fill="none" stroke="#04110B" stroke-width="2.5"/>'; for (var j = 0; j < 6; j++) { var q = (j + .5) / 6; b += '<circle class="bb" style="animation-delay:-' + ((i + j) % 4 * .4) + 's" cx="' + (i * 150 + q * 150).toFixed(0) + '" cy="' + (8 + 88 * q * (1 - q) + 6).toFixed(1) + '" r="5.5" fill="' + ['#F2B83A', '#E4474F', '#FFF6E3', '#4FB286'][(i + j) % 4] + '"/>'; } }
      return '<rect width="1200" height="340" fill="#0A2219"/>' + h + b + '<rect y="300" width="1200" height="40" fill="#07150F"/><path class="bd" d="M0 320H1400" stroke="#F2B83A" stroke-width="4" stroke-dasharray="46 34" opacity=".7"/>' + jeep();
    },
    halloween: function () {
      function pumpkin(x, y, s, d) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><ellipse cx="0" cy="62" rx="82" ry="12" fill="#0A0612"/><path d="M-6-46q-4-22 12-30l8 8q-10 6-8 22z" fill="#5C8A3A"/><ellipse cx="-38" rx="38" ry="50" fill="#D9741C"/><ellipse cx="38" rx="38" ry="50" fill="#D9741C"/><ellipse rx="44" ry="56" fill="#F0882B"/><g class="bc" style="animation-delay:-' + d + 's" fill="#FFE27A"><path d="M-46-8l16-20 14 20zM16-8l14-20 16 20zM-6 8L0-4 6 8z"/><path d="M-52 16Q0 40 52 16 40 48 26 46l-6-10-10 14-10-8-10 8-10-14-6 10Q-40 48-52 16z"/></g></g>'; }
      var f = ''; for (var i = 0; i < 40; i++) f += '<path d="M' + (i * 31) + ' 340V214l7-16 7 16V340z"/>';
      return '<defs><linearGradient id="sbh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A1547"/><stop offset="1" stop-color="#6A2B55"/></linearGradient></defs><rect width="1200" height="340" fill="url(#sbh)"/><circle cx="880" cy="118" r="92" fill="#F6A84B"/><circle cx="846" cy="92" r="16" fill="#E08A2C"/><circle cx="914" cy="146" r="22" fill="#E08A2C"/>' +
        '<g class="bg1"><path d="M986 236c-4-88 78-88 74 0l-12-10-12 12-13-12-13 12-12-12z" fill="#F6EEDC"/><ellipse cx="1012" cy="188" rx="5" ry="8" fill="#1B1030"/><ellipse cx="1034" cy="188" rx="5" ry="8" fill="#1B1030"/><ellipse cx="1023" cy="207" rx="5" ry="7" fill="#1B1030"/></g><g fill="#140D22">' + f + '<path d="M0 236h1200v7H0zM0 296h1200v7H0z"/></g><rect y="316" width="1200" height="24" fill="#0A0612"/>' + pumpkin(700, 262, 1, 0) + pumpkin(858, 276, .78, 1.1) + pumpkin(1108, 254, 1.12, .6);
    },
    valentines: function () {
      var h = ''; [[812, 0, 1], [872, 1.3, .7], [762, 2.2, .8], [908, 3, 1.1], [842, 3.8, .6], [782, 4.6, .9]].forEach(function (p, i) { h += '<g class="bv" style="animation-delay:' + p[1] + 's"><path transform="translate(' + p[0] + ' 150) scale(' + p[2] + ')" d="M0 20C-26 2-22-20-8-20 -2-20 0-15 0-12 0-15 2-20 8-20 22-20 26 2 0 20z" fill="' + ['#C4173F', '#F08CA6', '#fff'][i % 3] + '"/></g>'; });
      return '<rect width="1200" height="340" fill="#F08CA6"/><g fill="#F6CAD4" opacity=".55">' + Array.from({ length: 30 }, function (_, i) { return '<circle cx="' + (i % 10 * 130 + (Math.floor(i / 10) % 2) * 65) + '" cy="' + (40 + Math.floor(i / 10) * 120) + '" r="7"/>'; }).join('') + '</g>' +
        '<g class="be"><path d="M686 150L842 50 998 150V320H686z" fill="#A30F32"/>' + h + '<g class="bp"><rect x="712" y="104" width="260" height="180" rx="4" fill="#FFF8F6"/><path d="M738 138h150M738 160h204M738 182h176" stroke="#EFBCC9" stroke-width="6" stroke-linecap="round"/><path transform="translate(934 138) scale(.8)" d="M0 20C-26 2-22-20-8-20 -2-20 0-15 0-12 0-15 2-20 8-20 22-20 26 2 0 20z" fill="#C4173F"/></g><path d="M686 150L842 254 998 150V320H686z" fill="#FFF8F6"/><path d="M686 320L820 232q22-14 44 0L998 320z" fill="#FBE6EA"/><path d="M686 150L842 254 998 150M686 320L820 232q22-14 44 0L998 320" fill="none" stroke="#EFBCC9" stroke-width="2"/><circle cx="842" cy="246" r="25" fill="#C4173F"/><path transform="translate(842 247) scale(.62)" d="M0 20C-26 2-22-20-8-20 -2-20 0-15 0-12 0-15 2-20 8-20 22-20 26 2 0 20z" fill="#7E0A25"/></g>';
    }
  };
  var COPY = {
    christmas: ['Maligayang Pasko', 'Thank you for being with us this year. From all of us at seershop.', 'Browse the shop', '/shop'],
    halloween: ['Happy Halloween', 'No tricks here, just smoother frames.', 'Browse the shop', '/shop'],
    valentines: ["Happy Valentine's Day", 'Something sweet for you and your duo.', 'Browse the shop', '/shop'],
    summer: ['Summer is here', 'Long breaks are made for long gaming sessions.', 'Browse the shop', '/shop']
  };
  // New Year in the shop's own time zone (Philippines, UTC+8).
  function yearInfo() { var now = new Date(Date.now() + 288e5), y = now.getUTCFullYear(), late = now.getUTCMonth() >= 6; return { year: late ? y + 1 : y, at: Date.UTC(late ? y + 1 : y, 0, 1) - 288e5, before: late }; }
  function banner(name, opt, calm) {
    if (page !== 'home') return; var after = document.getElementById('categories'); if (!after) return;
    var ny = name === 'newyear' ? yearInfo() : null, c = ny ? (ny.before ? ['Counting down to New Year', 'A new year and a faster PC, coming right up.'] : ['Manigong Bagong Taon', 'Start ' + ny.year + ' with a faster PC.']).concat(['Browse the shop', '/shop']) : COPY[name]; if (!c) return;
    var s = document.createElement('section'); s.className = 'sbn sbn-' + name; s.setAttribute('aria-label', 'Season greeting');
    s.innerHTML = '<div class="sbn-art">' + (ART[name] ? '<svg viewBox="' + (matchMedia('(max-width:760px)').matches ? { christmas: 598, halloween: 640, valentines: 597 }[name] + ' 0 491 340' : '0 0 1200 340') + '" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">' + ART[name]() + '</svg>' : '') + '</div><div class="wrap"><div class="sbn-t"><h2>' + esc(opt.title || c[0]) + '</h2><p>' + esc(opt.text || c[1]) + '</p>' + (ny && ny.before ? '<div class="sbn-c" role="timer" aria-label="Countdown to New Year"></div>' : '') + '<a class="btn btn-p" href="' + c[3] + '">' + c[2] + '</a></div></div>';
    after.parentNode.insertBefore(s, after.nextSibling); added.push(s);
    var art = s.querySelector('.sbn-art');
    if (ny) stage(art, yearShow(String(ny.year)), calm);
    if (name === 'summer') stage(art, function (W, H) { var f = summer(false)(W, H); return f; }, calm);
    var cd = s.querySelector('.sbn-c');
    if (cd) {
      var beat = function () {
        var left = Math.max(0, Math.floor((ny.at - Date.now()) / 1000));
        if (!left) { s.querySelector('h2').textContent = opt.title || 'Manigong Bagong Taon'; s.querySelector('p').textContent = opt.text || 'Start ' + ny.year + ' with a faster PC.'; cd.remove(); clearInterval(iv); return; }
        var v = [[Math.floor(left / 86400), 'days'], [Math.floor(left / 3600) % 24, 'hours'], [Math.floor(left / 60) % 60, 'minutes'], [left % 60, 'seconds']];
        cd.innerHTML = v.map(function (x) { return '<span><b>' + String(x[0]).padStart(2, '0') + '</b><i>' + x[1] + '</i></span>'; }).join('');
      };
      var iv = setInterval(beat, 1000); timers.push(iv); beat();
    }
  }

  /* ---------- Switch on, switch off ---------- */
  var SCENES = { newyear: newYear, christmas: christmas, halloween: halloween, valentines: valentines, summer: summer };
  function clear() { live.forEach(function (f) { f(); }); live = []; timers.forEach(clearInterval); timers = []; added.forEach(function (n) { n.remove(); }); added = []; delete document.documentElement.dataset.scene; }
  window.seerSeason = function (t, calm) {
    clear(); if (!t || !SCENES[t.name]) return;
    if (t.scene !== false) {
      document.documentElement.dataset.scene = '';
      var hero = document.querySelector('.hero'), ph = document.querySelector('.phead');
      if (hero) { stage(hero, SCENES[t.name](false), calm); if (t.name === 'halloween') stage(hero, hallFront, calm, 'front'); if (t.name === 'christmas') parol(hero); }
      else if (ph) stage(ph, SCENES[t.name](true), calm);
    }
    if (t.banner) banner(t.name, t.banner, calm);
  };
})();
