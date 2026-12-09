{
  const LV = 5, HUES = ['#ff8a5c', '#ffd166', '#7be08e', '#62d4d9', '#a98bff'];
  let playing = !reduceMotion, tt = 0, last = 0, valid = new Set();
  $id('vPlay').textContent = playing ? 'Pause' : 'Play';
  $id('vPlay').addEventListener('click', () => { playing = !playing; $id('vPlay').textContent = playing ? 'Pause' : 'Play'; });
  bindRange('vBias', v => (v > 0 ? '+' : '') + v);
  const cv = $id('vsm');
  animCanvas(cv, (g, W, H, t) => {
    const dt = Math.min(.05, t - last || 0); last = t; if (playing) tt += dt;
    const cam = [Math.sin(tt * .13) * 140, Math.sin(tt * .21) * 70];
    const nx = Math.sin((tt + .05) * .13) * 140 - cam[0], ny = Math.sin((tt + .05) * .21) * 70 - cam[1], head = Math.atan2(ny, nx);
    const bias = val('vBias'), cache = val('vCache'), cartOn = val('vCart');
    const cart = [Math.sin(tt * .5) * 90, 30 + Math.cos(tt * .3) * 20];
    const pageSize = k => 2 * Math.pow(2, k);
    // invalidate pages the cart touches
    if (cartOn) for (let k = 0; k < LV; k++) { const ps = pageSize(k); for (const dx of [-2, 2]) for (const dy of [-2, 2]) valid.delete(k + ':' + Math.floor((cart[0] + dx) / ps) + ':' + Math.floor((cart[1] + dy) / ps)); }
    // mark pages from samples of the visible wedge
    const need = new Map();
    for (let a = -40; a <= 40; a += 1.5) for (let di = 1; di <= 90; di++) {
      const d = Math.pow(di / 90, 1.6) * 120 + 1, ang = head + a * Math.PI / 180;
      const p = [cam[0] + Math.cos(ang) * d, cam[1] + Math.sin(ang) * d];
      const k = Math.max(0, Math.min(LV - 1, Math.ceil(Math.log2(d / 6)) + bias));
      const ps = pageSize(k), key = k + ':' + Math.floor(p[0] / ps) + ':' + Math.floor(p[1] / ps);
      if (!need.has(key)) need.set(key, [k, Math.floor(p[0] / ps) * ps, Math.floor(p[1] / ps) * ps, ps]);
    }
    let fresh = 0; const now = new Set();
    for (const key of need.keys()) { if (!cache || !valid.has(key)) fresh++; now.add(key); }
    const freshSet = new Set([...need.keys()].filter(k => !cache || !valid.has(k)));
    valid = now;
    // draw
    g.fillStyle = '#0e1220'; g.fillRect(0, 0, W, H);
    const s = H / 200, ox = W / 2 - cam[0] * s, oy = H / 2 - cam[1] * s, X = x => ox + x * s, Y = y => oy + y * s;
    const items = [...need.values()].sort((a, b) => b[0] - a[0]);
    for (const [k, x, y, ps] of items) {
      const key = k + ':' + Math.round(x / ps) + ':' + Math.round(y / ps), isNew = freshSet.has(key);
      g.fillStyle = HUES[k]; g.globalAlpha = isNew ? .9 : .28; g.fillRect(X(x) + .5, Y(y) + .5, ps * s - 1, ps * s - 1);
    }
    g.globalAlpha = 1;
    // clipmap extents (each level 64 pages wide in this demo, centred on the camera)
    g.setLineDash([5, 5]); g.lineWidth = 1;
    for (let k = 0; k < LV; k++) { const half = 32 * Math.pow(2, k) * .5 * 2; g.strokeStyle = HUES[k]; g.strokeRect(X(cam[0] - half), Y(cam[1] - half), 2 * half * s, 2 * half * s); }
    g.setLineDash([]);
    // view wedge
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(X(cam[0]), Y(cam[1]));
    g.lineTo(X(cam[0] + Math.cos(head - .7) * 170), Y(cam[1] + Math.sin(head - .7) * 170)); g.moveTo(X(cam[0]), Y(cam[1])); g.lineTo(X(cam[0] + Math.cos(head + .7) * 170), Y(cam[1] + Math.sin(head + .7) * 170)); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(cam[0]), Y(cam[1]), 5, 0, 7); g.fill();
    if (cartOn) { g.fillStyle = '#c98a4b'; g.fillRect(X(cart[0] - 2), Y(cart[1] - 2), 4 * s, 4 * s); g.strokeStyle = '#fff'; g.strokeRect(X(cart[0] - 2), Y(cart[1] - 2), 4 * s, 4 * s); }
    g.font = '13px Inter, sans-serif'; g.fillStyle = '#fff';
    HUES.forEach((h, k) => { g.fillStyle = h; g.fillRect(12, 12 + k * 20, 12, 12); g.fillStyle = '#e9ecf2'; g.fillText(`level ${k}: ${pageSize(k)} m pages`, 30, 23 + k * 20); });
    $id('vNeed').textContent = need.size; $id('vNew').textContent = fresh; $id('vPool').textContent = (need.size / 4096 * 100).toFixed(1) + '%'; $id('vFull').textContent = (LV * 128 * 128).toLocaleString('en');
  });
}
