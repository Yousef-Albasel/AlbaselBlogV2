{
  bindRange('ocV', v => v + ' m/s'); bindRange('ocD', v => v + '°'); bindRange('ocC', v => (v / 100).toFixed(2));
  const N = 64, L = 220, G = 9.81, TAU = Math.PI * 2;

  // In-place radix-2 FFT on (re, im) arrays of length n, with stride s and offset o. Inverse when inv is true.
  function fft(re, im, o, s, n, inv) {
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = o + i * s, c = o + j * s; [re[a], re[c]] = [re[c], re[a]]; [im[a], im[c]] = [im[c], im[a]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (inv ? 1 : -1) * TAU / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const a = o + (i + k) * s, b = o + (i + k + len / 2) * s, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
  }
  const fft2 = (re, im) => { for (let r = 0; r < N; r++) fft(re, im, r * N, 1, N, true); for (let c = 0; c < N; c++) fft(re, im, c, N, N, true); };

  // Fixed random numbers so the sea keeps its shape when the sliders move.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(TAU * rnd());
  const xi = new Float32Array(N * N * 2).map(gauss);
  const kOf = n => TAU * (n < N / 2 ? n : n - N) / L;

  let h0r, h0i, P, w, key = '';
  function spectrum() {
    const V = val('ocV'), th = val('ocD') * Math.PI / 180, k2 = V + ':' + th; if (k2 === key) return; key = k2;
    const wx = Math.cos(th), wz = Math.sin(th), Lw = V * V / G, small = L / 2000;
    h0r = new Float32Array(N * N); h0i = new Float32Array(N * N); P = new Float32Array(N * N); w = new Float32Array(N * N);
    let sum = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const kx = kOf(i), kz = kOf(j), k = Math.hypot(kx, kz), id = j * N + i; if (k < 1e-6) continue;
      const c = (kx * wx + kz * wz) / k;
      let p = Math.exp(-1 / ((k * Lw) ** 2)) / k ** 4 * c * c * Math.exp(-((k * small) ** 2));   // Phillips
      if (c < 0) p *= 0.07;                                                                // little energy against the wind
      P[id] = p; sum += p; w[id] = Math.sqrt(G * k);
    }
    // Scale so the significant wave height matches a fully developed sea for this wind (about 0.21 V^2 / g).
    const Hs = Math.min(0.21 * V * V / G, 13), A = (Hs / 4) / Math.sqrt(sum || 1);
    for (let id = 0; id < N * N; id++) { const a = A * Math.sqrt(P[id] / 2); h0r[id] = a * xi[2 * id]; h0i[id] = a * xi[2 * id + 1]; }
  }

  const NN = N * N, ar = new Float32Array(NN), ai = new Float32Array(NN), br = new Float32Array(NN), bi = new Float32Array(NN);
  const hgt = new Float32Array(NN), dx = new Float32Array(NN), dz = new Float32Array(NN), sx = new Float32Array(NN), sz = new Float32Array(NN), foam = new Float32Array(NN);
  function evolve(t, lam) {
    spectrum();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const id = j * N + i, mi = (N - i) % N, mj = (N - j) % N, mid = mj * N + mi, kx = kOf(i), kz = kOf(j), k = Math.hypot(kx, kz);
      const c = Math.cos(w[id] * t), s = Math.sin(w[id] * t);
      // h(k,t) = h0(k) e^{iwt} + conj(h0(-k)) e^{-iwt}
      const hr = h0r[id] * c - h0i[id] * s + h0r[mid] * c - h0i[mid] * s, hi = h0r[id] * s + h0i[id] * c - (h0r[mid] * s + h0i[mid] * c);
      const ux = k > 0 ? kx / k : 0, uz = k > 0 ? kz / k : 0;
      // pack height + i * Dx, and Dz alone. D(k) = -i k/|k| h(k)
      const dxr = ux * hi, dxi = -ux * hr, dzr = uz * hi, dzi = -uz * hr;
      ar[id] = hr - dxi; ai[id] = hi + dxr; br[id] = dzr; bi[id] = dzi;
    }
    fft2(ar, ai); fft2(br, bi);
    for (let id = 0; id < NN; id++) { hgt[id] = ar[id]; dx[id] = ai[id] * lam; dz[id] = br[id] * lam; }
    const d = L / N;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const id = j * N + i, r = j * N + (i + 1) % N, l = j * N + (i + N - 1) % N, u = ((j + 1) % N) * N + i, b = ((j + N - 1) % N) * N + i;
      sx[id] = (hgt[r] - hgt[l]) / (2 * d); sz[id] = (hgt[u] - hgt[b]) / (2 * d);
      const jxx = 1 + (dx[r] - dx[l]) / (2 * d), jzz = 1 + (dz[u] - dz[b]) / (2 * d), jxz = (dx[u] - dx[b]) / (2 * d), jzx = (dz[r] - dz[l]) / (2 * d);
      const J = jxx * jzz - jxz * jzx; foam[id] = Math.max(0, Math.min(1, (0.4 - J) * 2));   // folding crest
    }
  }
  // all six fields interleaved, so one bilinear lookup fetches everything
  const F6 = new Float32Array(NN * 6), out = new Float32Array(6);
  function pack() { for (let id = 0, o = 0; id < NN; id++, o += 6) { F6[o] = hgt[id]; F6[o + 1] = dx[id]; F6[o + 2] = dz[id]; F6[o + 3] = sx[id]; F6[o + 4] = sz[id]; F6[o + 5] = foam[id]; } }
  function samp(x, z, n) {
    let u = x / L * N, v = z / L * N; u -= Math.floor(u / N) * N; v -= Math.floor(v / N) * N;
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, i1 = (i + 1) & (N - 1), j1 = (j + 1) & (N - 1);
    const a = (j * N + i) * 6, b = (j * N + i1) * 6, c = (j1 * N + i) * 6, d = (j1 * N + i1) * 6, w0 = (1 - fu) * (1 - fv), w1 = fu * (1 - fv), w2 = (1 - fu) * fv, w3 = fu * fv;
    for (let k = 0; k < n; k++) out[k] = F6[a + k] * w0 + F6[b + k] * w1 + F6[c + k] * w2 + F6[d + k] * w3;
  }

  let off = null, spec = null;
  const sun = (() => { const v = [0.25, 0.22, -1]; const m = Math.hypot(...v); return v.map(c => c / m); })();
  const deep = [.02, .09, .12], sssC = [.1, .5, .45];
  animCanvas($id('oc'), (g, W, H, t) => {
    const lam = val('ocC') / 100 * 1.6;
    evolve(t, lam); pack();
    const rw = Math.max(80, Math.round(W * .36)), rh = Math.max(60, Math.round(H * .36));
    if (!off || off.width !== rw || off.height !== rh) { off = document.createElement('canvas'); off.width = rw; off.height = rh; }
    const ctx = off.getContext('2d'), im = ctx.createImageData(rw, rh), D = im.data;
    const camH = 9 + Math.min(0.21 * val('ocV') ** 2 / G, 13) * .6, hor = rh * .34, f = rw * .62;
    const sky0 = s => .78 - .46 * s, sky1 = s => .84 - .36 * s, sky2 = s => .9 - .2 * s, cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
    for (let y = 0; y < rh; y++) { const s = cl((hor - y) / rh * 2.4), r = sky0(s) * 255, gg = sky1(s) * 255, bb = sky2(s) * 255; for (let x = 0; x < rw; x++) { const o = (y * rw + x) * 4; D[o] = r; D[o + 1] = gg; D[o + 2] = bb; D[o + 3] = 255; } }
    const fc0 = sky0(0), fc1 = sky1(0), fc2 = sky2(0);
    // heightfield, one column at a time, front to back (the classic "voxel space" approach)
    for (let x = 0; x < rw; x++) {
      let yb = rh, pdx = 0, pdz = 0; const rx = (x - rw / 2) / f;
      for (let z = 3; z < 1500 && yb > hor - 2; z *= 1.02) {
        const wx = rx * z + t * 1.5, wz = -z;
        const qx = wx - pdx, qz = wz - pdz;      // undo the horizontal push, using the push found one step closer
        samp(qx, qz, 6); pdx = out[1]; pdz = out[2]; const h = out[0], y = Math.round(hor + (camH - h) / z * f);
        if (y >= yb) continue;
        let nx = -out[3], ny = 1, nz = -out[4]; const nl = Math.hypot(nx, 1, nz); nx /= nl; ny /= nl; nz /= nl;
        const vx = rx * z, vy = h - camH, vz = -z, vl = Math.hypot(vx, vy, vz), ux = vx / vl, uy = vy / vl, uz = vz / vl, vn = ux * nx + uy * ny + uz * nz;
        const ry = uy - 2 * vn * ny, rr = (ux - 2 * vn * nx) * sun[0] + ry * sun[1] + (uz - 2 * vn * nz) * sun[2];
        const Fr = .02 + .98 * Math.pow(1 - Math.max(-vn, 0), 5), s = cl(ry * 2.4);
        const sp = rr > 0 ? Math.pow(rr, 900) * 2 + Math.pow(rr, 60) * .12 : 0, fo = out[5], sss = Math.max(0, h) * .02, fog = 1 - Math.exp(-z / 650);
        const sk = [sky0(s), sky1(s), sky2(s)], fc = [fc0, fc1, fc2], c = [0, 0, 0];
        for (let i = 0; i < 3; i++) { let w = deep[i] + sss * sssC[i]; w = w * (1 - Fr) + sk[i] * Fr + sp; w = w * (1 - fo) + .92 * fo; c[i] = Math.min(1, w * (1 - fog) + fc[i] * fog) * 255; }
        for (let yy = Math.max(0, y); yy < yb; yy++) { const o = (yy * rw + x) * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; }
        yb = Math.max(0, y);
      }
    }
    ctx.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, W, H);
    if (val('ocS')) {
      if (!spec) { spec = document.createElement('canvas'); spec.width = spec.height = N; }
      const sc = spec.getContext('2d'), si = sc.createImageData(N, N); let mx = 0; for (const p of P) mx = Math.max(mx, p);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const id = ((j + N / 2) % N) * N + (i + N / 2) % N, v = P[id] > 0 ? Math.max(0, 1 + Math.log10(P[id] / mx) / 5) : 0, o = (j * N + i) * 4;
        si.data[o] = 20 + 235 * v ** 1.5; si.data[o + 1] = 26 + 200 * v; si.data[o + 2] = 40 + 120 * v ** .5; si.data[o + 3] = 255;
      }
      sc.putImageData(si, 0, 0);
      const s = Math.min(170, Math.round(Math.min(W, H) * .32)), x0 = W - s - 14, y0 = 14;
      g.imageSmoothingEnabled = false; g.drawImage(spec, x0, y0, s, s); g.imageSmoothingEnabled = true;
      g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(x0 + .5, y0 + .5, s, s);
      const th = val('ocD') * Math.PI / 180, cx = x0 + s / 2, cy = y0 + s / 2;
      g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(th) * s * .4, cy + Math.sin(th) * s * .4); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x0, y0 + s, s, 20); g.fillStyle = '#fff'; g.font = '12px Inter, sans-serif'; g.fillText('spectrum, wind arrow', x0 + 6, y0 + s + 14);
    }
  });
}
