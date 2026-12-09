{
  bindRange('psE', v => v + '°'); bindRange('psR', v => (v / 100).toFixed(1) + '×'); bindRange('psM', v => (v / 100).toFixed(1) + '×'); bindRange('psX');
  glDemo($id('psky'), `
  uniform float sunE, kR, kM, onR, onM, expo;
  const float Re = 6360e3, Ra = 6420e3, Hr = 8000.0, Hm = 1200.0, g = 0.76;
  const vec3 bR = vec3(5.8e-6, 13.5e-6, 33.1e-6); const float bM = 21e-6;
  const vec3 bO = vec3(0.65e-6, 1.881e-6, 0.085e-6);   // ozone only absorbs, mostly orange; it keeps twilight blue
  float ozone(float h){ return max(0.0, 1.0 - abs(h - 25e3) / 15e3); }
  // distance from p along d to the top of the atmosphere
  float toTop(vec3 p, vec3 d){ float b = dot(p, d), c = dot(p, p) - Ra * Ra; return -b + sqrt(max(b * b - c, 0.0)); }
  vec3 sky(vec3 rd, vec3 L){
    vec3 ro = vec3(0.0, Re + 2.0, 0.0);
    float tMax = toTop(ro, rd), b = dot(ro, rd), c = dot(ro, ro) - Re * Re, dg = b * b - c;
    if (dg > 0.0 && -b - sqrt(dg) > 0.0) tMax = -b - sqrt(dg); // hits the ground
    float ds = tMax / 16.0, odR = 0.0, odM = 0.0, odO = 0.0; vec3 sR = vec3(0.0), sM = vec3(0.0);
    vec3 betaR = bR * kR * onR; float betaM = bM * kM * onM;
    for (int i = 0; i < 16; ++i) {
      vec3 p = ro + rd * (float(i) + 0.5) * ds; float h = length(p) - Re;
      float hr = exp(-h / Hr) * ds, hm = exp(-h / Hm) * ds; odR += hr; odM += hm; odO += ozone(h) * ds;
      float dl = toTop(p, L) / 8.0, lR = 0.0, lM = 0.0, lO = 0.0; bool lit = true;
      for (int j = 0; j < 8; ++j) { vec3 q = p + L * (float(j) + 0.5) * dl; float hl = length(q) - Re; if (hl < 0.0) { lit = false; break; } lR += exp(-hl / Hr) * dl; lM += exp(-hl / Hm) * dl; lO += ozone(hl) * dl; }
      if (lit) { vec3 tau = betaR * (odR + lR) + betaM * 1.1 * (odM + lM) + bO * (odO + lO); vec3 att = exp(-tau); sR += att * hr; sM += att * hm; }
    }
    float mu = dot(rd, L), pR = 3.0 / (16.0 * 3.14159) * (1.0 + mu * mu);
    float pM = 3.0 / (8.0 * 3.14159) * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
    vec3 col = sR * betaR * pR + sM * betaM * pM;
    // the sun disc itself, dimmed by the air in front of it
    vec3 T = exp(-(betaR * odR + betaM * 1.1 * odM + bO * odO));
    if (dg <= 0.0 || -b - sqrt(dg) < 0.0) col += T * smoothstep(0.9997, 0.99985, mu) * 3.0;
    return col;
  }
  void main(){
    vec2 q = (v_UV * 2.0 - 1.0) * vec2(res.x / res.y, 1.0);
    float yaw = 0.0, pitch = 0.22;
    vec3 fw = normalize(vec3(0.0, sin(pitch), -cos(pitch))), rt = vec3(1.0, 0.0, 0.0), up = cross(rt, fw);
    vec3 rd = normalize(fw * 1.25 + rt * q.x + up * q.y);
    float e = radians(sunE); vec3 L = normalize(vec3(0.0, sin(e), -cos(e)));
    vec3 c = sky(rd, L) * expo;
    if (rd.y < 0.0) { float f = clamp(-rd.y * 30.0, 0.0, 1.0); vec3 gr = vec3(0.3, 0.26, 0.2) * (0.25 * expo * sky(vec3(0, 1, 0), L) + 0.5 * expo * max(L.y, 0.0) * exp(-bR * kR * onR * 8000.0 / max(L.y, 0.03))); c = mix(c, gr, f); }
    c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);   // ACES fit tone map
    c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(c, 1.0);
  }`, set => {
    set('sunE', val('psE')); set('kR', val('psR') / 100); set('kM', val('psM') / 100);
    set('onR', val('psRo') ? 1 : 0); set('onM', val('psMo') ? 1 : 0); set('expo', val('psX'));
  }, { scale: .55 });

  // Sun colour strip: transmittance along the sun direction for elevations 0..70 degrees, computed on the CPU.
  const Re = 6360e3, Ra = 6420e3, bR = [5.8e-6, 13.5e-6, 33.1e-6], bM = 21e-6;
  function sunT(eDeg, kR, kM) {
    const e = eDeg * Math.PI / 180, d = [Math.cos(e), Math.sin(e)], p = [0, Re + 2];
    const b = p[0] * d[0] + p[1] * d[1], c = p[0] * p[0] + p[1] * p[1] - Ra * Ra, t = -b + Math.sqrt(b * b - c), n = 64, ds = t / n;
    let oR = 0, oM = 0;
    for (let i = 0; i < n; i++) { const x = p[0] + d[0] * (i + .5) * ds, y = p[1] + d[1] * (i + .5) * ds, h = Math.hypot(x, y) - Re; oR += Math.exp(-h / 8000) * ds; oM += Math.exp(-h / 1200) * ds; }
    return bR.map(br => Math.exp(-(br * kR * oR + bM * 1.1 * kM * oM)));
  }
  const strip = animCanvas($id('psStrip'), (g, W, H) => {
    const kR = val('psRo') ? val('psR') / 100 : 0, kM = val('psMo') ? val('psM') / 100 : 0;
    for (let x = 0; x < W; x++) {
      const T = sunT(70 * (x / W) ** 2, kR, kM), m = Math.max(...T, 1e-4);
      g.fillStyle = `rgb(${T.map(v => Math.round(255 * Math.pow(v / m, 1 / 2.2))).join(',')})`; g.fillRect(x, 0, 1, H - 22);
    }
    g.fillStyle = ink(); g.font = '12px Inter, sans-serif'; g.textBaseline = 'bottom';
    for (const a of [0, 2, 5, 10, 20, 40, 70]) { const x = Math.min(W - 22, Math.sqrt(a / 70) * W); g.fillText(a + '°', x + 2, H - 4); }
    const se = val('psE'); if (se >= 0) { const x = Math.sqrt(se / 70) * W; g.strokeStyle = ink(); g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H - 22); g.stroke(); }
  }, false);
  onChange(['psE', 'psR', 'psM', 'psRo', 'psMo'], strip.redraw);
}
