{
  bindRange('bnL'); bindRange('bnZ');
  const radio = n => +document.querySelector(`input[name=${n}]:checked`).value;
  const N = 64, NN = N * N;
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---- void-and-cluster blue noise (Ulichney 1993), simplified: rank by repeatedly filling the largest void ----
  function voidAndCluster() {
    const R = 8, sig2 = 2 * 1.9 * 1.9, ker = [];
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) ker.push([x, y, Math.exp(-(x * x + y * y) / sig2)]);
    const on = new Uint8Array(NN), E = new Float32Array(NN), rank = new Float32Array(NN);
    const splat = (p, s) => { const px = p % N, py = (p / N) | 0; for (const [x, y, w] of ker) E[((py + y + N) % N) * N + (px + x + N) % N] += s * w; };
    // initial pattern: 10% random points, relaxed by moving the tightest cluster into the largest void
    const init = []; while (init.length < NN / 10) { const p = (rnd() * NN) | 0; if (!on[p]) { on[p] = 1; init.push(p); splat(p, 1); } }
    for (let it = 0; it < 4000; it++) {
      let cMax = -1, c = 0; for (let p = 0; p < NN; p++) if (on[p] && E[p] > cMax) { cMax = E[p]; c = p; }
      on[c] = 0; splat(c, -1);
      let vMin = 1e9, v = 0; for (let p = 0; p < NN; p++) if (!on[p] && E[p] < vMin) { vMin = E[p]; v = p; }
      on[v] = 1; splat(v, 1); if (v === c) break;
    }
    // ranks for the initial points: remove tightest clusters one by one
    const on2 = on.slice(), E2 = E.slice(); let ones = init.length;
    for (let r = ones - 1; r >= 0; r--) { let cMax = -1, c = 0; for (let p = 0; p < NN; p++) if (on[p] && E[p] > cMax) { cMax = E[p]; c = p; } on[c] = 0; splat(c, -1); rank[c] = r; }
    on.set(on2); E.set(E2);
    // then fill the largest void until full
    for (let r = ones; r < NN; r++) { let vMin = 1e9, v = 0; for (let p = 0; p < NN; p++) if (!on[p] && E[p] < vMin) { vMin = E[p]; v = p; } on[v] = 1; splat(v, 1); rank[v] = r; }
    return rank.map(r => (r + .5) / NN);
  }
  const bayer = (() => { let m = [[0]]; for (let s = 1; s < 8; s *= 2) { const n2 = s * 2, o = Array.from({ length: n2 }, () => new Array(n2)); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const v = 4 * m[y][x]; o[y][x] = v; o[y][x + s] = v + 2; o[y + s][x] = v + 3; o[y + s][x + s] = v + 1; } m = o; } return m; })();
  const ign = (x, y) => { const f = v => v - Math.floor(v); return f(52.9829189 * f(x * .06711056 + y * .00583715)); };
  const fr = v => v - Math.floor(v);
  let blue = null, white = new Float32Array(NN).map(rnd);
  const tex = m => { if (m === 4) return blue || (blue = voidAndCluster()); const o = new Float32Array(NN);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = m === 0 ? .5 : m === 1 ? white[y * N + x] : m === 2 ? (bayer[y & 7][x & 7] + .5) / 64 : ign(x, y); return o; };

  // ---- power spectrum of a 64x64 tile, via a small FFT ----
  function fft(re, im, o, s, n) {
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = o + i * s, c = o + j * s; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t; } }
    for (let len = 2; len <= n; len <<= 1) { const ang = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k), a = o + (i + k) * s, b = o + (i + k + len / 2) * s, tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; } }
  }
  function spectrum(t) {
    let mean = 0; for (const v of t) mean += v / NN;
    const re = Float64Array.from(t, v => v - mean), im = new Float64Array(NN);
    for (let r = 0; r < N; r++) fft(re, im, r * N, 1, N); for (let c = 0; c < N; c++) fft(re, im, c, N, N);
    const p = new Float32Array(NN); let mx = 1e-12;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = ((y + N / 2) % N) * N + (x + N / 2) % N, v = re[s] * re[s] + im[s] * im[s]; p[y * N + x] = v; mx = Math.max(mx, v); }
    return p.map(v => v > 0 ? Math.max(0, 1 + Math.log10(v / mx) / 3) : 0);
  }
  const small = (arr, f) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N);
    for (let i = 0; i < NN; i++) { const v = f(arr[i]); im.data[4 * i] = v[0]; im.data[4 * i + 1] = v[1]; im.data[4 * i + 2] = v[2]; im.data[4 * i + 3] = 255; } x.putImageData(im, 0, 0); return c; };
  const cache = {};
  const panels = m => cache[m] || (cache[m] = (() => { const t = tex(m); return { t, tile: small(t, v => [v * 255, v * 255, v * 255]), spec: m === 0 ? null : small(spectrum(t), v => [30 + 220 * v, 34 + 170 * v, 50 + 90 * v]) }; })());

  const dark = [.07, .08, .11], light = [.98, .93, .84];
  let off = null, key = '', frame = 0;
  animCanvas($id('bn'), (g, W, H) => {
    const m = radio('bnM'), L = val('bnL'), z = val('bnZ'), anim = val('bnT');
    const k = [m, L, z, W, H].join(); if (!anim && k === key) return; key = k; if (anim) frame++;
    const side = W > 560 ? Math.min(220, W * .26) : 0, iw = W - side - (side ? 16 : 0);
    const VW = Math.max(8, Math.floor(iw / z)), VH = Math.max(8, Math.floor(H / z));
    if (!off || off.width !== VW || off.height !== VH) { off = document.createElement('canvas'); off.width = VW; off.height = VH; }
    const ctx = off.getContext('2d'), im = ctx.createImageData(VW, VH), D = im.data, P = panels(m), T = P.t;
    if (anim && m === 1) white = white.map(rnd), delete cache[1];
    const shift = anim ? fr(frame * .61803398875) : 0, band = Math.floor(VH * .3), cx = VW * .55, cy = band + (VH - band) * .52, rad = Math.min(VW * .3, (VH - band) * .42);
    for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
      let v;
      if (y < band) v = x / (VW - 1);
      else { const dx = (x - cx) / rad, dy = (y - cy) / rad, r2 = dx * dx + dy * dy;
        if (r2 < 1) { const nz = Math.sqrt(1 - r2), l = Math.max(0, -dx * .5 - dy * .55 + nz * .67); v = .06 + .84 * l; }
        else v = .2 + .25 * (y - band) / (VH - band) + .1 * x / VW; }
      const n = m === 0 ? .5 : fr(T[(y % N) * N + (x % N)] + shift);
      const q = Math.min(L - 1, Math.floor(v * (L - 1) + n)) / (L - 1), o = 4 * (y * VW + x);
      D[o] = 255 * (dark[0] + (light[0] - dark[0]) * q); D[o + 1] = 255 * (dark[1] + (light[1] - dark[1]) * q); D[o + 2] = 255 * (dark[2] + (light[2] - dark[2]) * q); D[o + 3] = 255;
    }
    ctx.putImageData(im, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false; g.drawImage(off, 0, 0, VW * z, VH * z);
    if (side) {
      const x0 = W - side, s = Math.min(side, (H - 60) / 2);
      g.font = '12px Inter, sans-serif'; g.fillStyle = '#d9dde3';
      g.fillText('threshold texture', x0, 14); g.drawImage(P.tile, x0, 20, s, s);
      g.fillText('its spectrum', x0, 40 + s);
      if (P.spec) g.drawImage(P.spec, x0, 46 + s, s, s); else { g.strokeStyle = 'rgba(255,255,255,.3)'; g.strokeRect(x0 + .5, 46 + s + .5, s, s); g.fillText('no noise', x0 + 10, 46 + s + s / 2); }
      g.imageSmoothingEnabled = true;
    }
  });
}
