{
  bindRange('oitA', v => (v / 100).toFixed(2));
  const radio = n => +document.querySelector(`input[name=${n}]:checked`).value;
  const COL = [[.92, .22, .2], [.2, .74, .32], [.22, .38, .95]];
  const norm = a => { const m = Math.hypot(...a); return a.map(v => v / m); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // three long panels arranged so each one lies over the next: a cyclic overlap, plus a slight intersection
  function panels(t) {
    const rot = t * .35, wob = .45 * Math.sin(t * .6), cw = Math.cos(wob), sw = Math.sin(wob);
    const R = p => { const c = Math.cos(rot), s = Math.sin(rot); let x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c, z = p[2]; return [x * cw + z * sw, y, -x * sw + z * cw]; };
    return [0, 1, 2].map(i => {
      const th = i * 2.0944 - 1.5708, rad = [Math.cos(th), Math.sin(th), 0], tan = [-Math.sin(th), Math.cos(th), 0];
      let u = norm([tan[0], tan[1], .62]); let v = rad.map((r, k) => r - u[k] * dot(rad, u)); v = norm(v);
      const c = rad.map(r => r * .42);
      const U = R(u), V = R(v), C = R(c);
      return { c: C, u: U, v: V, n: cross(U, V), hu: 1.25, hv: .3, col: COL[i] };
    });
  }
  let off = null;
  animCanvas($id('oit'), (g, W, H, t) => {
    const mode = radio('oitM'), a = val('oitA') / 100, diff = val('oitD'), tt = val('oitR') ? t : 1.3;
    const P = panels(tt), eye = [0, 0, 4.2];
    const rw = Math.max(60, Math.round(W * .42)), rh = Math.max(40, Math.round(H * .42)), f = rh * 1.45;
    if (!off || off.width !== rw || off.height !== rh) { off = document.createElement('canvas'); off.width = rw; off.height = rh; }
    const ctx = off.getContext('2d'), im = ctx.createImageData(rw, rh), D = im.data;
    // per-object sort, back to front by centre depth: what most engines do
    const order = mode === 1 ? [0, 1, 2].sort((i, j) => P[i].c[2] - P[j].c[2]) : [0, 1, 2];
    const hits = [], bg = [0, 0, 0], res = [0, 0, 0], ex = [0, 0, 0];
    const blendOver = (out, list) => { for (const h of list) { const c = P[h[1]].col; for (let k = 0; k < 3; k++) out[k] = c[k] * a + out[k] * (1 - a); } };
    const hz = new Float32Array(3), hi = new Int32Array(3);
    const PC = P.map(p => [p.c[0] - eye[0], p.c[1] - eye[1], p.c[2] - eye[2]]);
    for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
      let dx = (x + .5 - rw / 2) / f, dy = -(y + .5 - rh / 2) / f, dz = -1; const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      const chk = ((Math.floor(x / (rh / 12)) + Math.floor(y / (rh / 12))) & 1) ? .82 : .66; bg[0] = bg[1] = bg[2] = chk;
      let nh = 0;
      for (const i of order) {
        const p = P[i], dn = dx * p.n[0] + dy * p.n[1] + dz * p.n[2]; if (Math.abs(dn) < 1e-5) continue;
        const c = PC[i], tt2 = (c[0] * p.n[0] + c[1] * p.n[1] + c[2] * p.n[2]) / dn; if (tt2 <= 0) continue;
        const qx = dx * tt2 - c[0], qy = dy * tt2 - c[1], qz = dz * tt2 - c[2];
        if (Math.abs(qx * p.u[0] + qy * p.u[1] + qz * p.u[2]) <= p.hu && Math.abs(qx * p.v[0] + qy * p.v[1] + qz * p.v[2]) <= p.hv) { hz[nh] = tt2; hi[nh] = i; nh++; }
      }
      hits.length = 0; for (let k = 0; k < nh; k++) hits.push([hz[k], hi[k]]);
      // exact: sort fragments of this pixel by depth, blend far to near
      ex[0] = bg[0]; ex[1] = bg[1]; ex[2] = bg[2];
      if (nh) blendOver(ex, nh > 1 ? hits.slice().sort((p, q) => q[0] - p[0]) : hits);
      if (mode === 3) { res[0] = ex[0]; res[1] = ex[1]; res[2] = ex[2]; }
      else if (mode === 2) {
        let r0 = 0, r1 = 0, r2 = 0, wa = 0, reveal = 1;
        for (const [z, i] of hits) { const w = a * Math.max(1e-2, Math.min(3e3, 3e3 * Math.pow(Math.max(0, 1 - (z - 2.6) / 3.2), 4))); const c = P[i].col; r0 += c[0] * w; r1 += c[1] * w; r2 += c[2] * w; wa += w; reveal *= 1 - a; }
        if (wa > 0) { res[0] = r0 / wa * (1 - reveal) + bg[0] * reveal; res[1] = r1 / wa * (1 - reveal) + bg[1] * reveal; res[2] = r2 / wa * (1 - reveal) + bg[2] * reveal; }
        else { res[0] = bg[0]; res[1] = bg[1]; res[2] = bg[2]; }
      } else { res[0] = bg[0]; res[1] = bg[1]; res[2] = bg[2]; blendOver(res, hits); }   // in draw order
      const o = (y * rw + x) * 4;
      if (diff) { const e = Math.min(1, (Math.abs(res[0] - ex[0]) + Math.abs(res[1] - ex[1]) + Math.abs(res[2] - ex[2])) * 2.5); D[o] = 20 + 235 * e; D[o + 1] = 22 + 150 * e; D[o + 2] = 28 + 20 * e; }
      else { D[o] = res[0] * 255; D[o + 1] = res[1] * 255; D[o + 2] = res[2] * 255; }
      D[o + 3] = 255;
    }
    ctx.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, W, H);
    const lab = diff ? 'Error against the exact result (bright = wrong)' : ['Unsorted: fixed draw order', 'Sorted by object centre', 'Weighted blended OIT', 'Exact: sorted per pixel'][mode];
    g.font = '600 13px Inter, sans-serif'; const tw = g.measureText(lab).width;
    g.fillStyle = 'rgba(10,12,16,.75)'; g.fillRect(10, 10, tw + 20, 26); g.fillStyle = '#fff'; g.fillText(lab, 20, 28);
    if (mode === 1 && !diff) { g.font = '12px Inter, sans-serif'; const nm = ['red', 'green', 'blue']; const s = 'draw order: ' + order.map(i => nm[i]).join(', then ');
      const w2 = g.measureText(s).width; g.fillStyle = 'rgba(10,12,16,.75)'; g.fillRect(10, 40, w2 + 20, 22); g.fillStyle = '#fff'; g.fillText(s, 20, 55); }
  });
}
