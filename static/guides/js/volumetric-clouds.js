{
  bindRange('vcC', v => (v / 100).toFixed(2)); bindRange('vcD', v => (v / 100).toFixed(2)); bindRange('vcS'); bindRange('vcA', v => v + '°');
  glDemo($id('vcl'), `
  uniform float cov, dens, steps, sunA, powder, lmarch;
  float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; ++i) { s += a * noise(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
  const float B0 = 2.0, B1 = 4.0;            // cloud layer between 2 and 4 units up
  float density(vec3 p){
    float h = (p.y - B0) / (B1 - B0); if (h < 0.0 || h > 1.0) return 0.0;
    vec3 w = p + vec3(time * 0.25, 0.0, time * 0.08);
    float base = fbm(w * 0.32);
    float shape = smoothstep(0.0, 0.15, h) * smoothstep(1.0, 0.45, h);   // round bottoms, thin tops
    float d = clamp((base - (1.0 - cov)) / max(cov, 0.05), 0.0, 1.0) * shape;
    d -= 0.25 * (1.0 - h) * fbm(w * 1.3) * d;                            // erode the edges
    return max(d, 0.0) * dens;
  }
  float HG(float c, float g){ float g2 = g * g; return (1.0 - g2) / (4.0 * 3.14159 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
  void main(){
    vec2 q = (v_UV * 2.0 - 1.0) * vec2(res.x / res.y, 1.0);
    vec3 ro = vec3(0.0, 0.3, 0.0), fw = normalize(vec3(0.0, 0.5, -1.0)), rt = vec3(1, 0, 0), up = cross(rt, fw);
    vec3 rd = normalize(fw * 1.3 + rt * q.x + up * q.y);
    float a = radians(sunA); vec3 L = normalize(vec3(sin(a), 0.35, -cos(a)));
    vec3 sunC = vec3(1.0, 0.93, 0.82) * 3.2, ambC = vec3(0.42, 0.55, 0.78);
    float mu = dot(rd, L);
    vec3 skyC = mix(vec3(0.55, 0.68, 0.86), vec3(0.14, 0.32, 0.68), clamp(rd.y * 1.6, 0.0, 1.0)) + vec3(1.0, 0.9, 0.7) * pow(max(mu, 0.0), 400.0) * 4.0;
    if (rd.y < 0.0) { gl_FragColor = vec4(pow(vec3(0.16, 0.2, 0.12), vec3(1.0 / 2.2)), 1.0); return; }
    float t0 = (B0 - ro.y) / rd.y, t1 = min((B1 - ro.y) / rd.y, 40.0);
    float n = steps, dt = (t1 - t0) / n, T = 1.0; vec3 acc = vec3(0.0);
    float phase = mix(HG(mu, 0.75), HG(mu, -0.25), 0.3);
    float jit = hash(vec3(gl_FragCoord.xy, time * 7.0));
    for (int i = 0; i < 64; ++i) {
      if (float(i) >= n || T < 0.01) break;
      vec3 p = ro + rd * (t0 + (float(i) + jit) * dt); float d = density(p);
      if (d > 0.001) {
        float od = 0.0;
        if (lmarch > 0.5) { for (int j = 0; j < 6; ++j) od += density(p + L * (float(j) + 0.5) * 0.3) * 0.3; }
        else od = 0.6 * dens;
        float beer = exp(-od * 1.2);
        float pw = powder > 0.5 ? 1.0 - exp(-od * 2.4) : 1.0;           // dark edges facing the sun
        vec3 S = sunC * beer * mix(1.0, 2.0 * pw, 0.6) * phase * 4.0 + ambC * (0.35 + 0.4 * (p.y - B0) / (B1 - B0));
        float tr = exp(-d * dt * 1.5);
        acc += T * S * (1.0 - tr); T *= tr;
      }
    }
    float fog = 1.0 - exp(-t0 * 0.025);
    vec3 col = skyC * T + acc; col = mix(col, skyC, fog * (1.0 - T * 0.0) * 0.6);
    col = 1.0 - exp(-col * 1.1); col = pow(col, vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }`, set => {
    set('cov', val('vcC') / 100); set('dens', val('vcD') / 100 * 2.5); set('steps', val('vcS')); set('sunA', val('vcA'));
    set('powder', val('vcP') ? 1 : 0); set('lmarch', val('vcL') ? 1 : 0);
  }, { scale: .5 });

  // Henyey-Greenstein polar plot. Light arrives from the left and travels right.
  const HG = (c, g) => (1 - g * g) / (4 * Math.PI * Math.pow(1 + g * g - 2 * g * c, 1.5));
  const hg = animCanvas($id('vcHG'), (g, W, H) => {
    const gg = val('vcG') / 100, cx = W * .42, cy = H / 2, k = ink();
    g.clearRect(0, 0, W, H); g.strokeStyle = k; g.globalAlpha = .25; g.lineWidth = 1;
    for (const r of [.25, .5, .75, 1]) { g.beginPath(); g.arc(cx, cy, r * H * .42, 0, 7); g.stroke(); }
    g.beginPath(); g.moveTo(10, cy); g.lineTo(W - 10, cy); g.stroke(); g.globalAlpha = 1;
    // normalise with a log curve so strong forward lobes still fit
    const peak = Math.max(HG(1, gg), HG(-1, gg)), sc = v => Math.log(1 + 30 * v / peak) / Math.log(31) * H * .42;
    g.fillStyle = 'rgba(12,111,122,.18)'; g.strokeStyle = '#0c6f7a'; g.lineWidth = 2.4; g.beginPath();
    for (let i = 0; i <= 360; i++) { const th = i / 180 * Math.PI, r = sc(HG(Math.cos(th), gg)); const x = cx + Math.cos(th) * r, y = cy - Math.sin(th) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = k; g.lineWidth = 2; g.beginPath(); g.moveTo(12, cy); g.lineTo(cx - 10, cy); g.stroke();
    g.fillStyle = k; g.beginPath(); g.moveTo(cx - 6, cy); g.lineTo(cx - 16, cy - 5); g.lineTo(cx - 16, cy + 5); g.fill();
    g.font = '12px Inter, sans-serif'; g.fillText('incoming light', 12, cy - 8); g.fillText('forward', W - 62, cy - 8); g.fillText('log radius', W - 70, H - 8);
  }, false);
  onChange(['vcG'], hg.redraw); bindRange('vcG', v => (v / 100).toFixed(2));
}
