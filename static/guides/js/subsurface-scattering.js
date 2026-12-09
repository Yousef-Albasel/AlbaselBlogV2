{
  const radio = n => +document.querySelector(`input[name=${n}]:checked`).value;
  bindRange('sssA', v => v + '°'); bindRange('sssD', v => (v / 100).toFixed(2));
  glDemo($id('sss'), `
  uniform float mode, ang, dist;
  float sdCyl(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
  float wax(vec3 p){ float c = sdCyl(p - vec3(-0.85, 0.75, 0.0), 0.42, 0.75) - 0.04; c = min(c, length(p - vec3(-0.85, 1.6, 0.0)) - 0.16); float s = length(p - vec3(0.95, 0.72, 0.1)) - 0.72; return min(c, s); }
  float scene(vec3 p){ return min(wax(p), p.y); }
  void main(){
    vec2 q = (v_UV * 2.0 - 1.0) * vec2(res.x / res.y, 1.0);
    vec3 ro = vec3(0.0, 1.35, 4.4), ta = vec3(0.0, 0.8, 0.0);
    vec3 fw = normalize(ta - ro), rt = normalize(cross(fw, vec3(0, 1, 0))), up = cross(rt, fw);
    vec3 rd = normalize(fw * 1.7 + rt * q.x + up * q.y);
    float a = radians(ang); vec3 L = normalize(vec3(cos(a), 0.42, -sin(a)));
    vec3 lc = vec3(1.0, 0.92, 0.8) * 1.3;
    float t = 0.0; bool hit = false;
    for (int i = 0; i < 110; ++i) { float d = scene(ro + rd * t); if (d < 0.001) { hit = true; break; } t += d; if (t > 20.0) break; }
    vec3 col = vec3(0.025, 0.03, 0.045) + 0.06 * pow(max(dot(rd, L), 0.0), 30.0) * lc;
    if (hit) {
      vec3 p = ro + rd * t; vec2 e = vec2(0.001, 0.0);
      vec3 N = normalize(vec3(scene(p + e.xyy) - scene(p - e.xyy), scene(p + e.yxy) - scene(p - e.yxy), scene(p + e.yyx) - scene(p - e.yyx)));
      // shadow toward the light
      float sh = 1.0, st = 0.03; for (int i = 0; i < 40; ++i) { float h = scene(p + N * 0.01 + L * st); sh = min(sh, 10.0 * h / st); st += clamp(h, 0.02, 0.3); if (sh < 0.01 || st > 6.0) break; } sh = clamp(sh, 0.0, 1.0);
      bool isWax = wax(p) < 0.01;
      vec3 V = -rd;
      if (!isWax) { col = vec3(0.16, 0.15, 0.14) * (0.15 + max(dot(N, L), 0.0) * sh * 0.9); }
      else {
        vec3 alb = vec3(0.95, 0.82, 0.62); float NdL = dot(N, L); vec3 dif;
        if (mode < 0.5) dif = vec3(max(NdL, 0.0)) * sh;
        else { vec3 w = vec3(0.6, 0.35, 0.22); dif = max((NdL + w) / (1.0 + w), 0.0) * mix(0.35, 1.0, sh); }
        col = alb * (0.05 + dif * lc);
        if (mode > 1.5) {
          float th = 0.0; vec3 ip = p - N * 0.02;
          for (int i = 0; i < 48; ++i) { float d = wax(ip + L * th); if (d > 0.0) break; th += max(-d, 0.03); }
          vec3 sigma = vec3(1.0, 2.6, 5.0) / (dist * 1.6);
          vec3 tr = exp(-sigma * th);
          float look = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0) * 0.8 + 0.2;
          col += alb * lc * tr * look * 1.4;
        }
        col += vec3(0.25) * pow(max(dot(reflect(-L, N), V), 0.0), 40.0) * sh;
      }
      col = mix(col, vec3(0.025, 0.03, 0.045), smoothstep(8.0, 16.0, t));
    }
    col = col / (1.0 + col * 0.4);
    gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
  }`, set => { set('mode', radio('sssM')); set('ang', val('sssA')); set('dist', val('sssD') / 100); });
}
