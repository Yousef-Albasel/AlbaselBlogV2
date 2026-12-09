{
  const $ = id => document.getElementById(id);
  const ACC = '#0c6f7a';
  // ---------- Hero: the pond, ray traced in one fragment shader ----------
  const cv = $('pond'), gl = cv.getContext('webgl', { antialias: false });
  const FS = `precision highp float;
  varying vec2 v_UV;
  uniform vec2 res; uniform float time, elev, azim;
  uniform vec3 sunDir, lightColor, ambientColor, groundAmbient, skyZenith, skyHorizon, lampColor;
  uniform float useFresnel, useRipples, useGlint, mode;
  const float pondRadius = 5.0, pondBank = 2.2, pondDepth = 1.3, waterLevel = -0.08;
  float GroundHeight(vec2 xz){ float t = clamp((pondRadius + pondBank - length(xz)) / (pondBank * 1.5), 0.0, 1.0); return -pondDepth * t * t * (3.0 - 2.0 * t); }
  vec3 WaterNormal(vec2 p){
    vec2 slope = vec2(0.0);
    vec2 dirs[5]; dirs[0]=vec2(1.0,0.3); dirs[1]=vec2(-0.4,1.0); dirs[2]=vec2(0.7,-0.8); dirs[3]=vec2(-1.0,-0.2); dirs[4]=vec2(0.2,1.0);
    float freq[5]; freq[0]=0.9; freq[1]=1.4; freq[2]=2.3; freq[3]=3.7; freq[4]=5.9;
    float amp[5]; amp[0]=0.040; amp[1]=0.030; amp[2]=0.018; amp[3]=0.010; amp[4]=0.006;
    float speed[5]; speed[0]=0.8; speed[1]=1.1; speed[2]=1.6; speed[3]=2.2; speed[4]=3.0;
    for (int i = 0; i < 5; ++i) { vec2 d = normalize(dirs[i]); slope += d * freq[i] * amp[i] * cos(dot(d, p) * freq[i] + time * speed[i]); }
    return normalize(vec3(-slope.x, 1.0, -slope.y));
  }
  vec3 Hemi(vec3 n){ return mix(groundAmbient, ambientColor, clamp(n.y * 0.5 + 0.5, 0.0, 1.0)); }
  vec3 LampPos(int i){ return i == 0 ? vec3(6.4, 1.3, 2.2) : vec3(-3.0, 1.3, 6.2); }
  vec3 Lamps(vec3 p, vec3 n){
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 2; ++i) {
      vec3 d = LampPos(i) - p; float dist = length(d); float x = dist / 7.0;
      if (x < 1.0) sum += lampColor * (1.0 - x*x) * (1.0 - x*x) * max(dot(n, d / dist) * 0.7 + 0.3, 0.0);
    }
    return sum;
  }
  vec3 SkyCol(vec3 rd){
    vec3 L = normalize(sunDir);
    vec3 c = mix(skyHorizon, skyZenith, sqrt(clamp(rd.y, 0.0, 1.0)));
    float s = max(dot(rd, L), 0.0); float vis = smoothstep(-0.1, 0.05, L.y);
    c += (vec3(1.0,0.8,0.5)*pow(s,16.0)*0.2 + vec3(1.0,0.95,0.8)*pow(s,256.0)*0.8 + vec3(1.0)*pow(s,2048.0)*3.0) * vis;
    return c;
  }
  vec3 GroundCol(vec3 p){
    float r = length(p.xz);
    float var = sin(p.x * 0.43 + 1.7 * sin(p.z * 0.31)) * sin(p.z * 0.37 + 1.3 * sin(p.x * 0.29));
    vec3 grass = mix(vec3(0.22, 0.38, 0.10), vec3(0.36, 0.48, 0.14), var * 0.5 + 0.5);
    vec3 mud = vec3(0.36, 0.30, 0.20);
    vec3 alb = mix(mud, grass, smoothstep(pondRadius + 0.4, pondRadius + pondBank, r));
    float e = 0.05;
    vec3 n = normalize(vec3(GroundHeight(p.xz - vec2(e, 0.0)) - GroundHeight(p.xz + vec2(e, 0.0)), 2.0 * e,
                            GroundHeight(p.xz - vec2(0.0, e)) - GroundHeight(p.xz + vec2(0.0, e))));
    vec3 L = normalize(sunDir);
    return alb * (Hemi(n) + lightColor * max(dot(n, L), 0.0) * 0.7 + Lamps(p, n));
  }
  // March a ray to the ground height field. Returns t, or -1.
  float MarchGround(vec3 ro, vec3 rd, float tMax){
    float t = 0.0;
    for (int i = 0; i < 140; ++i) {
      vec3 p = ro + rd * t; float h = p.y - GroundHeight(p.xz);
      if (h < 0.002) return t;
      t += max(0.015, h * 0.45); if (t > tMax) break;
    }
    return -1.0;
  }
  void main(){
    vec2 ndc = v_UV * 2.0 - 1.0; float aspect = res.x / res.y;
    vec3 target = vec3(0.0, -0.2, 0.0); float dist = 11.5;
    vec3 ro = target + dist * vec3(cos(elev) * sin(azim), sin(elev), cos(elev) * cos(azim));
    vec3 fw = normalize(target - ro), rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0))), up = cross(rt, fw);
    vec3 rd = normalize(fw + rt * ndc.x * aspect * 0.55 + up * ndc.y * 0.55);
    vec3 L = normalize(sunDir);
    vec3 col = SkyCol(rd);
    float tw = rd.y < 0.0 ? (waterLevel - ro.y) / rd.y : -1.0;
    vec3 pw = ro + rd * tw;
    bool water = tw > 0.0 && GroundHeight(pw.xz) < waterLevel && MarchGround(ro, rd, tw) < 0.0;
    if (water) {
      float depth = waterLevel - GroundHeight(pw.xz);
      vec3 N = useRipples > 0.5 ? WaterNormal(pw.xz) : vec3(0.0, 1.0, 0.0);
      vec3 V = -rd;
      float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
      if (useFresnel < 0.5) fresnel = 0.3;
      vec3 R = reflect(-V, N);
      vec3 sky = mix(skyHorizon, skyZenith, sqrt(clamp(R.y, 0.0, 1.0)));
      vec3 shallow = vec3(0.20, 0.33, 0.27), deep = vec3(0.04, 0.15, 0.19);
      vec3 body = mix(shallow, deep, clamp(depth / 0.9, 0.0, 1.0));
      body *= Hemi(vec3(0.0, 1.0, 0.0)) + lightColor * max(L.y, 0.0) * 0.6;
      vec3 c = mix(body, sky, fresnel);
      c += Lamps(pw + vec3(0.0, 0.3, 0.0), N) * (0.12 + 0.5 * fresnel);
      if (useGlint > 0.5) c += lightColor * pow(max(dot(R, L), 0.0), 220.0) * 2.5;
      float shore = 1.0 - smoothstep(0.0, 0.08, depth);
      c = mix(c, vec3(0.75, 0.78, 0.72) * (ambientColor + lightColor * 0.5), shore * 0.35);
      float alpha = mix(0.55, 0.92, clamp(depth * 1.6, 0.0, 1.0));
      alpha = max(alpha, fresnel);
      alpha *= smoothstep(0.0, 0.05, depth);
      float tf = MarchGround(pw, rd, 12.0);
      vec3 floorCol = tf > 0.0 ? GroundCol(pw + rd * tf) : body;
      col = mix(floorCol, c, alpha);
      if (mode > 0.5 && mode < 1.5) col = vec3(fresnel);
      if (mode > 1.5 && mode < 2.5) col = N * 0.5 + 0.5;
      if (mode > 2.5) col = mix(vec3(0.95, 0.9, 0.6), vec3(0.05, 0.1, 0.35), clamp(depth / pondDepth, 0.0, 1.0));
    } else {
      float tg = MarchGround(ro, rd, 80.0);
      if (tg > 0.0) col = GroundCol(ro + rd * tg);
      if (mode > 0.5 && tg > 0.0) col *= 0.35;
    }
    for (int i = 0; i < 2; ++i) { // lanterns as small glowing points
      vec3 d = LampPos(i) - ro; float along = dot(d, rd); float off = length(d - rd * along);
      col += lampColor * 1.6 * smoothstep(0.16, 0.0, off) * step(0.0, along);
    }
    gl_FragColor = vec4(col, 1.0);
  }`;
  const VS = `attribute vec2 aPos; varying vec2 v_UV; void main(){ v_UV = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
  const LOOKS = {
    day:    { sun: [0.45, 0.78, -0.43], light: [1.0, 0.96, 0.88], amb: [0.42, 0.48, 0.58], z: [0.22, 0.46, 0.86], h: [0.68, 0.81, 0.94], lamp: 0 },
    sunset: { sun: [-0.55, 0.10, -0.83], light: [1.0, 0.62, 0.38], amb: [0.30, 0.26, 0.36], z: [0.22, 0.25, 0.52], h: [0.98, 0.48, 0.28], lamp: 0.3 },
    night:  { sun: [0.3, -0.4, -0.86], light: [0.07, 0.09, 0.16], amb: [0.05, 0.06, 0.12], z: [0.02, 0.03, 0.09], h: [0.07, 0.09, 0.18], lamp: 1 } };
  let look = 'sunset', prog = null; const U = {};
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['res', 'time', 'elev', 'azim', 'sunDir', 'lightColor', 'ambientColor', 'groundAmbient', 'skyZenith', 'skyHorizon', 'lampColor', 'useFresnel', 'useRipples', 'useGlint', 'mode']) U[n] = gl.getUniformLocation(prog, n);
  } else cv.parentElement.insertAdjacentHTML('beforeend', '<p style="position:absolute;inset:auto 16px 16px;color:#fff">WebGL is not available in this browser, so the live pond can not run here.</p>');
  let az = 0.5, spin = false, last = 0;
  function frame(t) {
    if (!prog) return;
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.25);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    const L = LOOKS[look], n = Math.hypot(...L.sun);
    gl.uniform2f(U.res, w, h); gl.uniform1f(U.time, t); gl.uniform1f(U.elev, +$('ang').value * Math.PI / 180); gl.uniform1f(U.azim, az);
    gl.uniform3fv(U.sunDir, L.sun.map(v => v / n)); gl.uniform3fv(U.lightColor, L.light); gl.uniform3fv(U.ambientColor, L.amb); gl.uniform3fv(U.groundAmbient, L.amb.map(v => v * .6));
    gl.uniform3fv(U.skyZenith, L.z); gl.uniform3fv(U.skyHorizon, L.h); gl.uniform3fv(U.lampColor, [1.0, 0.68, 0.36].map(v => v * L.lamp * ($('wLamp').checked ? 1 : 0)));
    gl.uniform1f(U.useFresnel, $('wFr').checked ? 1 : 0); gl.uniform1f(U.useRipples, $('wRip').checked ? 1 : 0); gl.uniform1f(U.useGlint, $('wGl').checked ? 1 : 0);
    gl.uniform1f(U.mode, +document.querySelector('input[name=wMode]:checked').value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(ms) { const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; if (spin) az += dt * 0.15; frame(reduceMotion ? 1 : ms / 1000); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  $('ang').addEventListener('input', e => $('angO').textContent = e.target.value + '°');
  $('spin').addEventListener('click', () => { spin = !spin; $('spin').textContent = spin ? 'Stop orbit' : 'Orbit'; });
  for (const b of document.querySelectorAll('[data-look]')) b.addEventListener('click', () => { look = b.dataset.look; for (const o of document.querySelectorAll('[data-look]')) o.setAttribute('aria-pressed', String(o === b)); });

  // ---------- Milestones 1 and 2: reflectance against angle ----------
  const n1 = 1.0, n2 = 1.333;
  const exact = ci => { const si = Math.sqrt(1 - ci * ci) * n1 / n2; if (si >= 1) return 1; const ct = Math.sqrt(1 - si * si);
    const rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), rp = (n1 * ct - n2 * ci) / (n1 * ct + n2 * ci); return (rs * rs + rp * rp) / 2; };
  const schlick = ci => 0.02 + 0.98 * Math.pow(1 - ci, 5);
  const fc = $('fres'); let fg, fW, fH;
  function drawFres() {
    if (!fg) return; const c = fg, W = fW, H = fH, ink = getComputedStyle(document.body).color;
    c.clearRect(0, 0, W, H);
    const deg = +$('fa').value, th = deg * Math.PI / 180, ci = Math.cos(th), Fe = exact(ci), Fs = schlick(ci);
    $('faO').textContent = deg + '°'; $('frE').textContent = (Fe * 100).toFixed(1) + '%'; $('frS').textContent = (Fs * 100).toFixed(1) + '%';
    const two = W > 520, dw = two ? W * .42 : W, dh = two ? H : H * .48;
    // left: the rays at the surface, line width shows how much light goes each way
    const sx = dw / 2, sy = dh * .55;
    c.fillStyle = ACC; c.globalAlpha = .22; c.fillRect(0, sy, dw, dh - sy); c.globalAlpha = 1;
    c.strokeStyle = ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(10, sy); c.lineTo(dw - 10, sy); c.stroke();
    c.setLineDash([3, 4]); c.globalAlpha = .5; c.beginPath(); c.moveTo(sx, sy - dh * .45); c.lineTo(sx, sy + dh * .4); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    const len = Math.min(dw, dh) * .45, ex = sx - Math.sin(th) * len, ey = sy - Math.cos(th) * len;
    c.strokeStyle = ink; c.lineWidth = 2.5; c.beginPath(); c.moveTo(ex, ey); c.lineTo(sx, sy); c.stroke();
    c.fillStyle = ink; c.beginPath(); c.arc(ex, ey, 5, 0, 7); c.fill();
    c.strokeStyle = '#e8962e'; c.lineWidth = 1 + 9 * Fe; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.sin(th) * len, sy - Math.cos(th) * len); c.stroke();
    const tt = Math.asin(Math.sin(th) / n2); c.strokeStyle = ACC; c.lineWidth = 1 + 9 * (1 - Fe); c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.sin(tt) * len * .8, sy + Math.cos(tt) * len * .8); c.stroke();
    c.font = '13px Inter, sans-serif'; c.fillStyle = ink; c.fillText('eye', Math.max(4, ex - 30), Math.max(14, ey - 6));
    c.fillStyle = '#c47a14'; c.fillText('reflected', Math.min(dw - 70, sx + Math.sin(th) * len - 20), Math.max(16, sy - Math.cos(th) * len - 8));
    c.fillStyle = ACC; c.fillText('into the water', sx + 10, Math.min(dh - 6, sy + len * .75));
    // right: the curves
    const ox = two ? dw + 30 : 34, oy = two ? 16 : dh + 16, pw = two ? W - dw - 50 : W - 50, ph = two ? H - 50 : H - dh - 50;
    c.strokeStyle = ink; c.globalAlpha = .3; c.lineWidth = 1; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox, oy + ph); c.lineTo(ox + pw, oy + ph); c.stroke(); c.globalAlpha = 1;
    const curve = (f, col, dash) => { c.strokeStyle = col; c.lineWidth = 2.4; c.setLineDash(dash); c.beginPath(); for (let i = 0; i <= 180; i++) { const a = i / 180 * 90, y = f(Math.cos(a * Math.PI / 180)); const X = ox + a / 90 * pw, Y = oy + ph - y * ph; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke(); c.setLineDash([]); };
    curve(exact, ink, []); curve(schlick, ACC, [6, 4]);
    const mx = ox + deg / 90 * pw; c.globalAlpha = .4; c.strokeStyle = ink; c.beginPath(); c.moveTo(mx, oy); c.lineTo(mx, oy + ph); c.stroke(); c.globalAlpha = 1;
    c.fillStyle = '#e8962e'; c.beginPath(); c.arc(mx, oy + ph - Fe * ph, 5, 0, 7); c.fill();
    c.fillStyle = ink; c.fillText('0°, straight down', ox + 4, oy + ph + 18); c.fillText('90°', ox + pw - 22, oy + ph + 18);
    c.fillText('real water', ox + pw * .3, oy + ph - 10); c.fillStyle = ACC; c.fillText('Schlick, dashed', ox + pw * .5, oy + ph * .5);
  }
  fitCanvas(fc, (ctx, w, h) => { fg = ctx; fW = w; fH = h; drawFres(); });
  $('fa').addEventListener('input', drawFres);

  // ---------- Milestone 4: wave builder ----------
  const WAVES = [[0.9, 0.040, 0.8], [1.4, 0.030, 1.1], [2.3, 0.018, 1.6], [3.7, 0.010, 2.2], [5.9, 0.006, 3.0]]; // freq, amp, speed
  const wc = $('waves'); let wg, wW, wH;
  function drawWaves(t) {
    if (!wg) return; const c = wg, W = wW, H = wH, ink = getComputedStyle(document.body).color;
    c.clearRect(0, 0, W, H);
    const on = WAVES.map((_, i) => $('wv' + i).checked), span = 14, mid1 = H * .3, mid2 = H * .76, sy = H * 2.6;
    c.font = '13px Inter, sans-serif'; c.fillStyle = ink; c.fillText('height', 8, 16); c.fillText('slope, which becomes the normal', 8, H * .54);
    c.globalAlpha = .25; c.strokeStyle = ink; c.beginPath(); c.moveTo(0, mid1); c.lineTo(W, mid1); c.moveTo(0, mid2); c.lineTo(W, mid2); c.stroke(); c.globalAlpha = 1;
    const fns = [[mid1, 1, (x, i) => WAVES[i][1] * Math.sin(x * WAVES[i][0] + t * WAVES[i][2])], [mid2, .55, (x, i) => WAVES[i][0] * WAVES[i][1] * Math.cos(x * WAVES[i][0] + t * WAVES[i][2])]];
    for (const [mid, k, f] of fns) {
      WAVES.forEach((_, i) => { if (!on[i]) return; c.strokeStyle = ink; c.globalAlpha = .22; c.lineWidth = 1; c.beginPath();
        for (let px = 0; px <= W; px += 3) { const y = mid - f(px / W * span, i) * sy * k; px ? c.lineTo(px, y) : c.moveTo(px, y); } c.stroke(); });
      c.globalAlpha = 1; c.strokeStyle = ACC; c.lineWidth = 2.6; c.beginPath();
      for (let px = 0; px <= W; px += 2) { let s = 0; WAVES.forEach((_, i) => { if (on[i]) s += f(px / W * span, i); }); const y = mid - s * sy * k; px ? c.lineTo(px, y) : c.moveTo(px, y); }
      c.stroke();
    }
  }
  fitCanvas(wc, (ctx, w, h) => { wg = ctx; wW = w; wH = h; drawWaves(0); });
  const wLoop = ms => { drawWaves(ms / 1000); requestAnimationFrame(wLoop); };
  if (!reduceMotion) requestAnimationFrame(wLoop);
  for (let i = 0; i < 5; i++) $('wv' + i).addEventListener('change', () => drawWaves(performance.now() / 1000));

  // ---------- Milestones 5 and 7: basin cross-section ----------
  fitCanvas($('basin'), (c, W, H) => {
    const ink = getComputedStyle(document.body).color, R = 5, B = 2.2, D = 1.3, WL = -0.08, span = 9;
    const gh = r => { const t = Math.min(1, Math.max(0, (R + B - Math.abs(r)) / (B * 1.5))); return -D * t * t * (3 - 2 * t); };
    const X = r => W / 2 + r / span * W / 2, Y = y => H * .3 - y / 1.6 * H * .6;
    for (let px = 0; px < W; px += 2) {
      const r = (px - W / 2) / (W / 2) * span, g = gh(r), depth = WL - g;
      if (depth > 0) {
        const k = Math.min(1, depth / 0.9), sh = [51, 84, 69], dp = [10, 38, 48], col = sh.map((s, i) => Math.round(s + (dp[i] - s) * k));
        const a = Math.min(1, Math.max(0, depth / 0.05)) * (0.55 + (0.92 - 0.55) * Math.min(1, depth * 1.6));
        c.fillStyle = `rgba(${col},${a.toFixed(3)})`; c.fillRect(px, Y(WL), 2, Y(g) - Y(WL));
      }
    }
    c.fillStyle = '#8a7350'; c.beginPath(); c.moveTo(0, H); for (let px = 0; px <= W; px += 2) c.lineTo(px, Y(gh((px - W / 2) / (W / 2) * span))); c.lineTo(W, H); c.fill();
    c.strokeStyle = '#4f9a3d'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, Y(0)); c.lineTo(X(-R - B), Y(0)); c.moveTo(X(R + B), Y(0)); c.lineTo(W, Y(0)); c.stroke();
    c.setLineDash([5, 4]); c.strokeStyle = ink; c.lineWidth = 1.2; c.beginPath(); c.moveTo(X(-R - B), Y(WL)); c.lineTo(X(R + B), Y(WL)); c.stroke(); c.setLineDash([]);
    c.font = '13px Inter, sans-serif'; c.fillStyle = ink;
    c.fillText('water disc: radius + bank', 8, Y(WL) - 10);
    c.fillStyle = '#e6f2f0'; c.fillText('shallow', X(-R + .2), Y(WL) + 18); c.fillText('deep', X(-.4), Y(WL) + 30);
    c.fillStyle = '#fff'; c.fillText('outside the bank the ground is above', 8, H - 26); c.fillText('the water, so those pixels are discarded', 8, H - 9);
  });
}
