{
  const $ = id => document.getElementById(id);
  const ACC = '#1f45d6', SHADE = '#0a1d6b';

  // ---------- Hero: smooth vs snapped shadow box ----------
  const cv = $('shimmer');
  let playing = !reduceMotion, camX = 0, last = 0, W = 0, H = 0, g = null;
  const st = { texel: 18, speed: 14, outline: true };
  // Tree shadow in world units (pixels at zoom 1): union of circles + trunk band.
  const blobs = [[0, 0, 70], [60, -25, 52], [-55, 18, 48], [25, 45, 44], [-20, -48, 40]];
  const inShadow = (x, y) => {
    for (const [cx, cy, r] of blobs) if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true;
    // trunk shadow: a thin slanted band from the canopy to the tree base
    const t = (x + 150) / 150; if (t > 0 && t < 1) { const yy = 95 - t * 95; if (Math.abs(y - yy) < 9) return true; }
    return false;
  };
  function panel(x0, w, snapped, label) {
    const cx = x0 + w / 2, cy = H / 2 + 6, T = st.texel;
    // camera position in world; the box (grid) origin follows it
    const cam = 90 * Math.sin(camX / 90);
    const origin = snapped ? Math.floor(cam / T) * T : cam;
    g.save(); g.beginPath(); g.rect(x0, 0, w, H); g.clip();
    g.fillStyle = '#d9c99a'; g.fillRect(x0, 0, w, H);
    // world->screen: screen = world - cam + center (view follows camera)
    const sx = wx => wx - cam + cx;
    // cells: index i covers world [origin + i*T, origin + (i+1)*T)
    const i0 = Math.floor((cam - w / 2 - origin) / T) - 1, i1 = Math.ceil((cam + w / 2 - origin) / T) + 1;
    const j0 = Math.floor((-H / 2) / T) - 1, j1 = Math.ceil(H / 2 / T) + 1;
    g.fillStyle = SHADE; g.globalAlpha = .72;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const wx = origin + (i + .5) * T, wy = (j + .5) * T;
      if (inShadow(wx, wy)) g.fillRect(sx(origin + i * T), cy + j * T, T + .5, T + .5);
    }
    g.globalAlpha = .14; g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath();
    for (let i = i0; i <= i1; i++) { const x = sx(origin + i * T); g.moveTo(x, 0); g.lineTo(x, H); }
    for (let j = j0; j <= j1; j++) { const y = cy + j * T; g.moveTo(x0, y); g.lineTo(x0 + w, y); }
    g.stroke(); g.globalAlpha = 1;
    if (st.outline) {
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.setLineDash([5, 4]);
      for (const [bx, by, r] of blobs) { g.beginPath(); g.arc(sx(bx), cy + by, r, 0, 7); g.stroke(); }
      g.setLineDash([]);
    }
    // tree base marker
    g.fillStyle = '#5b3d1e'; g.beginPath(); g.arc(sx(-150), cy + 95, 7, 0, 7); g.fill();
    g.restore();
    g.fillStyle = 'rgba(11,13,18,.78)'; g.fillRect(x0 + 10, 10, Math.min(w - 20, 290), 30);
    g.fillStyle = '#fff'; g.font = '600 14px Inter, sans-serif'; g.fillText(label, x0 + 20, 30);
  }
  function drawHero() {
    if (!g) return;
    const two = W > 560, gap = 8;
    if (two) { const w = (W - gap) / 2; panel(0, w, false, 'Box follows smoothly'); panel(w + gap, w, true, 'Box snapped to whole texels'); }
    else { const z = .6, h = H; g.save(); g.scale(z, z); H = (h - gap) / 2 / z; panel(0, W / z, false, 'Box follows smoothly'); g.translate(0, H + gap / z); panel(0, W / z, true, 'Snapped to whole texels'); H = h; g.restore(); }
  }
  fitCanvas(cv, (ctx, w, h) => { g = ctx; W = w; H = h; drawHero(); });
  function tick(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (playing) { camX += st.speed * dt; drawHero(); } requestAnimationFrame(tick); }
  requestAnimationFrame(tick);
  $('shPlay').textContent = playing ? 'Pause' : 'Play';
  $('shPlay').addEventListener('click', () => { playing = !playing; $('shPlay').textContent = playing ? 'Pause' : 'Play'; });
  $('shTexel').addEventListener('input', e => { st.texel = +e.target.value; $('shTexelO').textContent = st.texel + ' px'; drawHero(); });
  $('shSpeed').addEventListener('input', e => { st.speed = +e.target.value; $('shSpeedO').textContent = st.speed + ' px/s'; });
  $('shTrue').addEventListener('change', e => { st.outline = e.target.checked; drawHero(); });

  // ---------- Milestone 3: box placement, top-down ----------
  const pl = $('place'); let plg, plW, plH;
  function drawPlace() {
    if (!plg) return; const c = plg, W = plW, H = plH;
    const ink = getComputedStyle(document.body).color;
    c.clearRect(0, 0, W, H);
    const s = Math.min(W, H) / 260, ox = W / 2, oy = H / 2;
    const head = +$('plH').value * Math.PI / 180, ahead = +$('plA').value / 100, r = 80;
    const f = [Math.cos(head), Math.sin(head)];
    // village dots for scale
    c.fillStyle = ink; c.globalAlpha = .18;
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { c.beginPath(); c.arc(ox + i * 22 * s, oy + j * 22 * s, 1.6, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    // view wedge
    c.fillStyle = 'rgba(201,79,34,.12)'; c.strokeStyle = 'rgba(201,79,34,.7)'; c.setLineDash([5, 4]);
    c.beginPath(); c.moveTo(ox, oy);
    for (let a = -0.6; a <= 0.6001; a += 0.05) c.lineTo(ox + Math.cos(head + a) * 125 * s, oy + Math.sin(head + a) * 125 * s);
    c.closePath(); c.fill(); c.stroke(); c.setLineDash([]);
    // shadow box (sun azimuth fixed at 35 deg)
    const fx = ox + f[0] * r * ahead * s, fy = oy + f[1] * r * ahead * s, az = 35 * Math.PI / 180;
    c.save(); c.translate(fx, fy); c.rotate(az);
    c.fillStyle = 'rgba(31,69,214,.14)'; c.strokeStyle = ACC; c.lineWidth = 2; c.fillRect(-r * s, -r * s, 2 * r * s, 2 * r * s); c.strokeRect(-r * s, -r * s, 2 * r * s, 2 * r * s);
    c.restore();
    c.fillStyle = ACC; c.beginPath(); c.arc(fx, fy, 4, 0, 7); c.fill();
    // camera
    c.fillStyle = ink; c.beginPath(); c.arc(ox, oy, 6, 0, 7); c.fill();
    c.strokeStyle = ink; c.lineWidth = 2; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + f[0] * 26 * s, oy + f[1] * 26 * s); c.stroke();
    c.font = '13px Inter, sans-serif'; c.fillStyle = ink;
    c.fillText('camera', ox + 10, oy + 18); c.fillStyle = ACC; c.fillText('focus', fx + 8, fy - 8);
  }
  fitCanvas(pl, (ctx, w, h) => { plg = ctx; plW = w; plH = h; drawPlace(); });
  $('plH').addEventListener('input', e => { $('plHO').textContent = e.target.value + '°'; drawPlace(); });
  $('plA').addEventListener('input', e => { $('plAO').textContent = (e.target.value / 100).toFixed(2) + ' r'; drawPlace(); });

  // ---------- Milestone 5: acne and bias, side view ----------
  const ac = $('acne'); let acg, acW, acH;
  function segHit(o, d, a, b) { // ray o + t d against segment a-b, returns t or Infinity
    const ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-9) return Infinity;
    const t = ((a[0] - o[0]) * ey - (a[1] - o[1]) * ex) / den, u = ((a[0] - o[0]) * d[1] - (a[1] - o[1]) * d[0]) / den;
    return t > 0 && u >= 0 && u <= 1 ? t : Infinity;
  }
  function drawAcne() {
    if (!acg) return; const c = acg, W = acW, H = acH;
    const ink = getComputedStyle(document.body).color;
    c.clearRect(0, 0, W, H);
    const elev = +$('acL').value * Math.PI / 180, L = [Math.cos(elev), -Math.sin(elev)]; // light travels right and down (y down)
    const perp = [-L[1], L[0]];
    const bias = +$('acB').value / 100 * 14, nofs = +$('acN').value / 100 * 10, slope = $('acS').checked;
    // ground: flat, then a slope up, then flat. y is screen-down.
    const base = H * .78, g0 = [[0, base], [W * .45, base], [W * .8, base - H * .3], [W, base - H * .3]];
    const vx = W * .25, vh = H * .2; // villager rectangle standing on flat ground
    const vill = [[vx - 7, base], [vx - 7, base - vh], [vx + 7, base - vh], [vx + 7, base]];
    const segs = []; for (let i = 0; i < g0.length - 1; i++) segs.push([g0[i], g0[i + 1]]);
    for (let i = 0; i < 3; i++) segs.push([vill[i], vill[i + 1]]);
    // shadow map: texels along perp; stored depth = first hit from far up the light
    const T = 16, far = 2000;
    const depthOf = p => p[0] * L[0] + p[1] * L[1], uOf = p => p[0] * perp[0] + p[1] * perp[1];
    const stored = u => { const o = [u * perp[0] - far * L[0], u * perp[1] - far * L[1]]; let t = Infinity; for (const [a, b] of segs) t = Math.min(t, segHit(o, L, a, b)); return t === Infinity ? 1e9 : depthOf(o) + t; };
    // stepped stored depth, drawn as dashed steps
    c.strokeStyle = ACC; c.globalAlpha = .55; c.setLineDash([4, 3]); c.lineWidth = 1.2; c.beginPath();
    const us = g0.map(uOf).concat(vill.map(uOf)), umin = Math.min(...us) - T, umax = Math.max(...us) + T;
    for (let k = Math.floor(umin / T); k <= Math.ceil(umax / T); k++) {
      const uc = (k + .5) * T, d = stored(uc);
      if (d > 1e8) continue;
      const p0 = [k * T * perp[0] + d * L[0], k * T * perp[1] + d * L[1]], p1 = [(k + 1) * T * perp[0] + d * L[0], (k + 1) * T * perp[1] + d * L[1]];
      c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]);
    }
    c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    // light rays
    c.strokeStyle = ink; c.globalAlpha = .15; c.beginPath();
    for (let k = -10; k < 30; k++) { const o = [k * 40, 0]; c.moveTo(o[0], o[1]); c.lineTo(o[0] + L[0] * 900, o[1] + L[1] * 900); }
    c.stroke(); c.globalAlpha = 1;
    // ground body
    c.fillStyle = ink; c.globalAlpha = .08; c.beginPath(); c.moveTo(0, H); for (const p of g0) c.lineTo(p[0], p[1]); c.lineTo(W, H); c.fill(); c.globalAlpha = 1;
    // shade the ground surface sample by sample
    for (let i = 0; i < g0.length - 1; i++) {
      const [a, b] = [g0[i], g0[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len]; // outward (up)
      const facing = Math.abs(-(n[0] * L[0] + n[1] * L[1]));
      const bb = bias + (slope ? (1 - facing) * 9 + 1 : 0);
      for (let s = 0; s < len; s += 2) {
        const p = [a[0] + (b[0] - a[0]) * s / len, a[1] + (b[1] - a[1]) * s / len];
        const q = [p[0] + n[0] * nofs, p[1] + n[1] * nofs];
        const lit = depthOf(q) - bb <= stored(Math.floor(uOf(q) / T) * T + T / 2) + .01;
        c.strokeStyle = lit ? '#e8b84a' : SHADE; c.lineWidth = 2.4; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] - n[0] * 8, p[1] - n[1] * 8); c.stroke();
      }
    }
    c.fillStyle = '#8a5a35'; c.fillRect(vx - 7, base - vh, 14, vh); c.beginPath(); c.arc(vx, base - vh - 8, 8, 0, 7); c.fill();
    c.font = '13px Inter, sans-serif'; c.fillStyle = ink; c.fillText('lit', 10, base + 26); c.fillStyle = ACC; c.fillText('stored depth per texel', W * .5, base - H * .42 < 20 ? 20 : 18);
  }
  fitCanvas(ac, (ctx, w, h) => { acg = ctx; acW = w; acH = h; drawAcne(); });
  for (const [id, f] of [['acB', v => (v / 100 * 14 / 16).toFixed(2) + ' texel'], ['acN', v => (v / 100 * 10 / 16).toFixed(2) + ' texel'], ['acL', v => v + '°']])
    $(id).addEventListener('input', e => { $(id + 'O').textContent = f(+e.target.value); drawAcne(); });
  $('acS').addEventListener('change', drawAcne);

  // ---------- Milestone 6: hard vs PCF ----------
  const pc = $('pcf'); let pcg, pcW, pcH;
  function drawPcf() {
    if (!pcg) return; const c = pcg, W = pcW, H = pcH, N = +$('pcR').value;
    const gap = 8, w = (W - gap) / 2;
    const occ = (u, v) => ((u - .5) ** 2 + (v - .5) ** 2 < .09 ? 0.3 : 1.0); // stored depth: disc caster at 0.3, ground at 1
    const cmp = (i, j, z) => occ((i + .5) / N, (j + .5) / N) >= z ? 1 : 0;   // 1 = lit
    const bil = (u, v, z) => { const x = u * N - .5, y = v * N - .5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
      return (cmp(i, j, z) * (1 - fx) + cmp(i + 1, j, z) * fx) * (1 - fy) + (cmp(i, j + 1, z) * (1 - fx) + cmp(i + 1, j + 1, z) * fx) * fy; };
    const z = .9, step = 3;
    for (let p = 0; p < 2; p++) {
      const x0 = p * (w + gap), sz = Math.min(w, H);
      for (let y = 0; y < H; y += step) for (let x = 0; x < w; x += step) {
        const u = (x - (w - sz) / 2) / sz, v = (y - (H - sz) / 2) / sz;
        let lit;
        if (p === 0) lit = cmp(Math.floor(u * N), Math.floor(v * N), z);
        else { lit = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) lit += bil(u + a / N, v + b / N, z); lit /= 9; }
        const k = .25 + .75 * lit; c.fillStyle = `rgb(${232 * k | 0},${198 * k | 0},${106 * k | 0})`; c.fillRect(x0 + x, y, step, step);
      }
      c.fillStyle = 'rgba(11,13,18,.75)'; c.fillRect(x0 + 8, 8, 120, 26); c.fillStyle = '#fff'; c.font = '600 13px Inter, sans-serif'; c.fillText(p ? '3x3 PCF' : '1 hard tap', x0 + 16, 26);
    }
  }
  fitCanvas(pc, (ctx, w, h) => { pcg = ctx; pcW = w; pcH = h; drawPcf(); });
  $('pcR').addEventListener('input', e => { $('pcRO').textContent = e.target.value; drawPcf(); });

  // ---------- Milestone 7: edge fade plot ----------
  fitCanvas($('fade'), (c, W, H) => {
    const ink = getComputedStyle(document.body).color, m = 30, pw = W - 2 * m, ph = H - 2 * m;
    const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    c.strokeStyle = ink; c.globalAlpha = .3; c.beginPath(); c.moveTo(m, m + ph); c.lineTo(m + pw, m + ph); c.moveTo(m, m); c.lineTo(m, m + ph); c.stroke(); c.globalAlpha = 1;
    c.strokeStyle = ACC; c.lineWidth = 2.5; c.beginPath();
    for (let i = 0; i <= 200; i++) { const u = i / 200, e = Math.min(u, 1 - u), y = ss(0, .08, e); const X = m + u * pw, Y = m + ph - y * ph; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }
    c.stroke();
    c.fillStyle = ink; c.font = '13px Inter, sans-serif'; c.fillText('full shadow strength', m + pw * .38, m - 8);
    c.fillText('edge', m - 4, H - 8); c.fillText('edge', m + pw - 26, H - 8); c.fillText('8%', m + pw * .08 - 6, H - 8);
  });

  // ---------- Milestone 8: sway with shadow ----------
  const swc = $('sway'); let swg, swW, swH;
  function drawSway(t) {
    if (!swg) return; const c = swg, W = swW, H = swH, on = $('swOn').checked;
    c.clearRect(0, 0, W, H);
    const ground = H * .82, bx = W * .3, th = H * .55;
    const bend = Math.sin(t * 1.1) * .6 + .25 * Math.sin(t * 2.3 + 1.3);
    const tip = (b, h) => [bx + b * 26 * h * h, ground - th * h];
    // ground
    c.fillStyle = '#cdb98a'; c.fillRect(0, ground, W, H - ground);
    // shadow: project crown along the sun onto the ground (sun from upper left)
    const k = 1.25, crown = tip(on ? bend : 0, 1);
    const sx = crown[0] + (ground - crown[1]) * k;
    c.fillStyle = 'rgba(10,29,107,.55)'; c.beginPath(); c.ellipse(sx, ground + 10, 46, 9, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(10,29,107,.55)'; c.lineWidth = 6; c.beginPath(); c.moveTo(bx, ground + 2); c.lineTo(sx - 30, ground + 8); c.stroke();
    // tree
    c.strokeStyle = '#5b3d1e'; c.lineWidth = 8; c.beginPath(); c.moveTo(bx, ground);
    for (let h = .1; h <= .8; h += .1) { const p = tip(bend, h); c.lineTo(p[0], p[1]); } c.stroke();
    const cr = tip(bend, 1); c.fillStyle = '#4f9a3d'; c.beginPath(); c.arc(cr[0], cr[1] + 14, 34, 0, 7); c.fill(); c.fillStyle = '#79c25c'; c.beginPath(); c.arc(cr[0] - 10, cr[1] + 4, 12, 0, 7); c.fill();
  }
  fitCanvas(swc, (ctx, w, h) => { swg = ctx; swW = w; swH = h; drawSway(0); });
  const swLoop = t => { drawSway(t / 1000); requestAnimationFrame(swLoop); };
  if (!reduceMotion) requestAnimationFrame(swLoop);
  $('swOn').addEventListener('change', () => drawSway(1.2));
}
