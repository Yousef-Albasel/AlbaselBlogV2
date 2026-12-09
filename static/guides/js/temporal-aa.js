{
  bindRange('taaA', v => (v / 100).toFixed(2)); bindRange('taaV');
  const radio = n => +document.querySelector(`input[name=${n}]:checked`).value;
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const JIT = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]);
  const VW = 120; let VH = 56;
  const fr = x => x - Math.floor(x);
  // The scene, in world units of one big pixel. Returns colour; id says whether it hit the ball.
  let ball = [0, 0], hitBall = false;
  function shade(x, y, out) {
    const dx = x - ball[0], dy = y - ball[1], r2 = dx * dx + dy * dy;
    if (r2 < 36) { hitBall = true; const l = .55 + .45 * Math.max(0, (-dx - dy) / 6 * .7 + .3); const stripe = fr((dx * .8 + dy * .3 + ball[0] * .4) / 4) < .5 ? 1 : .82; out[0] = .92 * l * stripe; out[1] = .36 * l * stripe; out[2] = .15 * l * stripe; return; }
    hitBall = false;
    const gy = VH * .72 + 3 * Math.sin(x * .07);
    if (y > gy) { const s = .8 + .2 * Math.sin(x * .9 + y * 1.3); out[0] = .3 * s; out[1] = .5 * s; out[2] = .24 * s; }
    else { const k = y / VH; out[0] = .55 + .3 * k; out[1] = .7 + .2 * k; out[2] = .92 + .03 * k;
      const sx = fr(x / 150) * 150 - 40, sy = y - VH * .25; if (sx * sx + sy * sy < 81) { out[0] = 1; out[1] = .86; out[2] = .52; } }
    // fence: thin slanted posts and two shallow wires (the classic aliasing case)
    if (y > VH * .34 && y < gy + 1) { if (fr((x + y * .25) / 7) * 7 < .45) { out[0] = .26; out[1] = .17; out[2] = .1; } }
    for (const w of [.42, .55]) { const wy = VH * w + .09 * (fr(x / 46) * 46); if (Math.abs(y - wy) < .2) { out[0] = out[1] = out[2] = .12; } }
  }
  let cur, hist, outB, lastMode = -1, frame = 0, prevT = null, prevCam = 0, prevBall = [0, 0], off = null;
  const tmp = [0, 0, 0], acc = [0, 0, 0];
  animCanvas($id('taa'), (g, W, H, t) => {
    VH = Math.max(30, Math.round(VW * H / W));
    const n = VW * VH, mode = radio('taaM'), a = val('taaA') / 100, sp = val('taaV') / 100 * 2.2;
    if (!cur || cur.length !== n * 3) { cur = new Float32Array(n * 3); hist = new Float32Array(n * 3); outB = new Float32Array(n * 3); lastMode = -1; }
    const cam = t * 2.2, bx = cam + VW / 2 + 38 * Math.sin(t * sp), by = VH * .6;
    ball = [bx, by];
    const ids = new Uint8Array(n);
    const j = mode === 0 || mode === 4 ? [0, 0] : JIT[frame % 16]; frame++;
    for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
      const i = y * VW + x;
      if (mode === 4) { acc[0] = acc[1] = acc[2] = 0; for (const s of JIT) { shade(x + .5 + s[0] + cam, y + .5 + s[1], tmp); acc[0] += tmp[0]; acc[1] += tmp[1]; acc[2] += tmp[2]; } cur[3 * i] = acc[0] / 16; cur[3 * i + 1] = acc[1] / 16; cur[3 * i + 2] = acc[2] / 16; }
      else { shade(x + .5 + j[0] + cam, y + .5 + j[1], tmp); cur[3 * i] = tmp[0]; cur[3 * i + 1] = tmp[1]; cur[3 * i + 2] = tmp[2]; }
      shade(x + .5 + cam, y + .5, tmp); ids[i] = hitBall ? 1 : 0;
    }
    if (mode < 2 || mode === 4 || lastMode !== mode || prevT === null) outB.set(cur);
    else {
      const mv = val('taaMV'), dCam = cam - prevCam;
      for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
        const i = y * VW + x;
        // where was this surface last frame? camera motion for everything, plus the ball's own motion if it writes vectors
        let px = x + dCam, py = y;
        if (ids[i] && mv) { px -= bx - prevBall[0]; py -= by - prevBall[1]; }
        let h0, h1, h2;
        if (px < 0 || py < 0 || px > VW - 1 || py > VH - 1) { h0 = cur[3 * i]; h1 = cur[3 * i + 1]; h2 = cur[3 * i + 2]; }
        else {
          const ix = Math.min(VW - 2, Math.floor(px)), iy = Math.min(VH - 2, Math.floor(py)), fx = px - ix, fy = py - iy;
          const s = (xx, yy, c) => hist[3 * (yy * VW + xx) + c];
          const b = c => (s(ix, iy, c) * (1 - fx) + s(ix + 1, iy, c) * fx) * (1 - fy) + (s(ix, iy + 1, c) * (1 - fx) + s(ix + 1, iy + 1, c) * fx) * fy;
          h0 = b(0); h1 = b(1); h2 = b(2);
        }
        if (mode === 3) {   // clamp history into the range of the current 3x3 neighbourhood
          let m0 = 9, m1 = 9, m2 = 9, M0 = -9, M1 = -9, M2 = -9;
          for (let yy = Math.max(0, y - 1); yy <= Math.min(VH - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(VW - 1, x + 1); xx++) {
            const k = 3 * (yy * VW + xx); m0 = Math.min(m0, cur[k]); m1 = Math.min(m1, cur[k + 1]); m2 = Math.min(m2, cur[k + 2]); M0 = Math.max(M0, cur[k]); M1 = Math.max(M1, cur[k + 1]); M2 = Math.max(M2, cur[k + 2]);
          }
          h0 = Math.min(M0, Math.max(m0, h0)); h1 = Math.min(M1, Math.max(m1, h1)); h2 = Math.min(M2, Math.max(m2, h2));
        }
        outB[3 * i] = h0 + (cur[3 * i] - h0) * a; outB[3 * i + 1] = h1 + (cur[3 * i + 1] - h1) * a; outB[3 * i + 2] = h2 + (cur[3 * i + 2] - h2) * a;
      }
    }
    hist.set(outB); lastMode = mode; prevT = t; prevCam = cam; prevBall = [bx, by];
    if (!off || off.width !== VW || off.height !== VH) { off = document.createElement('canvas'); off.width = VW; off.height = VH; }
    const ctx = off.getContext('2d'), im = ctx.createImageData(VW, VH);
    for (let i = 0; i < n; i++) { im.data[4 * i] = 255 * Math.pow(Math.min(1, outB[3 * i]), .9); im.data[4 * i + 1] = 255 * Math.pow(Math.min(1, outB[3 * i + 1]), .9); im.data[4 * i + 2] = 255 * Math.pow(Math.min(1, outB[3 * i + 2]), .9); im.data[4 * i + 3] = 255; }
    ctx.putImageData(im, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(off, 0, 0, W, H);
    const lab = ['No anti-aliasing', 'Jitter, no history', 'History, no clamp', 'TAA with neighbourhood clamp', '16 samples per pixel (reference)'][mode];
    g.font = '600 13px Inter, sans-serif'; const tw = g.measureText(lab).width;
    g.fillStyle = 'rgba(10,12,16,.7)'; g.fillRect(10, 10, tw + 20, 26); g.fillStyle = '#fff'; g.fillText(lab, 20, 28);
  });

  // Halton points inside one pixel
  animCanvas($id('taaJit'), (g, W, H) => {
    const s = Math.min(W - 40, H - 30), x0 = (W - s) / 2, y0 = 12, k = ink();
    g.clearRect(0, 0, W, H); g.strokeStyle = k; g.lineWidth = 1.5; g.strokeRect(x0, y0, s, s);
    g.globalAlpha = .2; g.beginPath(); g.moveTo(x0 + s / 2, y0); g.lineTo(x0 + s / 2, y0 + s); g.moveTo(x0, y0 + s / 2); g.lineTo(x0 + s, y0 + s / 2); g.stroke(); g.globalAlpha = 1;
    g.font = '11px Inter, sans-serif'; g.textAlign = 'center';
    JIT.forEach(([jx, jy], i) => {
      const x = x0 + (jx + .5) * s, y = y0 + (jy + .5) * s;
      g.fillStyle = i < 4 ? '#b3261e' : k; g.globalAlpha = i < 4 ? 1 : .55; g.beginPath(); g.arc(x, y, i < 4 ? 5 : 3.5, 0, 7); g.fill();
      g.globalAlpha = 1; g.fillStyle = k; g.fillText(i + 1, x + 10, y - 6);
    });
    g.textAlign = 'start';
  }, false);
}
