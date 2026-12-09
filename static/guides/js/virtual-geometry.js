{
  bindRange('vgE', v => (v / 10).toFixed(1) + ' px'); bindRange('vgA', v => v + '°');
  const SIZE = 512, LEAF = 16, Q = 8;            // every cluster is 8 x 8 quads = 128 triangles
  const hgt = (x, z) => 42 * Math.sin(x * .012) * Math.cos(z * .0105) + 20 * Math.sin(x * .037 + z * .029) + 7 * Math.sin(x * .1 - z * .083) + 2.5 * Math.sin(x * .27 + z * .21);
  const hue = (x, z, s) => { let h = Math.sin(x * 12.9898 + z * 78.233 + s * 3.1) * 43758.5453; h -= Math.floor(h); return h; };
  const pal = h => { const a = h * 6.2832; return [.55 + .35 * Math.cos(a), .55 + .35 * Math.cos(a + 2.1), .55 + .35 * Math.cos(a + 4.2)]; };
  const fmt = n => n.toLocaleString('en-US');
  animCanvas($id('vg'), (g, W, H, t) => {
    const thr = val('vgE') / 10, cull = val('vgF'), colour = val('vgC'), mv = val('vgR');
    const tt = mv ? t : 0, camX = 256 + 150 * Math.sin(tt * .09), camZ = 560 - 40 * Math.cos(tt * .13);
    const cam = [camX, Math.max(hgt(camX, Math.min(camZ, SIZE)), 0) + 34, camZ];
    const yaw = (val('vgA') + (mv ? 14 * Math.sin(tt * .17) : 0)) * Math.PI / 180, pitch = -.2;
    const narrow = W < 640, mapS = narrow ? Math.min(W * .4, H * .5) : Math.min(H - 24, W * .34), mx0 = 12, my0 = 12;
    const vx0 = narrow ? 0 : mapS + 24, vw = W - vx0, vh = H, hfov = 70 * Math.PI / 180, F = vw / 2 / Math.tan(hfov / 2);
    const fx = Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const fwd = [fx * cp, sp, fz * cp], up = [-fx * sp, cp, -fz * sp], rgt = [rx, 0, rz];
    // ---- select clusters: walk the quadtree, stop where projected error is under the limit ----
    const sel = [], culled = [];
    (function walk(x, z, s) {
      const cx = x + s / 2, cz = z + s / 2, r = s * .75, dx = cx - cam[0], dz = cz - cam[2];
      const d = Math.max(Math.hypot(dx, dz, hgt(cx, cz) - cam[1]) - r, 1);
      const ang = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz), dist = Math.hypot(dx, dz);
      const outside = dist > r && (Math.abs(ang) - Math.asin(Math.min(1, r / dist)) > hfov / 2);
      if (cull && outside) { culled.push([x, z, s]); return; }
      const err = s === LEAF ? 0 : s / Q * .1;                       // metres of error at this level
      const px = err / d * F;                                       // projected to pixels
      if (px <= thr || s === LEAF) sel.push([x, z, s, d, outside]);
      else { const h = s / 2; walk(x, z, h); walk(x + h, z, h); walk(x, z + h, h); walk(x + h, z + h, h); }
    })(0, 0, SIZE);
    g.clearRect(0, 0, W, H);
    // ---- 3D view ----
    g.save(); g.beginPath(); g.rect(vx0, 0, vw, vh); g.clip();
    const sky = g.createLinearGradient(0, 0, 0, vh); sky.addColorStop(0, '#5d86b8'); sky.addColorStop(1, '#c9d7e3'); g.fillStyle = sky; g.fillRect(vx0, 0, vw, vh);
    const proj = (x, y, z) => { const d = [x - cam[0], y - cam[1], z - cam[2]], dep = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
      return [vx0 + vw / 2 + (d[0] * rgt[0] + d[2] * rgt[2]) / dep * F, vh * .42 - (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / dep * F, dep]; };
    sel.sort((a, b) => b[3] - a[3]);
    const L = [.45, .8, .4]; let drawn = 0;
    for (const [x, z, s, d] of sel) {
      const st = s / Q, P = [];
      for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) { const X = x + i * st, Z = z + j * st, Y = hgt(X, Z); P.push([X, Y, Z, proj(X, Y, Z)]); }
      const base = pal(hue(x, z, s)), cells = [];
      for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = P[j * (Q + 1) + i], b = P[j * (Q + 1) + i + 1], c = P[(j + 1) * (Q + 1) + i + 1], e = P[(j + 1) * (Q + 1) + i]; cells.push([a, b, c, e, a[3][2] + c[3][2]]); }
      cells.sort((p, q) => q[4] - p[4]);
      drawn++;
      for (const [a, b, c, e] of cells) {
        if (a[3][2] < 2 || b[3][2] < 2 || c[3][2] < 2 || e[3][2] < 2) continue;
        const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = e[0] - b[0], wy = e[1] - b[1], wz = e[2] - b[2];
        let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const nl = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const lit = .45 + .55 * Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / nl / Math.hypot(...L));
        const hb = (a[1] + 60) / 130, col = colour ? base : [.3 + .35 * hb, .45 + .2 * hb, .25 + .15 * hb];
        const fog = Math.min(1, a[3][2] / 900);
        const rgb = col.map((v, k) => Math.round(255 * (v * lit * (1 - fog) + [.79, .84, .89][k] * fog)));
        g.fillStyle = `rgb(${rgb})`; g.strokeStyle = `rgba(0,0,0,${.22 * (1 - fog)})`; g.lineWidth = .6;
        g.beginPath(); g.moveTo(a[3][0], a[3][1]); g.lineTo(b[3][0], b[3][1]); g.lineTo(c[3][0], c[3][1]); g.lineTo(e[3][0], e[3][1]); g.closePath(); g.fill(); g.stroke();
      }
    }
    g.restore();
    // ---- map ----
    const ms = mapS / SIZE, M = (x, z) => [mx0 + x * ms, my0 + z * ms];
    g.fillStyle = 'rgba(14,18,24,.88)'; g.fillRect(mx0 - 4, my0 - 4, mapS + 8, mapS + 8);
    for (const [x, z, s] of culled) { const [a, b] = M(x, z); g.fillStyle = '#2a2f36'; g.fillRect(a + .5, b + .5, s * ms - 1, s * ms - 1); }
    for (const [x, z, s, , o] of sel) { const [a, b] = M(x, z); const c = colour ? pal(hue(x, z, s)) : [.4, .55, .35]; g.fillStyle = `rgba(${c.map(v => Math.round(v * 255))},${o ? .35 : 1})`; g.fillRect(a + .5, b + .5, s * ms - 1, s * ms - 1); }
    const [cx, cz] = M(Math.min(Math.max(cam[0], 0), SIZE), Math.min(Math.max(cam[2], 0), SIZE + 40));
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath();
    for (const s of [-1, 1]) { const a = yaw + s * hfov / 2; g.moveTo(cx, cz); g.lineTo(cx + Math.sin(a) * mapS * .5, cz - Math.cos(a) * mapS * .5); }
    g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cz, 4, 0, 7); g.fill();
    g.font = '12px Inter, sans-serif'; g.fillStyle = '#d9dde3'; g.fillText('clusters from above', mx0 + 4, my0 + mapS - 6);
    $id('vgTri').textContent = fmt(drawn * 128); $id('vgCl').textContent = fmt(drawn); $id('vgFull').textContent = fmt((SIZE / LEAF) ** 2 * 128);
  });
}
