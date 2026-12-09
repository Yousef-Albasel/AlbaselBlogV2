{
  let lights = [], seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function makeLights(n) { lights = []; seed = 7; for (let i = 0; i < n; i++) { const z = 3 + rnd() * 95, x = (rnd() * 2 - 1) * Math.tan(.7) * z; lights.push({ x, z, r: 1.5 + rnd() * 4, ph: rnd() * 6.28, sp: .3 + rnd() * .6 }); } }
  bindRange('clN', v => v, () => makeLights(val('clN'))); bindRange('clT', v => v); bindRange('clS', v => v);
  const heat = c => { const t = Math.min(1, c / 8); const a = [14, 18, 32], b = [31, 69, 214], d = [255, 138, 92]; const m = t < .5 ? a.map((v, i) => v + (b[i] - v) * t * 2) : b.map((v, i) => v + (d[i] - v) * (t - .5) * 2); return `rgb(${m.map(Math.round)})`; };
  animCanvas($id('cl'), (g, W, H, t) => {
    const T = val('clT'), S = val('clS'), ex = val('clE'), anim = val('clA'), n = 1, f = 100, tanA = Math.tan(.7);
    g.fillStyle = '#0e1220'; g.fillRect(0, 0, W, H);
    const s = Math.min((H - 30) / f, (W - 20) / (2 * tanA * f)), ox = W / 2, oy = H - 14;
    const X = x => ox + x * s, Y = z => oy - z * s;
    const L = lights.map(l => anim ? { x: l.x + Math.sin(t * l.sp + l.ph) * 4, z: l.z + Math.cos(t * l.sp * .8 + l.ph) * 3, r: l.r } : l);
    const zs = []; for (let k = 0; k <= S; k++) zs.push(ex ? n * Math.pow(f / n, k / S) : n + (f - n) * k / S);
    let sum = 0, mx = 0;
    for (let i = 0; i < T; i++) {
      const u0 = -1 + 2 * i / T, u1 = -1 + 2 * (i + 1) / T;
      for (let k = 0; k < S; k++) {
        const z0 = zs[k], z1 = zs[k + 1];
        const xs = [u0 * tanA * z0, u1 * tanA * z0, u0 * tanA * z1, u1 * tanA * z1];
        const bx0 = Math.min(...xs), bx1 = Math.max(...xs);
        let c = 0;
        for (const l of L) { const qx = Math.max(bx0, Math.min(bx1, l.x)), qz = Math.max(z0, Math.min(z1, l.z)); if ((qx - l.x) ** 2 + (qz - l.z) ** 2 <= l.r * l.r) c++; }
        sum += c; mx = Math.max(mx, c);
        g.fillStyle = heat(c); g.beginPath(); g.moveTo(X(u0 * tanA * z0), Y(z0)); g.lineTo(X(u1 * tanA * z0), Y(z0)); g.lineTo(X(u1 * tanA * z1), Y(z1)); g.lineTo(X(u0 * tanA * z1), Y(z1)); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.12)'; g.stroke();
      }
    }
    for (const l of L) { g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(X(l.x), Y(l.z), 2.2, 0, 7); g.fill(); if (L.length <= 150) { g.strokeStyle = 'rgba(255,233,168,.25)'; g.beginPath(); g.arc(X(l.x), Y(l.z), l.r * s, 0, 7); g.stroke(); } }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ox, oy, 4, 0, 7); g.fill();
    g.font = '13px Inter, sans-serif'; g.fillText('camera', ox + 8, oy + 4); g.fillText('colour = lights touching the cluster', 12, 20);
    $id('clNaive').textContent = L.length; $id('clAvg').textContent = (sum / (T * S)).toFixed(1); $id('clMax').textContent = mx;
  });
}
