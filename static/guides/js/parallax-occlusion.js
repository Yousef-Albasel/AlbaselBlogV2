{
  const radio = n => +document.querySelector(`input[name=${n}]:checked`).value;
  bindRange('pomA', v => v + '°'); bindRange('pomH', v => (v / 1000).toFixed(3)); bindRange('pomN', v => v);
  glDemo($id('pom'), `
  uniform float mode, elev, hs, layers, shadows;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 brick(vec2 uv, out float h){
    vec2 b = uv * vec2(4.0, 8.0); b.x += 0.5 * mod(floor(b.y), 2.0);
    vec2 id = floor(b), f = fract(b);
    float d = min(min(f.x, 1.0 - f.x) * 0.25, min(f.y, 1.0 - f.y) * 0.125);
    float r = hash(id);
    h = smoothstep(0.0, 0.012, d) * (0.82 + 0.18 * r) + 0.04 * sin(f.x * 9.0 + r * 6.0) * sin(f.y * 7.0);
    vec3 c = mix(vec3(0.55, 0.20, 0.13), vec3(0.72, 0.36, 0.22), r);
    return mix(vec3(0.42, 0.40, 0.37), c, smoothstep(0.0, 0.006, d));
  }
  float H(vec2 uv){ float h; brick(uv, h); return h; }
  void main(){
    vec2 q = (v_UV * 2.0 - 1.0) * vec2(res.x / res.y, 1.0);
    float a = radians(elev);
    vec3 ro = vec3(0.0, 2.2 * sin(a), 2.2 * cos(a));
    vec3 fw = normalize(-ro), rt = normalize(cross(fw, vec3(0, 1, 0))), up = cross(rt, fw);
    vec3 rd = normalize(fw * 1.6 + rt * q.x + up * q.y);
    vec3 col = vec3(0.05, 0.06, 0.09);
    if (rd.y < 0.0) {
      float t = -ro.y / rd.y; vec3 p = ro + rd * t; vec2 uv = p.xz * 0.35;
      vec3 V = normalize(ro - p); vec3 Vt = vec3(V.x, V.z, V.y);    // tangent space, z = normal
      float tl = time * 0.4; vec3 L = normalize(vec3(cos(tl), 0.55, sin(tl))); vec3 Lt = vec3(L.x, L.z, L.y);
      float depthHit = 0.0;
      if (mode > 1.5 && mode < 2.5) { uv -= Vt.xy / Vt.z * (H(uv) * hs) * 0.0 + Vt.xy * (H(uv) - 1.0) * hs; }
      if (mode > 2.5) {
        float n = layers; float layer = 1.0 / n; vec2 delta = Vt.xy / Vt.z * hs / n;
        float rayD = 0.0; float mapD = 1.0 - H(uv); vec2 prev = uv;
        for (int i = 0; i < 64; ++i) { if (float(i) >= n || rayD >= mapD) break; prev = uv; uv -= delta; rayD += layer; mapD = 1.0 - H(uv); }
        if (mode > 3.5) { float after = mapD - rayD; float before = (1.0 - H(prev)) - (rayD - layer); float w = after / (after - before + 1e-5); uv = mix(uv, prev, w); rayD = mix(rayD, rayD - layer, w); }
        depthHit = rayD;
      }
      float h; vec3 alb = brick(uv, h);
      vec3 N = vec3(0, 1, 0);
      if (mode > 0.5) { float e = 0.002; float hx = H(uv + vec2(e, 0)) - H(uv - vec2(e, 0)), hz = H(uv + vec2(0, e)) - H(uv - vec2(0, e)); N = normalize(vec3(-hx * hs * 60.0, 1.0, -hz * hs * 60.0)); }
      float sh = 1.0;
      if (shadows > 0.5 && mode > 2.5) {
        float rayD = depthHit; vec2 suv = uv; vec2 dl = Lt.xy / Lt.z * hs / 16.0;
        for (int j = 0; j < 16; ++j) { rayD -= 1.0 / 16.0; if (rayD <= 0.0) break; suv += dl; if (1.0 - H(suv) < rayD - 0.02) { sh = 0.35; break; } }
      }
      col = alb * (0.22 + 0.9 * max(dot(N, L), 0.0) * sh);
      col = mix(col, vec3(0.05, 0.06, 0.09), smoothstep(6.0, 14.0, t));
    }
    gl_FragColor = vec4(pow(col, vec3(0.9)), 1.0);
  }`, set => { set('mode', radio('pomM')); set('elev', val('pomA')); set('hs', val('pomH') / 1000); set('layers', val('pomN')); set('shadows', val('pomS')); });
}
