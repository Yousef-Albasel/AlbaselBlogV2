{
  // Design space 600 x 340. Outdoors x < 200; building 200..580 x 30..310; door in the west wall; sealed east room.
  const B = { x0: 200, y0: 30, x1: 580, y1: 310 };
  const walls = [[200, 30, 580, 30], [200, 310, 580, 310], [580, 30, 580, 310], [200, 30, 200, 115], [200, 225, 200, 310], [400, 30, 400, 310]];
  function hit(ox, oy, dx, dy) { // nearest wall distance along a ray
    let best = Infinity;
    for (const [ax, ay, bx, by] of walls) {
      const ex = bx - ax, ey = by - ay, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
      const t = ((ax - ox) * ey - (ay - oy) * ex) / den, u = ((ax - ox) * dy - (ay - oy) * dx) / den;
      if (t > 1e-4 && u >= 0 && u <= 1 && t < best) best = t;
    }
    return best;
  }
  const inside = (x, y) => x > B.x0 && x < B.x1 && y > B.y0 && y < B.y1;
  function exitDist(ox, oy, dx, dy) { const ts = []; if (dx) ts.push(((dx > 0 ? B.x1 : B.x0) - ox) / dx); if (dy) ts.push(((dy > 0 ? B.y1 : B.y0) - oy) / dy); return Math.min(...ts.filter(t => t > 0)); }
  const NR = 64, RD = Array.from({ length: NR }, (_, i) => [Math.cos((i + .5) / NR * 6.2832), Math.sin((i + .5) / NR * 6.2832)]);
  function gather(x, y, nr = NR) { // light arriving at a point: rays that reach the sunlit outdoors
    let s = 0; const ins = inside(x, y);
    for (let i = 0; i < nr; i++) { const [dx, dy] = RD[Math.floor(i * NR / nr)]; const th = hit(x, y, dx, dy);
      if (ins) { if (exitDist(x, y, dx, dy) < th) s += 1; } else s += th === Infinity ? 1 : 0.35; }
    return s / nr;
  }
  const blocked = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); return hit(x0, y0, dx / L, dy / L) < L - 1e-3; };
  let cache = null;
  function build() {
    const S = val('giS'), probes = [];
    for (let y = 10; y <= 340; y += S) { const row = []; for (let x = 10; x <= 600 + S; x += S) row.push({ x, y, v: gather(x, y) }); probes.push(row); }
    const step = 4, img = document.createElement('canvas'); img.width = 150; img.height = 85; const im = img.getContext('2d').createImageData(150, 85);
    const vis = val('giV'), ref = val('giR');
    for (let j = 0; j < 85; j++) for (let i = 0; i < 150; i++) {
      const x = i * step + 2, y = j * step + 2, o = (j * 150 + i) * 4; let e, direct = 0;
      if (!inside(x, y)) direct = 1;
      if (ref) e = inside(x, y) ? gather(x, y, 48) : 0;
      else {
        const gx = (x - 10) / S, gy = (y - 10) / S, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy; let sum = 0, ws = 0;
        for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const p = probes[iy + oy]?.[ix + ox]; if (!p) continue;
          let w = (ox ? fx : 1 - fx) * (oy ? fy : 1 - fy); if (vis && blocked(x, y, p.x, p.y)) w = 0; sum += w * p.v; ws += w; }
        e = ws > 1e-4 ? sum / ws : 0; if (!inside(x, y)) e = 0;
      }
      const L = direct ? [0.95, 0.85, 0.62] : [e * 3 * 1.0, e * 3 * .86, e * 3 * .66];
      for (let k = 0; k < 3; k++) im.data[o + k] = Math.round(255 * Math.pow(Math.min(1, L[k] / (1 + L[k] * .2)), 1 / 2.2)); im.data[o + 3] = 255;
    }
    img.getContext('2d').putImageData(im, 0, 0); cache = { img, probes };
  }
  const api = animCanvas($id('gi'), (g, W, H) => {
    if (!cache) build();
    g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H);
    const s = Math.min(W / 600, H / 340), ox = (W - 600 * s) / 2, oy = (H - 340 * s) / 2;
    g.imageSmoothingEnabled = true; g.drawImage(cache.img, ox, oy, 600 * s, 340 * s);
    g.strokeStyle = '#e9ecf2'; g.lineWidth = Math.max(3, 5 * s); g.lineCap = 'round';
    for (const [ax, ay, bx, by] of walls) { g.beginPath(); g.moveTo(ox + ax * s, oy + ay * s); g.lineTo(ox + bx * s, oy + by * s); g.stroke(); }
    if (val('giP') && !val('giR')) for (const row of cache.probes) for (const p of row) { if (p.x > 600 || p.y > 340) continue;
      const v = Math.round(255 * Math.min(1, Math.pow(p.v, 1 / 2.2))); g.fillStyle = `rgb(${v},${Math.round(v * .9)},${Math.round(v * .7)})`; g.strokeStyle = '#1f45d6'; g.lineWidth = 2;
      g.beginPath(); g.arc(ox + p.x * s, oy + p.y * s, 5, 0, 7); g.fill(); g.stroke(); }
    g.font = '13px Inter, sans-serif'; g.fillStyle = '#17130a';
    g.fillText('sunlit outdoors', ox + 14 * s, oy + 22 * s); g.fillStyle = '#e9ecf2'; g.fillText('room with a door', ox + 222 * s, oy + 290 * s); g.fillText('sealed room', ox + 420 * s, oy + 290 * s);
  }, false);
  const re = () => { cache = null; api.redraw(); };
  bindRange('giS', v => v + ' px', re); onChange(['giV', 'giR', 'giP'], re);
}
