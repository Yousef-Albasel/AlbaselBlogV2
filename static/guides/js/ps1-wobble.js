{
  const RES = [0, 320, 480, 640, 960];
  bindRange('psRe', v => { const w = RES[v]; return w + ' wide'; });
  // ---- 32 x 32 procedural textures ----
  const T = 32, hash = (x, y) => { let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
  const mk = f => { const a = new Float32Array(T * T * 3); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const c = f(x, y), o = 3 * (y * T + x); a[o] = c[0]; a[o + 1] = c[1]; a[o + 2] = c[2]; } return a; };
  const TEX = {
    floor: mk((x, y) => { const t = ((x >> 3) + (y >> 3)) & 1, n = .85 + .15 * hash(x, y), g = (x & 7) === 0 || (y & 7) === 0 ? .6 : 1; return t ? [.72 * n * g, .62 * n * g, .46 * n * g] : [.45 * n * g, .33 * n * g, .25 * n * g]; }),
    wall: mk((x, y) => { const row = y >> 2, bx = (x + (row & 1) * 4) & 7, mortar = (y & 3) === 0 || bx === 0, n = .8 + .2 * hash(x >> 1, y >> 1); return mortar ? [.58, .55, .5] : [.62 * n, .3 * n, .22 * n]; }),
    crate: mk((x, y) => { const e = x < 3 || y < 3 || x > 28 || y > 28, d = Math.abs(x - y) < 2 || Math.abs(x + y - 31) < 2, n = .8 + .2 * hash(x, y >> 2); return e || d ? [.45 * n, .3 * n, .14 * n] : [.78 * n, .58 * n, .3 * n]; }),
  };
  // ---- scene as textured quads: [p0,p1,p2,p3 corners, uv repeat, texture, subdivision when enabled] ----
  const quads = [];
  const Q = (a, b, c, d, rep, tex, sub) => quads.push({ v: [a, b, c, d], rep, tex, sub });
  for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) Q([i * 4, 0, j * 4], [i * 4 + 4, 0, j * 4], [i * 4 + 4, 0, j * 4 + 4], [i * 4, 0, j * 4 + 4], 2, 'floor', 4);
  for (let i = -2; i < 2; i++) { Q([i * 4, 0, -8], [i * 4 + 4, 0, -8], [i * 4 + 4, 4, -8], [i * 4, 4, -8], 2, 'wall', 4); Q([-8, 0, i * 4 + 4], [-8, 0, i * 4], [-8, 4, i * 4], [-8, 4, i * 4 + 4], 2, 'wall', 4); Q([8, 0, i * 4], [8, 0, i * 4 + 4], [8, 4, i * 4 + 4], [8, 4, i * 4], 2, 'wall', 4); }
  const cube = (cx, cy, cz, s, rot) => {
    const c = Math.cos(rot), sn = Math.sin(rot), P = (x, y, z) => [cx + (x * c - z * sn) * s, cy + y * s, cz + (x * sn + z * c) * s];
    const F = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]];
    return F.map(f => ({ v: f.map(p => P(...p)), rep: 1, tex: 'crate', sub: 2 }));
  };
  const LIGHT = (() => { const v = [.4, .8, .45], m = Math.hypot(...v); return v.map(x => x / m); })();
  const bayer4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let off = null, buf = null;
  animCanvas($id('ps1'), (g, W, H, t) => {
    const affine = val('psAf'), snap = val('psSn'), dith = val('psDi'), subd = val('psSu'), mv = val('psMo');
    const rw = RES[val('psRe')], rh = Math.round(rw * H / W);
    const tt = mv ? t : 2, ang = tt * .25, eye = [Math.sin(ang) * 5.2, 1.7 + .25 * Math.sin(tt * .6), Math.cos(ang) * 5.2 + .6], at = [0, 1.1, 0];
    let fw = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]; const fl = Math.hypot(...fw); fw = fw.map(v => v / fl);
    let rt = [-fw[2], 0, fw[0]]; const rl = Math.hypot(...rt); rt = rt.map(v => v / rl); const up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
    const f = rh / 2 / Math.tan(32 * Math.PI / 180);
    const all = quads.concat(cube(0, 1, 0, .7, tt * .6), cube(-2.6, .45, -2.2, .45, .4));
    // ---- geometry: subdivide, light per vertex, transform to view space, clip, project ----
    const tris = [];
    for (const q of all) {
      const n = subd ? q.sub : 1, [a, b, c, d] = q.v;
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0]; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
      const lam = .42 + .58 * Math.abs(nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
      const V = (s, u) => { const p = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * s + (d[k] - a[k]) * u), r = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
        const dist = Math.hypot(...r), sh = lam * Math.max(.25, 1 - dist / 17);
        return { x: r[0] * rt[0] + r[1] * rt[1] + r[2] * rt[2], y: r[0] * up[0] + r[1] * up[1] + r[2] * up[2], z: r[0] * fw[0] + r[1] * fw[1] + r[2] * fw[2], u: s * q.rep, v: (1 - u) * q.rep, s: sh }; };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const p00 = V(i / n, j / n), p10 = V((i + 1) / n, j / n), p11 = V((i + 1) / n, (j + 1) / n), p01 = V(i / n, (j + 1) / n);
        for (const tri of [[p00, p10, p11], [p00, p11, p01]]) {
          // clip against the near plane (z = 0.1 in front of the eye)
          let poly = tri, out = []; const NEAR = .1;
          for (let k = 0; k < poly.length; k++) { const A = poly[k], B = poly[(k + 1) % poly.length], ia = A.z >= NEAR, ib = B.z >= NEAR;
            if (ia) out.push(A); if (ia !== ib) { const s = (NEAR - A.z) / (B.z - A.z); out.push({ x: A.x + (B.x - A.x) * s, y: A.y + (B.y - A.y) * s, z: NEAR, u: A.u + (B.u - A.u) * s, v: A.v + (B.v - A.v) * s, s: A.s + (B.s - A.s) * s }); } }
          if (out.length < 3) continue;
          const P = out.map(p => { let sx = p.x / p.z * f + rw / 2, sy = -p.y / p.z * f + rh / 2; if (snap) { sx = Math.round(sx); sy = Math.round(sy); } return { sx, sy, w: p.z, u: p.u, v: p.v, s: p.s }; });
          for (let k = 1; k + 1 < P.length; k++) tris.push({ p: [P[0], P[k], P[k + 1]], tex: TEX[q.tex], z: (P[0].w + P[k].w + P[k + 1].w) / 3 });
        }
      }
    }
    // ---- ordering table: far to near, no depth buffer ----
    tris.sort((A, B) => B.z - A.z);
    if (!buf || buf.length !== rw * rh * 3) buf = new Float32Array(rw * rh * 3);
    for (let i = 0; i < rw * rh; i++) { const y = Math.floor(i / rw) / rh; buf[3 * i] = .08 + .05 * y; buf[3 * i + 1] = .07 + .04 * y; buf[3 * i + 2] = .1 + .03 * y; }
    for (const { p: [A, B, C], tex } of tris) {
      const area = (B.sx - A.sx) * (C.sy - A.sy) - (B.sy - A.sy) * (C.sx - A.sx); if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(A.sx, B.sx, C.sx))), x1 = Math.min(rw - 1, Math.ceil(Math.max(A.sx, B.sx, C.sx)));
      const y0 = Math.max(0, Math.floor(Math.min(A.sy, B.sy, C.sy))), y1 = Math.min(rh - 1, Math.ceil(Math.max(A.sy, B.sy, C.sy)));
      const iw = [1 / A.w, 1 / B.w, 1 / C.w];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + .5, py = y + .5;
        const l0 = ((B.sx - px) * (C.sy - py) - (B.sy - py) * (C.sx - px)) / area, l1 = ((C.sx - px) * (A.sy - py) - (C.sy - py) * (A.sx - px)) / area, l2 = 1 - l0 - l1;
        if (l0 < 0 || l1 < 0 || l2 < 0) continue;
        let u, v;
        if (affine) { u = l0 * A.u + l1 * B.u + l2 * C.u; v = l0 * A.v + l1 * B.v + l2 * C.v; }      // linear in screen space
        else { const q = l0 * iw[0] + l1 * iw[1] + l2 * iw[2]; u = (l0 * A.u * iw[0] + l1 * B.u * iw[1] + l2 * C.u * iw[2]) / q; v = (l0 * A.v * iw[0] + l1 * B.v * iw[1] + l2 * C.v * iw[2]) / q; }
        const tu = ((Math.floor(u * T) % T) + T) % T, tv = ((Math.floor(v * T) % T) + T) % T, to = 3 * (tv * T + tu), sh = l0 * A.s + l1 * B.s + l2 * C.s, o = 3 * (y * rw + x);
        buf[o] = tex[to] * sh; buf[o + 1] = tex[to + 1] * sh; buf[o + 2] = tex[to + 2] * sh;
      }
    }
    if (!off || off.width !== rw || off.height !== rh) { off = document.createElement('canvas'); off.width = rw; off.height = rh; }
    const ctx = off.getContext('2d'), im = ctx.createImageData(rw, rh);
    for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
      const i = y * rw + x, d = dith ? bayer4[(y & 3) * 4 + (x & 3)] / 16 - .5 : 0;
      for (let k = 0; k < 3; k++) { let c = Math.pow(Math.min(1, buf[3 * i + k] * 1.25), 1 / 1.3); if (dith) c = Math.max(0, Math.min(31, Math.floor(c * 31 + d + .5))) / 31; im.data[4 * i + k] = c * 255; }
      im.data[4 * i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(off, 0, 0, W, H);
    const lab = rw + ' × ' + rh + ', ' + tris.length + ' triangles';
    g.font = '600 13px Inter, sans-serif'; const tw = g.measureText(lab).width; g.fillStyle = 'rgba(10,12,16,.7)'; g.fillRect(10, 10, tw + 20, 26); g.fillStyle = '#fff'; g.fillText(lab, 20, 28);
  });
}
