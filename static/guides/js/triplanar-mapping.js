{
  const radio = n => +document.querySelector(`input[name=${n}]:checked`).value;
  bindRange('triK', v => v);
  glDemo($id('tri'), `
  uniform float mode, k, showW, spin;
  mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  float rock(vec3 p){
    float d = length(p * vec3(1.0, 0.8, 1.0)) - 1.15;
    d += 0.12 * sin(p.x * 3.1 + 1.0) * sin(p.y * 2.7) * sin(p.z * 3.3 + 2.0) + 0.05 * sin(p.x * 7.0) * sin(p.z * 6.0 + p.y * 5.0);
    return d * 0.8;
  }
  vec3 tex(vec2 uv){
    vec2 g = fract(uv * 2.0); float line = step(0.9, max(g.x, g.y));
    float ch = mod(floor(uv.x * 2.0) + floor(uv.y * 2.0), 2.0);
    vec3 c = mix(vec3(0.86, 0.64, 0.36), vec3(0.50, 0.33, 0.21), ch);
    return mix(c, vec3(0.12, 0.10, 0.09), line);
  }
  void main(){
    vec2 q = (v_UV * 2.0 - 1.0) * vec2(res.x / res.y, 1.0);
    vec3 ro = vec3(0.0, 0.9, 4.2), rd = normalize(vec3(q, -2.0)); rd.yz = mat2(0.98, -0.2, 0.2, 0.98) * rd.yz;
    float a = spin > 0.5 ? time * 0.35 : 0.6; mat3 R = rotY(a);
    float t = 0.0; bool hit = false;
    for (int i = 0; i < 96; ++i) { float d = rock(R * (ro + rd * t)); if (d < 0.001) { hit = true; break; } t += d; if (t > 10.0) break; }
    vec3 col = mix(vec3(0.07, 0.08, 0.11), vec3(0.16, 0.18, 0.24), v_UV.y);
    if (hit) {
      vec3 p = R * (ro + rd * t); vec2 e = vec2(0.001, 0.0);
      vec3 n = normalize(vec3(rock(p + e.xyy) - rock(p - e.xyy), rock(p + e.yxy) - rock(p - e.yxy), rock(p + e.yyx) - rock(p - e.yyx)));
      vec3 w = pow(abs(n), vec3(k)); w /= (w.x + w.y + w.z);
      vec3 alb = mode < 0.5 ? tex(p.xz) : tex(p.zy) * w.x + tex(p.xz) * w.y + tex(p.xy) * w.z;
      if (showW > 0.5) alb = mode < 0.5 ? vec3(0.0, 1.0, 0.0) : w;
      vec3 nw = n * R; // back to world for lighting
      vec3 L = normalize(vec3(0.6, 0.8, 0.5));
      col = alb * (0.25 + 0.85 * max(dot(nw, L), 0.0));
    }
    gl_FragColor = vec4(pow(col, vec3(0.9)), 1.0);
  }`, set => { set('mode', radio('triM')); set('k', val('triK')); set('showW', val('triW')); set('spin', val('triR')); });
}
