{
  const Yf = (x, y, z) => [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
  // Y up, viewer on +Z. Basis written with z as "up" in many papers; here we feed (x, y, z) consistently, which is all that matters.
  const NS = 2048, dirs = [];
  for (let i = 0; i < NS; i++) { const y = 1 - 2 * (i + .5) / NS, r = Math.sqrt(1 - y * y), a = i * 2.399963; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const dw = 4 * Math.PI / NS;
  function sunDir() { const e = val('shE') * Math.PI / 180, az = 40 * Math.PI / 180; return [Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)]; }
  function env(d) { // radiance of sky, ground and wall (sun handled separately)
    const [x, y] = d; let c;
    if (y > 0) { const t = Math.sqrt(y); c = [0.75 + (0.30 - 0.75) * t, 0.82 + (0.50 - 0.82) * t, 0.92 + (0.90 - 0.92) * t]; }
    else c = [0.30, 0.25, 0.18];
    if (val('shW') && x > 0.55 && y > -0.2) c = [c[0] * .2 + 1.1, c[1] * .2 + .12, c[2] * .2 + .08];
    return c;
  }
  let coeffs = null, envImg = null, shImg = null, refImg = null;
  function compute() {
    const sun = sunDir(), P = val('shI') / 100 * 6 * Math.max(0, Math.min(1, (sun[1] + .1) / .15));
    const c = Array.from({ length: 9 }, () => [0, 0, 0]);
    const samples = dirs.map(d => [d, env(d)]);
    for (const [d, L] of samples) { const Y = Yf(...d); for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) c[i][k] += L[k] * Y[i] * dw; }
    const Ys = Yf(...sun); for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) c[i][k] += P * [1, .95, .85][k] * Ys[i];
    const A = [Math.PI, 2.094395, 2.094395, 2.094395, .785398, .785398, .785398, .785398, .785398];
    coeffs = c.map((v, i) => v.map(x => x * A[i]));
    const bands = val('shB'), nUse = [1, 4, 9][bands];
    const tone = v => Math.round(255 * Math.pow(Math.max(0, v) / (1 + Math.max(0, v)), 1 / 2.2));
    const R = 96;
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = R; return c; };
    shImg = mk(); refImg = mk();
    const a = shImg.getContext('2d').createImageData(R, R), b = refImg.getContext('2d').createImageData(R, R);
    for (let py = 0; py < R; py++) for (let px = 0; px < R; px++) {
      const x = (px + .5) / R * 2 - 1, y = 1 - (py + .5) / R * 2, rr = x * x + y * y; if (rr > 1) continue;
      const n = [x, y, Math.sqrt(1 - rr)], Y = Yf(...n), o = (py * R + px) * 4;
      const e = [0, 0, 0]; for (let i = 0; i < nUse; i++) for (let k = 0; k < 3; k++) e[k] += coeffs[i][k] * Y[i];
      const ref = [0, 0, 0]; for (const [d, L] of samples) { const cs = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (cs > 0) for (let k = 0; k < 3; k++) ref[k] += L[k] * cs * dw; }
      const cs = Math.max(0, sun[0] * n[0] + sun[1] * n[1] + sun[2] * n[2]); for (let k = 0; k < 3; k++) ref[k] += P * [1, .95, .85][k] * cs;
      for (let k = 0; k < 3; k++) { a.data[o + k] = tone(e[k] * .8 / Math.PI * 1.6); b.data[o + k] = tone(ref[k] * .8 / Math.PI * 1.6); }
      a.data[o + 3] = b.data[o + 3] = 255;
      if (e.some(v => v < 0)) { a.data[o] = 120; a.data[o + 1] = 40; a.data[o + 2] = 160; }
    }
    shImg.getContext('2d').putImageData(a, 0, 0); refImg.getContext('2d').putImageData(b, 0, 0);
    envImg = document.createElement('canvas'); envImg.width = 128; envImg.height = 64; const ei = envImg.getContext('2d').createImageData(128, 64);
    for (let py = 0; py < 64; py++) for (let px = 0; px < 128; px++) {
      const phi = (px + .5) / 128 * 2 * Math.PI - Math.PI, th = (py + .5) / 64 * Math.PI, d = [Math.sin(th) * Math.sin(phi), Math.cos(th), Math.sin(th) * Math.cos(phi)];
      let L = env(d); if (d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2] > .9985 && P > 0) L = [40, 38, 34];
      const o = (py * 128 + px) * 4; for (let k = 0; k < 3; k++) ei.data[o + k] = tone(L[k] * 1.2); ei.data[o + 3] = 255;
    }
    envImg.getContext('2d').putImageData(ei, 0, 0);
  }
  const hero = animCanvas($id('sh'), (g, W, H) => {
    if (!coeffs) compute();
    g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = true;
    const wide = W > 640, pad = 14;
    g.font = '13px Inter, sans-serif'; g.fillStyle = '#e9ecf2';
    let ew, eh, ex, ey, sd, s1, s2;
    if (wide) { ew = W * .4 - pad * 2; eh = ew / 2; ex = pad; ey = (H - eh) / 2; sd = Math.min(W * .3 - pad * 2, H - 70); s1 = [W * .4 + (W * .3 - sd) / 2, (H - sd) / 2]; s2 = [W * .7 + (W * .3 - sd) / 2, (H - sd) / 2]; }
    else { ew = W - pad * 2; eh = Math.min(ew / 2, H * .35); ex = pad; ey = 26; sd = Math.min(W / 2 - pad * 2, H - eh - 80); s1 = [W * .25 - sd / 2, ey + eh + 40]; s2 = [W * .75 - sd / 2, ey + eh + 40]; }
    g.drawImage(envImg, ex, ey, ew, eh); g.fillText('environment, all directions', ex, ey - 8);
    g.drawImage(shImg, s1[0], s1[1], sd, sd); g.fillText(['L0: 1 number', 'L0 and L1: 4 numbers', 'spherical harmonics, 9 numbers'][val('shB')], s1[0], s1[1] - 8);
    g.drawImage(refImg, s2[0], s2[1], sd, sd); g.fillText('reference, 2048 samples a pixel', s2[0], s2[1] - 8);
    const sw = Math.min(26, (ew - 8 * 4) / 9);
    if (wide) coeffs.forEach((c, i) => { const v = c.map(x => Math.round(128 + Math.max(-127, Math.min(127, x * 60)))); g.fillStyle = `rgb(${v})`; g.fillRect(ex + i * (sw + 4), ey + eh + 18, sw, sw); });
    if (wide) { g.fillStyle = '#aab1bd'; g.fillText('the 9 coefficients (grey = 0)', ex, ey + eh + 18 + sw + 18); }
  }, false);
  const re = () => { coeffs = null; hero.redraw(); };
  bindRange('shB', v => ['L0 only, 1 number', 'L0 and L1, 4 numbers', 'L0 to L2, 9 numbers'][v], re); bindRange('shE', v => v + '°', re); bindRange('shI', v => v, re); onChange(['shW'], re);

  animCanvas($id('shBasis'), (g, W, H) => {
    g.clearRect(0, 0, W, H); const r = Math.min(H / 3 - 10, W / 5 / 2 - 8), R = 40;
    const rows = [[0], [1, 2, 3], [4, 5, 6, 7, 8]];
    rows.forEach((row, ri) => row.forEach((idx, ci) => {
      const c = document.createElement('canvas'); c.width = c.height = R; const im = c.getContext('2d').createImageData(R, R);
      for (let py = 0; py < R; py++) for (let px = 0; px < R; px++) { const x = (px + .5) / R * 2 - 1, y = 1 - (py + .5) / R * 2, rr = x * x + y * y; if (rr > 1) continue;
        const n = [x * .8 + .2 * 0, y, Math.sqrt(1 - rr)], v = Yf(...n)[idx] / 1.1, o = (py * R + px) * 4, sh = .55 + .45 * n[2];
        const col = v > 0 ? [240, 140, 70] : [70, 140, 240], m = Math.min(1, Math.abs(v) * 1.8);
        for (let k = 0; k < 3; k++) im.data[o + k] = Math.round((40 + (col[k] - 40) * m) * sh); im.data[o + 3] = 255; }
      c.getContext('2d').putImageData(im, 0, 0);
      const cx = W / 2 + (ci - (row.length - 1) / 2) * (2 * r + 10), cy = 8 + r + ri * (2 * r + 8);
      g.drawImage(c, cx - r, cy - r, 2 * r, 2 * r);
    }));
  }, false);
}
