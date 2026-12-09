{
  bindRange('sdK', v => (v / 100).toFixed(2)); bindRange('sdA', v => v + '°');
  const sdCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
  const sdBox = (x, y, cx, cy, bx, by) => { const qx = Math.abs(x - cx) - bx, qy = Math.abs(y - cy) - by; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0); };
  const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
  let off = null;
  animCanvas($id('sdf'), (g, W, H, t) => {
    const anim = val('sdM'), tt = anim ? t : 0, k = val('sdK') / 100 * .6, contours = val('sdC');
    const asp = W / H, sx = 2 * asp, sy = 2; // world: x in [-asp, asp], y in [-1, 1]
    const c1 = [-.45 + .18 * Math.sin(tt * .7), .12 + .1 * Math.cos(tt * .5)], b1 = [.55, -.12 + .15 * Math.cos(tt * .6)];
    const f = (x, y) => smin(sdCircle(x, y, c1[0], c1[1], .45), sdBox(x, y, b1[0], b1[1], .38, .3), k);
    const rw = Math.max(1, Math.round(W / 3)), rh = Math.max(1, Math.round(H / 3));
    if (!off || off.width !== rw || off.height !== rh) { off = document.createElement('canvas'); off.width = rw; off.height = rh; }
    const ctx = off.getContext('2d'), im = ctx.createImageData(rw, rh);
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) {
      const x = ((i + .5) / rw - .5) * sx, y = (.5 - (j + .5) / rh) * sy, d = f(x, y), o = (j * rw + i) * 4;
      let c = d > 0 ? [.42, .62, .90] : [.95, .62, .32];
      const fall = 1 - Math.exp(-3 * Math.abs(d)); c = c.map(v => v * (.55 + .45 * (1 - fall)));
      if (contours) { const band = .8 + .2 * Math.cos(110 * d); c = c.map(v => v * band); }
      const edge = 1 - Math.min(1, Math.abs(d) / .012); c = c.map(v => v + (1 - v) * edge);
      im.data[o] = c[0] * 255; im.data[o + 1] = c[1] * 255; im.data[o + 2] = c[2] * 255; im.data[o + 3] = 255;
    }
    ctx.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, W, H);
    const X = x => (x / sx + .5) * W, Y = y => (.5 - y / sy) * H, S = W / sx;
    const ang = val('sdA') * Math.PI / 180, ro = [-asp + .08, .05], rd = [Math.cos(ang), Math.sin(ang)];
    let tr = 0, steps = 0, hitP = null;
    g.lineWidth = 1.5;
    for (; steps < 80; steps++) {
      const p = [ro[0] + rd[0] * tr, ro[1] + rd[1] * tr], d = f(p[0], p[1]);
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(X(p[0]), Y(p[1]), Math.max(0, d) * S, 0, 7); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(X(p[0]), Y(p[1]), 3, 0, 7); g.fill();
      if (d < .003) { hitP = p; break; }
      tr += d; if (tr > 2 * asp + 1) break;
    }
    g.strokeStyle = '#17130a'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(ro[0]), Y(ro[1])); g.lineTo(X(ro[0] + rd[0] * tr), Y(ro[1] + rd[1] * tr)); g.stroke();
    if (hitP) { g.fillStyle = '#e0a91b'; g.beginPath(); g.arc(X(hitP[0]), Y(hitP[1]), 6, 0, 7); g.fill(); }
    $id('sdSteps').textContent = hitP ? steps + 1 : 'miss'; $id('sdD').textContent = tr.toFixed(2);
  });
}
