{
  bindRange('imA', v => v + '°'); bindRange('imE', v => v + '°'); bindRange('imN', v => v + ' × ' + v);
  // ---- a small low-poly tree, with a red bauble and one branch so every side looks different ----
  const tris = [];   // {p:[[x,y,z]x3], c:[r,g,b]}
  const add = (a, b, c, col) => tris.push({ p: [a, b, c], c: col });
  function cone(y0, y1, r, seg, col, ox = 0, oz = 0, tilt = 0) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832;
      const P = a => [ox + Math.cos(a) * r, y0 + tilt * Math.cos(a), oz + Math.sin(a) * r];
      add(P(a0), [ox, y1, oz], P(a1), col); add(P(a1), [ox, y0 + .02, oz], P(a0), col.map(v => v * .55));
    }
  }
  function prism(y0, y1, r, seg, col) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, c0 = [Math.cos(a0) * r, Math.sin(a0) * r], c1 = [Math.cos(a1) * r, Math.sin(a1) * r];
      add([c0[0], y0, c0[1]], [c1[0], y0, c1[1]], [c1[0], y1, c1[1]], col); add([c0[0], y0, c0[1]], [c1[0], y1, c1[1]], [c0[0], y1, c0[1]], col);
    }
  }
  function ball(cx, cy, cz, r, col) {
    const v = [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]].map(q => [q[0] + cx, q[1] + cy, q[2] + cz]);
    for (const [a, b, c] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 4, 3], [4, 1, 3], [1, 5, 3], [5, 0, 3]]) add(v[a], v[b], v[c], col);
  }
  prism(-1, -.35, .12, 6, [.45, .3, .18]);
  cone(-.45, .35, .72, 11, [.2, .48, .26]); cone(-.05, .7, .56, 10, [.24, .55, .3]); cone(.3, 1.02, .4, 9, [.3, .62, .34]);
  ball(.42, -.18, .32, .11, [.82, .16, .12]); ball(-.2, .45, -.33, .07, [.95, .75, .2]);
  // a bare branch sticking out on one side
  add([-.05, -.6, 0], [-.75, -.35, -.05], [-.05, -.52, .06], [.45, .3, .18]); add([-.05, -.6, 0], [-.05, -.52, -.06], [-.75, -.35, -.05], [.38, .25, .15]);
  const Ld = (() => { const v = [.5, .8, .35], m = Math.hypot(...v); return v.map(c => c / m); })();   // light is baked into the frames

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const m = Math.hypot(...a) || 1; return a.map(v => v / m); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // orthographic render of the tree, seen from direction d (pointing from the tree to the eye)
  function render(g, cx, cy, s, d) {
    const up0 = Math.abs(d[1]) > .999 ? [0, 0, -1] : [0, 1, 0], rt = norm(cross(up0, d)), up = cross(d, rt);
    const list = tris.map(t => {
      const n = norm(cross(t.p[1].map((v, i) => v - t.p[0][i]), t.p[2].map((v, i) => v - t.p[0][i])));
      const lit = .35 + .65 * Math.max(0, dot(n, Ld)), facing = dot(n, d);
      return { q: t.p.map(p => [cx + dot(p, rt) * s, cy - dot(p, up) * s]), z: t.p.reduce((a, p) => a + dot(p, d), 0), c: t.c.map(v => Math.round(255 * Math.min(1, v * lit))), facing };
    }).sort((a, b) => a.z - b.z);
    for (const t of list) {
      g.fillStyle = `rgb(${t.c})`; g.strokeStyle = g.fillStyle; g.lineWidth = .6;
      g.beginPath(); g.moveTo(...t.q[0]); g.lineTo(...t.q[1]); g.lineTo(...t.q[2]); g.closePath(); g.fill(); g.stroke();
    }
  }
  // hemi-octahedral mapping between a direction in the upper hemisphere and a point in [-1,1]^2
  const enc = d => { const s = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]), x = d[0] / s, z = d[2] / s; return [x + z, x - z]; };
  const dec = (u, v) => { const x = (u + v) / 2, z = (u - v) / 2; return norm([x, Math.max(0, 1 - Math.abs(x) - Math.abs(z)), z]); };

  let atlas = null, atlasKey = '';
  function bake(n, px) {
    const key = n + ':' + px; if (key === atlasKey) return; atlasKey = key;
    atlas = document.createElement('canvas'); atlas.width = atlas.height = px; const a = atlas.getContext('2d'), cell = px / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) render(a, (i + .5) * cell, (j + .5) * cell, cell * .43, dec(i / (n - 1) * 2 - 1, j / (n - 1) * 2 - 1));
  }
  let mix = null;
  animCanvas($id('imp'), (g, W, H, t) => {
    const n = val('imN'), blend = val('imB'), k = ink();
    const az = (val('imA') + (val('imR') ? t * 18 : 0)) * Math.PI / 180, el = Math.max(.02, val('imE')) * Math.PI / 180;
    const d = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
    g.clearRect(0, 0, W, H); g.font = '13px Inter, sans-serif'; g.textBaseline = 'top';
    const S = Math.floor(Math.min(H - 40, W * .42)), ax = 10, ay = 28, dpr = Math.min(2, devicePixelRatio || 1);
    bake(n, Math.max(Math.round(S * dpr), n * 160));
    g.fillStyle = '#10161a'; g.fillRect(ax, ay, S, S); g.drawImage(atlas, ax, ay, S, S);
    const cell = S / n; g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
    for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(ax + i * cell, ay); g.lineTo(ax + i * cell, ay + S); g.moveTo(ax, ay + i * cell); g.lineTo(ax + S, ay + i * cell); g.stroke(); }
    g.fillStyle = '#d9dde3'; g.fillText('Atlas, ' + n + ' × ' + n + ' views', ax, 6);
    // which frames: grid position of the view direction, then the triangle of that square it falls in
    const [u, v] = enc(d), fx = (u + 1) / 2 * (n - 1), fy = (v + 1) / 2 * (n - 1);
    const i0 = Math.min(n - 2, Math.floor(fx)), j0 = Math.min(n - 2, Math.floor(fy)), tx = fx - i0, ty = fy - j0;
    let frames;
    if (!blend) frames = [[Math.round(fx), Math.round(fy), 1]];
    else if (tx + ty < 1) frames = [[i0, j0, 1 - tx - ty], [i0 + 1, j0, tx], [i0, j0 + 1, ty]];
    else frames = [[i0 + 1, j0 + 1, tx + ty - 1], [i0 + 1, j0, 1 - ty], [i0, j0 + 1, 1 - tx]];
    g.strokeStyle = '#e0a91b'; g.lineWidth = 2.5;
    for (const [i, j, w] of frames) if (w > .001) g.strokeRect(ax + i * cell + 1, ay + j * cell + 1, cell - 2, cell - 2);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ax + (fx + .5) * cell, ay + (fy + .5) * cell, 4, 0, 7); g.fill();
    // the two panels
    const pw = Math.floor((W - S - 40) / 2), P = Math.min(pw, H - 40), px1 = ax + S + 14, px2 = px1 + pw + 12, py = 28;
    for (const [x, lab] of [[px1, blend ? 'Impostor, 3 frames blended' : 'Impostor, nearest frame'], [px2, 'Real mesh, ' + tris.length + ' triangles']]) {
      g.fillStyle = '#10161a'; g.fillRect(x, py, pw, P); g.fillStyle = '#d9dde3'; g.fillText(pw < 170 ? lab.split(',')[0] : lab, x, 6);
    }
    // impostor: the chosen frames, added together with their weights
    const mw = Math.round(pw * dpr), mh = Math.round(P * dpr);
    if (!mix || mix.width !== mw || mix.height !== mh) { mix = document.createElement('canvas'); mix.width = mw; mix.height = mh; }
    const m = mix.getContext('2d'); m.clearRect(0, 0, mw, mh); m.globalCompositeOperation = 'lighter';
    const ac = atlas.width / n, fs = Math.min(mw, mh) * .43 / (ac * .43) * ac;
    for (const [i, j, w] of frames) { if (w <= .001) continue; m.globalAlpha = w; m.drawImage(atlas, i * ac, j * ac, ac, ac, (mw - fs) / 2, (mh - fs) / 2, fs, fs); }
    m.globalAlpha = 1; m.globalCompositeOperation = 'source-over';
    if (frames.length > 1) {   // divide out the coverage and alpha-test, as an impostor shader would
      const id = m.getImageData(0, 0, mw, mh), q = id.data;
      for (let i = 0; i < q.length; i += 4) { const a = q[i + 3]; if (a < 110) { q[i + 3] = 0; continue; } const s = 255 / a; q[i] *= s; q[i + 1] *= s; q[i + 2] *= s; q[i + 3] = 255; }
      m.putImageData(id, 0, 0);
    }
    g.drawImage(mix, px1, py, pw, P);
    render(g, px2 + pw / 2, py + P / 2, Math.min(pw, P) * .43, d);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '12px Inter, sans-serif'; g.textBaseline = 'bottom';
    g.fillText('az ' + Math.round(((az * 180 / Math.PI) % 360 + 360) % 360) + '°, el ' + Math.round(el * 180 / Math.PI) + '°', px1 + 8, py + P - 6);
  });
}
