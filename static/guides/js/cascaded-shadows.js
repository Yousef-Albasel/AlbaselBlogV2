{
  const COLS = ['#ff8a5c', '#ffd166', '#62d4d9', '#a98bff'];
  const ACC = '#1f45d6';
  function splits(N, lam, n, f) {
    const z = [n];
    for (let i = 1; i < N; i++) { const u = n + (f - n) * i / N, l = n * Math.pow(f / n, i / N); z.push(lam * l + (1 - lam) * u); }
    z.push(f); return z;
  }
  const hero = $id('csm');
  const api = animCanvas(hero, (g, W, H) => {
    const N = val('cN'), lam = val('cL') / 100, F = val('cF'), head = val('cH') * Math.PI / 180, blend = val('cB');
    const n = 0.5, tanH = Math.tan(28 * Math.PI / 180), z = splits(N, lam, n, F);
    g.fillStyle = '#0e1220'; g.fillRect(0, 0, W, H);
    const s = Math.min((W - 70) / (F * 1.02), (H - 24) / (2 * tanH * F)), cx = 34, cy = H / 2;
    const P = (along, side) => [cx + (Math.cos(head) * along - Math.sin(head) * side) * s, cy + (Math.sin(head) * along + Math.cos(head) * side) * s];
    // ground grid, 10 m
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1; g.beginPath();
    const step = 10 * s; if (step > 6) { for (let x = cx % step; x < W; x += step) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = cy % step; y < H; y += step) { g.moveTo(0, y); g.lineTo(W, y); } } g.stroke();
    const az = 30 * Math.PI / 180, bars = [];
    for (let i = 0; i < N; i++) {
      const z0 = z[i], z1 = z[i + 1], a0 = tanH * z0, a1 = tanH * z1;
      // slice trapezoid
      g.fillStyle = COLS[i] + '33'; g.beginPath(); for (const [a, b] of [[z0, -a0], [z1, -a1], [z1, a1], [z0, a0]]) { const p = P(a, b); g.lineTo(p[0], p[1]); } g.closePath(); g.fill();
      if (blend && i < N - 1) { const zb = z1 - (z1 - z0) * .1; g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); for (const [a, b] of [[zb, -tanH * zb], [z1, -a1], [z1, a1], [zb, tanH * zb]]) { const p = P(a, b); g.lineTo(p[0], p[1]); } g.closePath(); g.fill(); }
      // bounding circle of the slice (2D), centre on the axis
      let c = (z1 * z1 + a1 * a1 - z0 * z0 - a0 * a0) / (2 * (z1 - z0)); c = Math.min(z1, Math.max(z0, c));
      const r = Math.max(Math.hypot(c - z0, a0), Math.hypot(z1 - c, a1));
      const cp = P(c, 0);
      g.strokeStyle = COLS[i]; g.setLineDash([4, 4]); g.lineWidth = 1.2; g.beginPath(); g.arc(cp[0], cp[1], r * s, 0, 7); g.stroke(); g.setLineDash([]);
      g.save(); g.translate(cp[0], cp[1]); g.rotate(az); g.lineWidth = 2; g.strokeRect(-r * s, -r * s, 2 * r * s, 2 * r * s); g.restore();
      bars.push({ i, z0, z1, tpm: 2048 / (2 * r) });
    }
    // frustum edges
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.beginPath(); let p = P(n, -tanH * n); g.moveTo(...p); p = P(F, -tanH * F); g.lineTo(...p); p = P(n, tanH * n); g.moveTo(...p); p = P(F, tanH * F); g.lineTo(...p); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill();
    g.font = '13px Inter, sans-serif'; g.fillText('camera', cx - 22, cy + 22); g.fillText('squares: each cascade\'s shadow map, aligned to the sun', 12, H - 12);
    const mx = Math.max(...bars.map(b => b.tpm));
    $id('cBars').innerHTML = bars.map(b => `<div><span>Cascade ${b.i + 1}</span><i style="width:${Math.max(2, b.tpm / mx * 100)}%;background:${COLS[b.i]}"></i><em>${b.tpm.toFixed(b.tpm < 10 ? 1 : 0)} texels/m</em></div>`).join('') +
      `<div><span style="color:#aab1bd">${bars.map(b => b.z1.toFixed(b.z1 < 10 ? 1 : 0)).join(', ')} m</span><i></i><em>split ends</em></div>`;
  }, false);
  bindRange('cN', v => v, api.redraw); bindRange('cL', v => (v / 100).toFixed(2), api.redraw); bindRange('cF', v => v + ' m', api.redraw); bindRange('cH', v => v + '°', api.redraw);
  onChange(['cB'], api.redraw);

  animCanvas($id('cNeed'), (g, W, H) => {
    const acc = getComputedStyle(document.body).getPropertyValue('--acc').trim() || ACC;
    plot(g, W, H, [
      { f: z => 935 / z, color: acc, label: 'needed: about 935 / distance', lx: 25 },
      { f: () => 10.2, color: ink(), dash: [6, 4], label: 'one 2048 map over 200 m', lx: 90 }],
      { x0: 1, x1: 200, y0: 0, y1: 120, xl: 'distance 1 to 200 m', yl: 'texels per metre' });
  }, false);
}
