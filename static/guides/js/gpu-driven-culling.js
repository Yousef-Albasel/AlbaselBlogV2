{
  bindRange('gdA', v => v + '°'); bindRange('gdN');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const HALF = 100, C = 128, HFOV = 80 * Math.PI / 180, FAR = 140, NEAR = 1;
  // big buildings act as occluders; small instances are what we cull
  const occ = [[-40, -22, 22, 10], [8, -34, 14, 14], [30, 8, 10, 26], [-24, 22, 26, 9], [-58, 40, 12, 18], [52, -60, 20, 12], [-70, -66, 16, 16], [60, 50, 18, 10], [-6, 58, 12, 12], [74, -12, 9, 20]];
  const inOcc = (x, z, m) => occ.some(([cx, cz, w, h]) => Math.abs(x - cx) < w / 2 + m && Math.abs(z - cz) < h / 2 + m);
  const inst = [];
  while (inst.length < 1200) { const x = (rnd() * 2 - 1) * (HALF - 3), z = (rnd() * 2 - 1) * (HALF - 3), r = .8 + rnd() * 1.6; if (Math.hypot(x, z) < 8 || inOcc(x, z, r + .5)) continue; inst.push([x, z, r]); }
  // distance along a ray to the nearest occluder (slab test against each box)
  function rayBox(ox, oz, dx, dz) {
    let best = FAR;
    for (const [cx, cz, w, h] of occ) {
      const tx1 = (cx - w / 2 - ox) / dx, tx2 = (cx + w / 2 - ox) / dx, tz1 = (cz - h / 2 - oz) / dz, tz2 = (cz + h / 2 - oz) / dz;
      const tn = Math.max(Math.min(tx1, tx2), Math.min(tz1, tz2)), tf = Math.min(Math.max(tx1, tx2), Math.max(tz1, tz2));
      if (tf >= Math.max(tn, 0) && tn > 0) best = Math.min(best, tn);
    }
    return best;
  }
  animCanvas($id('gd'), (g, W, H, t) => {
    const n = val('gdN'), fr = val('gdF'), oc = val('gdO'), yaw = (val('gdA') + (val('gdR') ? t * 12 : 0)) * Math.PI / 180;
    const cam = [4, 6], fx = Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = Math.sin(yaw), th = Math.tan(HFOV / 2);
    // ---- 1D depth buffer from the occluders, then its max pyramid ----
    const depth = new Float32Array(C);
    for (let i = 0; i < C; i++) { const s = ((i + .5) / C * 2 - 1) * th, dx = fx + rx * s, dz = fz + rz * s, l = Math.hypot(dx, dz); depth[i] = Math.min(FAR, rayBox(cam[0], cam[1], dx / l, dz / l) / l); } // view-space z
    const pyr = [depth]; while (pyr[pyr.length - 1].length > 1) { const p = pyr[pyr.length - 1], q = new Float32Array(p.length / 2); for (let i = 0; i < q.length; i++) q[i] = Math.max(p[2 * i], p[2 * i + 1]); pyr.push(q); }
    // ---- cull every instance ----
    let afterF = 0, afterO = 0; const state = [];
    for (let k = 0; k < n; k++) {
      const [x, z, r] = inst[k], dx = x - cam[0], dz = z - cam[1], vz = dx * fx + dz * fz, vx = dx * rx + dz * rz;
      const inF = vz + r > NEAR && vz - r < FAR && Math.abs(vx) - r / Math.cos(HFOV / 2) <= vz * th;
      if (fr && !inF) { state.push(0); continue; }
      afterF++;
      let hidden = false;
      if (oc && inF && vz - r > NEAR) {
        const nz = vz - r, c0 = Math.max(0, Math.floor(((vx - r) / nz / th * .5 + .5) * C)), c1 = Math.min(C - 1, Math.floor(((vx + r) / nz / th * .5 + .5) * C));
        const lod = Math.max(0, Math.ceil(Math.log2(Math.max(1, c1 - c0 + 1) / 2))), lv = pyr[Math.min(lod, pyr.length - 1)], s = 1 << lod;
        let zmax = 0; for (let i = c0 >> lod; i <= (c1 >> lod); i++) zmax = Math.max(zmax, lv[Math.min(i, lv.length - 1)]);
        hidden = nz > zmax;
      }
      if (hidden) { state.push(1); continue; }
      afterO++; state.push(inF ? 2 : 3);
    }
    // ---- draw: map on top, depth pyramid below ----
    g.clearRect(0, 0, W, H);
    const wide = W > H * 1.25, pyrH = wide ? 0 : Math.min(120, H * .26), mapPx = wide ? Math.min(H - 20, W * .56) : Math.min(H - pyrH - 30, W - 20);
    const S = mapPx / (2 * HALF), ox = wide ? 10 + mapPx / 2 : W / 2, oz = 10 + mapPx / 2;
    const M = (x, z) => [ox + x * S, oz + z * S];
    g.save(); g.beginPath(); g.rect(ox - HALF * S, oz - HALF * S, mapPx, mapPx); g.clip();
    g.fillStyle = '#141a20'; g.fillRect(ox - HALF * S, oz - HALF * S, mapPx, mapPx);
    // view frustum wedge
    g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.moveTo(...M(...cam));
    for (let i = 0; i <= C; i++) { const s = (i / C * 2 - 1) * th, d = depth[Math.min(C - 1, i)]; g.lineTo(...M(cam[0] + (fx + rx * s) * d, cam[1] + (fz + rz * s) * d)); }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath();
    for (const sg of [-1, 1]) { g.moveTo(...M(...cam)); g.lineTo(...M(cam[0] + (fx + rx * sg * th) * 70, cam[1] + (fz + rz * sg * th) * 70)); } g.stroke();
    for (const [cx, cz, w, h] of occ) { const [a, b] = M(cx - w / 2, cz - h / 2); g.fillStyle = '#5a6470'; g.fillRect(a, b, w * S, h * S); }
    for (let k = 0; k < n; k++) {
      const [x, z, r] = inst[k], [a, b] = M(x, z), st = state[k], rr = Math.max(1.6, r * S);
      g.beginPath(); g.arc(a, b, rr, 0, 7);
      if (st === 2 || st === 3) { g.fillStyle = st === 2 ? '#3cc7b6' : 'rgba(60,199,182,.45)'; g.fill(); }
      else if (st === 1) { g.strokeStyle = '#e0533f'; g.lineWidth = 1.3; g.stroke(); }
      else { g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.stroke(); }
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(...M(...cam), 4.5, 0, 7); g.fill();
    g.restore();
    // legend
    g.font = '12px Inter, sans-serif'; let lx = ox - HALF * S + 8, ly = oz - HALF * S + 16; const stack = mapPx < 340;
    for (const [c, lab, fill] of [['#3cc7b6', 'drawn', true], ['#e0533f', 'hidden by Hi-Z', false], ['rgba(255,255,255,.45)', 'outside frustum', false]]) {
      g.beginPath(); g.arc(lx + 4, ly - 4, 4, 0, 7); if (fill) { g.fillStyle = c; g.fill(); } else { g.strokeStyle = c; g.lineWidth = 1.5; g.stroke(); }
      g.fillStyle = '#d9dde3'; g.fillText(lab, lx + 12, ly); if (stack) ly += 16; else lx += g.measureText(lab).width + 30;
    }
    // pyramid: each level a row, darker = nearer
    const rows = pyr.length, px0 = wide ? mapPx + 34 : (W - mapPx) / 2, pw = wide ? W - px0 - 14 : mapPx, rh = wide ? Math.min(30, (H - 60) / rows) : pyrH / rows, py0 = wide ? 40 : H - pyrH - 2;
    pyr.forEach((lv, li) => {
      const cw = pw / lv.length;
      for (let i = 0; i < lv.length; i++) { const v = Math.round(40 + 200 * Math.min(1, lv[i] / FAR)); g.fillStyle = `rgb(${v},${v},${Math.min(255, v + 12)})`; g.fillRect(px0 + i * cw, py0 + li * rh, Math.max(1, cw - (lv.length < 64 ? 1 : 0)), rh - 1); }
    });
    g.fillStyle = '#d9dde3'; g.font = '12px Inter, sans-serif'; if (wide) { g.fillText('Depth buffer, 128 texels (top row)', px0, py0 - 22); g.fillText('and its max pyramid. Brighter = farther.', px0, py0 - 7); } else g.fillText('depth buffer and max pyramid, bright = far', px0, py0 - 5);
    $id('gdAll').textContent = n; $id('gdFr').textContent = afterF; $id('gdOc').textContent = afterO;
  });
}
