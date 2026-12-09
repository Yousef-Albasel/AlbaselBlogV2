{
  const radio = n => +document.querySelector(`input[name=${n}]:checked`).value;
  bindRange('toB'); bindRange('toW', v => (v / 10).toFixed(1)); bindRange('toL', v => v + '°');
  glDemo($id('toon'), `
  uniform float mode, bands, owidth, lang, rimOn, specOn;
  float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
  float sdTorus(vec3 p, vec2 t){ vec2 q = vec2(length(p.xz) - t.x, p.y); return length(q) - t.y; }
  float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
  // returns distance; id in m: 1 character, 2 ball, 3 ring, 4 ground
  float map(vec3 p, out float m){
    float bob = 0.05 * sin(time * 2.0);
    float body = sdCap(p, vec3(-0.9, 0.55 + bob, 0.0), vec3(-0.9, 1.05 + bob, 0.0), 0.42);
    float head = length(p - vec3(-0.9, 1.72 + bob, 0.05)) - 0.36;
    float ear1 = sdCap(p, vec3(-1.08, 1.95 + bob, 0.0), vec3(-1.22, 2.3 + bob, 0.0), 0.08);
    float ear2 = sdCap(p, vec3(-0.72, 1.95 + bob, 0.0), vec3(-0.58, 2.3 + bob, 0.0), 0.08);
    float ch = min(smin(body, head, 0.12), min(ear1, ear2));
    float ball = length(p - vec3(0.65, 0.48, 0.35)) - 0.48;
    vec3 q = p - vec3(1.75, 0.58, -0.7); float c = cos(time * 0.6), s = sin(time * 0.6); q.xy = mat2(c, -s, s, c) * q.xy;
    float ring = sdTorus(q.yzx, vec2(0.42, 0.13));
    float gr = p.y;
    float d = ch; m = 1.0;
    if (ball < d) { d = ball; m = 2.0; }
    if (ring < d) { d = ring; m = 3.0; }
    if (gr < d) { d = gr; m = 4.0; }
    return d;
  }
  float mapD(vec3 p){ float m; return map(p, m); }
  vec3 calcN(vec3 p){ vec2 e = vec2(0.0015, 0.0); return normalize(vec3(mapD(p + e.xyy) - mapD(p - e.xyy), mapD(p + e.yxy) - mapD(p - e.yxy), mapD(p + e.yyx) - mapD(p - e.yyx))); }
  void main(){
    vec2 q = (v_UV * 2.0 - 1.0) * vec2(res.x / res.y, 1.0);
    vec3 ro = vec3(0.6 * sin(time * 0.15), 1.6, 4.6), ta = vec3(-0.1, 0.9, 0.0);
    vec3 fw = normalize(ta - ro), rt = normalize(cross(fw, vec3(0, 1, 0))), up = cross(rt, fw);
    vec3 rd = normalize(fw * 1.8 + rt * q.x + up * q.y);
    float a = radians(lang); vec3 L = normalize(vec3(cos(a), 0.75, sin(a)));
    float t = 0.0, m = 0.0, minObj = 1e9; bool hit = false;
    for (int i = 0; i < 120; ++i) {
      vec3 p = ro + rd * t; float mm; float d = map(p, mm);
      if (mm < 3.5) minObj = min(minObj, d / max(t, 0.5));   // closest approach to an object, in screen-ish units
      if (d < 0.001) { hit = true; m = mm; break; }
      t += d; if (t > 30.0) break;
    }
    vec3 sky = mix(vec3(0.98, 0.9, 0.78), vec3(0.62, 0.78, 0.92), clamp(q.y * 0.8 + 0.4, 0.0, 1.0));
    vec3 col = sky;
    if (hit) {
      vec3 p = ro + rd * t, N = calcN(p), V = -rd, H = normalize(L + V);
      float sh = 1.0, st = 0.03;
      for (int i = 0; i < 48; ++i) { float h = mapD(p + N * 0.01 + L * st); sh = min(sh, 12.0 * h / st); st += clamp(h, 0.02, 0.25); if (sh < 0.01 || st > 8.0) break; }
      sh = clamp(sh, 0.0, 1.0);
      float ndl = max(dot(N, L), 0.0) * sh;
      vec3 base = m < 1.5 ? vec3(0.98, 0.72, 0.42) : m < 2.5 ? vec3(0.36, 0.62, 0.95) : m < 3.5 ? vec3(0.95, 0.38, 0.42) : vec3(0.62, 0.82, 0.5);
      vec3 shade = m < 1.5 ? vec3(0.62, 0.36, 0.42) : m < 2.5 ? vec3(0.24, 0.28, 0.58) : m < 3.5 ? vec3(0.55, 0.2, 0.38) : vec3(0.33, 0.48, 0.45);   // hand-picked shadow tones
      if (mode < 0.5) {
        col = base * (0.22 + 0.85 * ndl) + 0.35 * pow(max(dot(N, H), 0.0), 40.0) * sh;
      } else {
        float w = fwidth(ndl) * 1.5;
        float lv = 0.0;   // anti-aliased staircase
        for (int k = 1; k < 5; ++k) { if (float(k) >= bands) break; float th = float(k) / bands; lv += smoothstep(th - w, th + w, ndl); }
        lv /= (bands - 1.0);
        col = mix(shade, base, lv);
        if (specOn > 0.5 && m < 3.5) { float sp = pow(max(dot(N, H), 0.0), 60.0) * sh; float ws = fwidth(sp); col = mix(col, vec3(1.0, 0.98, 0.94), smoothstep(0.5 - ws, 0.5 + ws, sp)); }
        if (rimOn > 0.5 && m < 3.5) { float r = 1.0 - max(dot(N, V), 0.0); float wr = fwidth(r); col = mix(col, base * 1.25 + 0.15, smoothstep(0.68 - wr, 0.68 + wr, r) * smoothstep(0.0, 0.15, ndl + 0.1)); }
      }
      col = mix(col, sky, smoothstep(10.0, 24.0, t));
    }
    // silhouette outline: rays that pass close to an object without hitting it, or hit the ground just behind one
    float ow = owidth * 0.0045;
    if (ow > 0.0 && (!hit || m > 3.5) && minObj < ow) col = mix(col, vec3(0.13, 0.1, 0.14), 1.0 - smoothstep(ow * 0.6, ow, minObj));
    gl_FragColor = vec4(pow(col, vec3(0.95)), 1.0);
  }`, set => {
    set('mode', radio('toM')); set('bands', val('toB')); set('owidth', val('toW') / 10); set('lang', val('toL'));
    set('rimOn', val('toR') ? 1 : 0); set('specOn', val('toS') ? 1 : 0);
  }, { scale: .8 });
}
