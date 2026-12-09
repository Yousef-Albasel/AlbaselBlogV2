{
  const $ = id => document.getElementById(id);
  const ACC = '#c94f22';
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Keyframes by hour. Dawn and dusk are the game's values (Scene.cpp, SkyColorsAt);
  // the night and midday colours here are stand-ins for the demo.
  const KEYS = [
    { h: 0, z: [0.02, 0.03, 0.09], hz: [0.07, 0.09, 0.18], n: 1 },
    { h: 5.0, z: [0.03, 0.04, 0.11], hz: [0.10, 0.11, 0.22], n: 1 },
    { h: 6.5, z: [0.28, 0.40, 0.70], hz: [0.98, 0.62, 0.38], n: 0 },
    { h: 9.0, z: [0.22, 0.46, 0.86], hz: [0.68, 0.81, 0.94], n: 0 },
    { h: 16.5, z: [0.22, 0.46, 0.86], hz: [0.70, 0.82, 0.93], n: 0 },
    { h: 18.2, z: [0.22, 0.25, 0.52], hz: [0.98, 0.48, 0.28], n: 0 },
    { h: 19.8, z: [0.03, 0.04, 0.11], hz: [0.10, 0.11, 0.22], n: 1 },
    { h: 24, z: [0.02, 0.03, 0.09], hz: [0.07, 0.09, 0.18], n: 1 }];
  function skyAt(h) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = (h - a.h) / (b.h - a.h);
    return { z: mix(a.z, b.z, t), hz: mix(a.hz, b.hz, t), n: a.n + (b.n - a.n) * t };
  }
  function sunAt(h) { // a simple arc for the demo: rises at 5:30, sets at 19:00, left to right across the view
    const a = (h - 5.5) / 13.5 * Math.PI, v = [-Math.cos(a) * 0.9, Math.sin(a) * 0.75, -1.1], l = Math.hypot(...v);
    return v.map(x => x / l);
  }
  const fmt = h => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };
  let hour = 18.0;

  // ---------- Hero: the sky shader, ported to WebGL 1 ----------
  const cv = $('sky'), gl = cv.getContext('webgl', { antialias: false });
  const FS = `precision highp float;
  varying vec2 v_UV;
  uniform vec2 res; uniform float time, cirrus, cumulus, uNight, fogDensity;
  uniform vec3 sunDir, uZenith, uHorizon, lightColor, ambientColor, groundAmbient, fogColor, lampColor;
  uniform float Lsun, Lhorizon, Lrays, Lclouds, Lstars, Lground, Ldebug;
  float hash(float n){ return fract(sin(n) * 43758.5453123); }
  float noise(vec3 x){ vec3 p = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); float n = p.x + p.y*57.0 + p.z*113.0;
    return mix(mix(mix(hash(n),hash(n+1.0),f.x),mix(hash(n+57.0),hash(n+58.0),f.x),f.y),
               mix(mix(hash(n+113.0),hash(n+114.0),f.x),mix(hash(n+170.0),hash(n+171.0),f.x),f.y),f.z); }
  float fbm(vec3 p){ float f = 0.0; f += 0.5*noise(p); p *= 2.02; f += 0.25*noise(p); p *= 2.03; f += 0.125*noise(p); p *= 2.01; f += 0.0625*noise(p); return f/0.9375; }
  vec3 Sky(vec3 rayDir){
    vec3 sd = normalize(sunDir); float sunDot = max(dot(rayDir, sd), 0.0); float y = rayDir.y;
    vec3 skyMid = mix(uHorizon, uZenith, 0.6); vec3 c;
    if (y > 0.3) c = mix(skyMid, uZenith, clamp((y-0.3)/0.7, 0.0, 1.0));
    else if (y > 0.0) c = mix(uHorizon, skyMid, y/0.3);
    else c = mix(uHorizon, uHorizon*0.9, clamp(-y*2.0, 0.0, 1.0));
    float sunVisible = smoothstep(-0.12, 0.05, sd.y);
    c = mix(c, vec3(1.0,0.85,0.6), pow(sunDot,4.0)*0.25*sunVisible*Lsun);
    c += (vec3(1.0,0.8,0.5)*pow(sunDot,16.0)*0.2 + vec3(1.0,0.9,0.6)*pow(sunDot,64.0)*0.4 + vec3(1.0,0.95,0.8)*pow(sunDot,256.0)*0.8 + vec3(1.0,1.0,0.95)*pow(sunDot,2048.0)*3.0)*sunVisible*Lsun;
    float rayAngle = atan(rayDir.x, rayDir.z);
    float rn = fbm(vec3(rayAngle*8.0, y*4.0 + time*0.02, time*0.01));
    c += vec3(1.0,0.9,0.7) * pow(sunDot,8.0)*rn*0.15*smoothstep(0.0,0.3,y)*sunVisible*Lrays;
    vec3 cell = floor(rayDir*260.0);
    c += vec3(0.9,0.92,1.0)*step(0.9975, hash(dot(cell, vec3(1.0,57.0,113.0))))*uNight*smoothstep(0.05,0.3,y)*Lstars;
    float hg = pow(1.0-abs(y), 12.0); vec3 hc = mix(uHorizon, vec3(1.0,0.85,0.6), sunDot*0.5*sunVisible);
    c += hc*hg*0.2*(1.0-0.7*uNight)*Lhorizon;
    if (y > 0.0 && Lclouds > 0.5) {
      vec2 uv = rayDir.xz/(rayDir.y+0.1)*8.0;
      float cn = fbm(vec3(uv*0.5 + time*0.01, time*0.005)); float cm = smoothstep(cirrus,1.0,cn)*smoothstep(0.0,0.2,y);
      vec3 cc = mix(vec3(1.0,0.98,0.95), vec3(1.0,0.95,0.85), sunDot*0.4)*mix(1.0,0.18,uNight);
      c = mix(c, cc, cm*0.4);
      float un = fbm(vec3(uv*0.3 + time*0.005, 0.0)); float um = smoothstep(cumulus,1.0,un*1.1)*smoothstep(0.0,0.15,y);
      float lit = dot(sd, vec3(0,1,0))*0.3+0.7;
      vec3 col = mix(vec3(0.7,0.75,0.8), vec3(1.0,0.98,0.95)*lit, un) + vec3(1.0,0.9,0.7)*sunDot*0.15;
      col = mix(col, col*uHorizon*1.4, 0.35)*mix(1.0,0.18,uNight);
      c = mix(c, col, um*0.6);
    }
    return c;
  }
  void main(){
    vec2 ndc = v_UV*2.0-1.0; float aspect = res.x/res.y;
    vec3 fwd = normalize(vec3(0.0, 0.16, -1.0)), right = vec3(1.0,0.0,0.0), up = normalize(cross(right, fwd));
    vec3 rayDir = normalize(fwd + right*ndc.x*aspect*0.62 + up*ndc.y*0.62);
    if (Ldebug > 0.5) { gl_FragColor = vec4(rayDir*0.5+0.5, 1.0); return; }
    vec3 color = Sky(rayDir);
    if (rayDir.y < 0.0 && Lground > 0.5) {
      vec3 cam = vec3(0.0, 1.7, 0.0); float t = -cam.y/rayDir.y; vec3 p = cam + rayDir*t;
      float patch = fbm(vec3(p.xz*0.18, 0.0));
      vec3 albedo = mix(vec3(0.20,0.36,0.09), vec3(0.42,0.55,0.15), patch);
      float path = smoothstep(1.6, 1.2, abs(p.x - 0.35*p.z - 1.0)); albedo = mix(albedo, vec3(0.55,0.44,0.30), path);
      vec3 L = normalize(sunDir);
      vec3 amb = mix(groundAmbient, ambientColor, 1.0); // normal points up: all sky
      vec3 lit = albedo*(amb + lightColor*max(L.y,0.0)*0.65);
      vec3 d = vec3(-2.6, 1.4, -9.0) - p; float dist = length(d); float x = dist/7.0;
      if (x < 1.0) { float fall = (1.0-x*x)*(1.0-x*x); lit += albedo*lampColor*fall*max(dot(vec3(0,1,0), d/dist)*0.7+0.3, 0.0); }
      float fd = max(length(p-cam)-35.0, 0.0)*fogDensity;
      color = mix(lit, fogColor, 1.0-exp(-fd*fd));
    }
    gl_FragColor = vec4(pow(color, vec3(1.0)), 1.0);
  }`;
  const VS = `attribute vec2 aPos; varying vec2 v_UV; void main(){ v_UV = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }`;
  let prog = null, U = {};
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['res', 'time', 'cirrus', 'cumulus', 'uNight', 'fogDensity', 'sunDir', 'uZenith', 'uHorizon', 'lightColor', 'ambientColor', 'groundAmbient', 'fogColor', 'lampColor', 'Lsun', 'Lhorizon', 'Lrays', 'Lclouds', 'Lstars', 'Lground', 'Ldebug']) U[n] = gl.getUniformLocation(prog, n);
  } else { cv.parentElement.insertAdjacentHTML('beforeend', '<p style="position:absolute;inset:auto 16px 16px;color:#fff">WebGL is not available in this browser, so the live sky can not run here.</p>'); }
  const layer = id => $(id).checked ? 1 : 0;
  function frame(tsec) {
    if (!prog) return;
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    const s = skyAt(hour), sun = sunAt(hour), day = sstep(-0.1, 0.25, sun[1]);
    const light = mix([0.10, 0.12, 0.22], mix([1.0, 0.62, 0.38], [1.0, 0.96, 0.88], sstep(0.05, 0.5, sun[1])), day);
    const amb = mix([0.05, 0.06, 0.12], mix(s.z, [0.62, 0.70, 0.82], 0.5), day).map(v => v * 0.85);
    const fogFixed = $('lFix').checked;
    gl.uniform2f(U.res, w, h); gl.uniform1f(U.time, tsec); gl.uniform1f(U.cirrus, 0.55); gl.uniform1f(U.cumulus, +$('cov').value / 100);
    gl.uniform1f(U.uNight, s.n); gl.uniform1f(U.fogDensity, 0.011);
    gl.uniform3fv(U.sunDir, sun); gl.uniform3fv(U.uZenith, s.z); gl.uniform3fv(U.uHorizon, s.hz);
    gl.uniform3fv(U.lightColor, light); gl.uniform3fv(U.ambientColor, amb); gl.uniform3fv(U.groundAmbient, amb.map(v => v * 0.6));
    gl.uniform3fv(U.fogColor, fogFixed ? [0.62, 0.72, 0.86] : s.hz);
    gl.uniform3fv(U.lampColor, [1.0, 0.68, 0.36].map(v => v * 1.4 * s.n * (layer('lLamp'))));
    for (const [u, id] of [['Lsun', 'lSun'], ['Lhorizon', 'lHz'], ['Lrays', 'lRays'], ['Lclouds', 'lCl'], ['Lstars', 'lSt'], ['Lground', 'lGr'], ['Ldebug', 'lDbg']]) gl.uniform1f(U[u], layer(id));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let playing = false, last = 0;
  const setHour = h => { hour = (h + 24) % 24; $('hr').value = hour; $('hrO').textContent = fmt(hour); drawStrip(); };
  function loop(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (playing) setHour(hour + dt * 1.2); frame(reduceMotion ? 0 : t / 1000); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  $('hr').addEventListener('input', e => setHour(+e.target.value));
  $('play').addEventListener('click', () => { playing = !playing; $('play').textContent = playing ? 'Pause' : 'Play the day'; });
  for (const b of document.querySelectorAll('[data-h]')) b.addEventListener('click', () => setHour(+b.dataset.h));
  $('cov').addEventListener('input', e => $('covO').textContent = (e.target.value / 100).toFixed(2));

  // ---------- Milestone 3: 24 hour keyframe strip ----------
  const sc = $('strip'); let sg, sW, sH;
  function drawStrip() {
    if (!sg) return; const c = sg, W = sW, H = sH, ink = getComputedStyle(document.body).color, top = 8, bot = H - 30;
    const css = v => `rgb(${v.map(x => Math.round(Math.min(1, x) * 255)).join(',')})`;
    for (let x = 0; x < W; x += 2) {
      const s = skyAt(x / W * 24), gr = c.createLinearGradient(0, top, 0, bot);
      gr.addColorStop(0, css(s.z)); gr.addColorStop(1, css(s.hz)); c.fillStyle = gr; c.fillRect(x, top, 2.5, bot - top);
    }
    c.clearRect(0, bot, W, H - bot);
    c.fillStyle = ink; c.font = '13px Inter, sans-serif'; c.strokeStyle = ink;
    for (const k of KEYS) { const x = k.h / 24 * W; c.globalAlpha = .6; c.beginPath(); c.moveTo(x, bot); c.lineTo(x, bot + 6); c.stroke(); c.globalAlpha = 1; }
    for (const h of [0, 6, 12, 18]) c.fillText(String(h).padStart(2, '0') + ':00', Math.min(W - 40, h / 24 * W + 2), H - 8);
    const x = hour / 24 * W; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, top); c.lineTo(x, bot); c.stroke(); c.strokeStyle = '#000'; c.lineWidth = 1; c.stroke();
  }
  fitCanvas(sc, (ctx, w, h) => { sg = ctx; sW = w; sH = h; drawStrip(); });

  // ---------- Milestone 4: powers of the sun dot ----------
  fitCanvas($('pows'), (c, W, H) => {
    const ink = getComputedStyle(document.body).color, m = { l: 36, r: 70, t: 14, b: 30 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    c.strokeStyle = ink; c.globalAlpha = .3; c.beginPath(); c.moveTo(m.l, m.t); c.lineTo(m.l, m.t + ph); c.lineTo(m.l + pw, m.t + ph); c.stroke(); c.globalAlpha = 1;
    const ns = [4, 16, 64, 256, 2048], cols = ['#f2c28c', '#eea061', '#e07a3c', ACC, '#7a2a0c'];
    ns.forEach((n, k) => {
      c.strokeStyle = cols[k]; c.lineWidth = 2.2; c.beginPath(); let ly = 0;
      for (let i = 0; i <= 200; i++) { const deg = i / 200 * 40, y = Math.pow(Math.cos(deg * Math.PI / 180), n); const X = m.l + deg / 40 * pw, Y = m.t + ph - y * ph; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }
      c.stroke();
      const lab = n === 2048 ? 'disc' : 'n = ' + n, at = [30, 14, 7, 3.5, 1.5][k];
      const y = Math.pow(Math.cos(at * Math.PI / 180), n); c.fillStyle = cols[k]; c.font = '13px Inter, sans-serif';
      c.fillText(lab, Math.min(m.l + at / 40 * pw + 6, W - m.r + 6), m.t + ph - y * ph - 4 + k * 0);
    });
    c.fillStyle = ink; c.font = '13px Inter, sans-serif'; c.fillText('angle from the sun: 0° to 40°', m.l + 4, H - 8);
  });

  // ---------- Milestone 6: fbm octaves ----------
  const hash = n => { const s = Math.sin(n) * 43758.5453123; return s - Math.floor(s); };
  const noise3 = (x, y, z) => { const px = Math.floor(x), py = Math.floor(y), pz = Math.floor(z); let fx = x - px, fy = y - py, fz = z - pz;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz); const n = px + py * 57 + pz * 113, L = (a, b, t) => a + (b - a) * t;
    return L(L(L(hash(n), hash(n + 1), fx), L(hash(n + 57), hash(n + 58), fx), fy), L(L(hash(n + 113), hash(n + 114), fx), L(hash(n + 170), hash(n + 171), fx), fy), fz); };
  const fbmN = (x, y, oct) => { let f = 0, a = .5, s = 1, norm = 0; const m = [2.02, 2.03, 2.01]; for (let i = 0; i < oct; i++) { f += a * noise3(x * s, y * s, 0); norm += a; a *= .5; s *= m[i] || 2; } return f / norm; };
  const oc = $('oct'); let og, oW, oH;
  function drawOct() {
    if (!og) return; const c = og, W = oW, H = oH, cov = +$('octCov').value / 100, n = 4, gap = 6, w = (W - gap * (n - 1)) / n, step = 3;
    const ink = getComputedStyle(document.body).color;
    for (let k = 0; k < n; k++) {
      const x0 = k * (w + gap);
      for (let y = 0; y < H - 22; y += step) for (let x = 0; x < w; x += step) {
        const v = fbmN(x / 26 + 3, y / 26 + 7, k + 1), m = sstep(cov, 1, v * 1.1);
        const sky = [74, 128, 214], cl = [250, 246, 240], col = sky.map((s, i) => Math.round(s + (cl[i] - s) * m));
        c.fillStyle = `rgb(${col})`; c.fillRect(x0 + x, y, step, step);
      }
      c.fillStyle = ink; c.font = '13px Inter, sans-serif'; c.fillText(k + 1 + (k ? ' octaves' : ' octave'), x0 + 2, H - 6);
    }
  }
  fitCanvas(oc, (ctx, w, h) => { og = ctx; oW = w; oH = h; drawOct(); });
  $('octCov').addEventListener('input', e => { $('octCovO').textContent = (e.target.value / 100).toFixed(2); drawOct(); });

  // ---------- Milestone 8: fog curve ----------
  fitCanvas($('fog'), (c, W, H) => {
    const ink = getComputedStyle(document.body).color, m = 30, pw = W - 2 * m, ph = H - 2 * m, dens = 0.011, maxd = 250;
    c.strokeStyle = ink; c.globalAlpha = .3; c.beginPath(); c.moveTo(m, m); c.lineTo(m, m + ph); c.lineTo(m + pw, m + ph); c.stroke(); c.globalAlpha = 1;
    c.strokeStyle = ACC; c.lineWidth = 2.5; c.beginPath();
    for (let i = 0; i <= 200; i++) { const dist = i / 200 * maxd, d = Math.max(dist - 35, 0) * dens, f = 1 - Math.exp(-d * d); const X = m + i / 200 * pw, Y = m + ph - f * ph; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }
    c.stroke(); c.fillStyle = ink; c.font = '13px Inter, sans-serif';
    c.fillText('fog amount', m + 4, m - 10); c.fillText('35 m: fog starts', m + 35 / maxd * pw + 4, m + ph - 8); c.fillText(maxd + ' m', m + pw - 40, H - 8);
  });

  // ---------- Milestone 9: lantern falloff vs inverse square ----------
  fitCanvas($('lamp'), (c, W, H) => {
    const ink = getComputedStyle(document.body).color, m = 30, pw = W - 2 * m - 60, ph = H - 2 * m;
    c.strokeStyle = ink; c.globalAlpha = .3; c.beginPath(); c.moveTo(m, m); c.lineTo(m, m + ph); c.lineTo(m + pw, m + ph); c.stroke(); c.globalAlpha = 1;
    const curve = (f, col, dash) => { c.strokeStyle = col; c.lineWidth = 2.5; c.setLineDash(dash); c.beginPath(); for (let i = 0; i <= 200; i++) { const x = i / 200 * 1.3, y = Math.min(1, f(x)); const X = m + x / 1.3 * pw, Y = m + ph - y * ph; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke(); c.setLineDash([]); };
    curve(x => x < 1 ? (1 - x * x) ** 2 : 0, ACC, []);
    curve(x => 0.04 / (x * x + 0.04), ink, [5, 4]);
    c.font = '13px Inter, sans-serif'; c.fillStyle = ACC; c.fillText('(1 - x²)²', m + pw * .42, m + ph * .35); c.fillStyle = ink; c.fillText('1 / d²', m + pw * .2, m + ph * .9);
    c.fillText('radius', m + pw / 1.3 - 20, H - 8);
    c.globalAlpha = .4; c.beginPath(); c.moveTo(m + pw / 1.3, m); c.lineTo(m + pw / 1.3, m + ph); c.stroke(); c.globalAlpha = 1;
  });
}
