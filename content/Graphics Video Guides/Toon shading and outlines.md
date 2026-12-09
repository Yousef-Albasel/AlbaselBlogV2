---
title: "Toon shading and outlines"
date: "2026-12-09"
category: "Computer Graphics"
description: "Cel shading takes ordinary lighting and quantises it into a few flat bands, then adds an ink line around the shapes. The idea is simple. Doing it well, with clean bands, controlled shadows and steady outlines, is..."
order: 23
image: "/images/guides/toon-shading.png"
---

# Toon shading: cartoon lighting from a few lines of shader

Cel shading takes ordinary lighting and quantises it into a few flat bands, then adds an ink line around the shapes. The idea is simple. Doing it well, with clean bands, controlled shadows and steady outlines, is where games like Zelda: Breath of the Wild and Guilty Gear put their effort.

**Length:** 13 to 16 minutes, 6 milestones · **Audience:** Has written a Lambert shader · **Builds on:** Lambert diffuse, normals, the SDF video for the demo

> Hook, 0:00 to 1:00. The same scene twice: smooth lighting, then toon. Drag the light around and the bands sweep over the shapes. Say: "Cartoon lighting is ordinary lighting with a staircase applied. The hard part is everything after that."

[Open the interactive version of this guide](/guides/toon-shading.html), with every slider and demo live.

## Try the shader here

Move the mouse left and right to move the light. Edit "bands" to try 2 to 5 bands. The code is live: edit it and the canvas recompiles.

```glsl-canvas
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
#define res u_resolution
#define time u_time
#define v_UV (gl_FragCoord.xy / u_resolution)
// values the guide sets from its sliders
#define mode 1.0
#define bands 3.0
#define owidth 1.4
#define lang (u_mouse.x * 360.0 - 180.0)
#define rimOn 1.0
#define specOn 1.0
// the blog canvas runs plain WebGL 1 without derivatives, so edges use a fixed width
float aaWidth(float x) { return 0.012; }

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
      float w = aaWidth(ndl) * 1.5;
      float lv = 0.0;   // anti-aliased staircase
      for (int k = 1; k < 5; ++k) { if (float(k) >= bands) break; float th = float(k) / bands; lv += smoothstep(th - w, th + w, ndl); }
      lv /= (bands - 1.0);
      col = mix(shade, base, lv);
      if (specOn > 0.5 && m < 3.5) { float sp = pow(max(dot(N, H), 0.0), 60.0) * sh; float ws = aaWidth(sp); col = mix(col, vec3(1.0, 0.98, 0.94), smoothstep(0.5 - ws, 0.5 + ws, sp)); }
      if (rimOn > 0.5 && m < 3.5) { float r = 1.0 - max(dot(N, V), 0.0); float wr = aaWidth(r); col = mix(col, base * 1.25 + 0.15, smoothstep(0.68 - wr, 0.68 + wr, r) * smoothstep(0.0, 0.15, ndl + 0.1)); }
    }
    col = mix(col, sky, smoothstep(10.0, 24.0, t));
  }
  // silhouette outline: rays that pass close to an object without hitting it, or hit the ground just behind one
  float ow = owidth * 0.0045;
  if (ow > 0.0 && (!hit || m > 3.5) && minObj < ow) col = mix(col, vec3(0.13, 0.1, 0.14), 1.0 - smoothstep(ow * 0.6, ow, minObj));
  gl_FragColor = vec4(pow(col, vec3(0.95)), 1.0);
}
```

## A toon shader, step by step

The lighting maths is the same as usual. Toon shading changes how the results become colour, and adds a separate outline pass.

![Most of the art is in the colour choices: shadow tones are picked by hand, not computed as darker versions of the lit colour.](/images/guides/toon-shading-fig1.png)

*Most of the art is in the colour choices: shadow tones are picked by hand, not computed as darker versions of the lit colour.*

## From smooth light to bands

*Milestone 1, about 2:00*

Lambert gives a smooth value from 0 to 1. Round it to a few levels and every surface gets flat areas of light with sharp boundaries. Smoothstep over a narrow width instead of a hard step keeps the edge anti-aliased.

```cpp
float ndl = max(dot(N, L), 0.0) * shadow;
float bands = 3.0;
float q = floor(ndl * bands) / (bands - 1.0);            // hard
// anti-aliased version of one threshold
float w = fwidth(ndl);
float lit = smoothstep(0.5 - w, 0.5 + w, ndl);
```

## Ramp textures and art-directed shadow colour

*Milestone 2, about 2:00*

Instead of a formula, look the light value up in a small 1D texture painted by an artist. Bands can have different widths, and the shadow side can shift hue (cool purple shadows on a warm lit side) rather than just get darker. Many games pick per-material shadow colours by hand.

```glsl
vec3 ramp = texture(uRamp, vec2(ndl, 0.5)).rgb;   // 64 x 1 texture
vec3 col  = mix(uShadowTint, uBaseColor, ramp);
```

## Hard highlights and rim light

*Milestone 3, about 2:00*

- Threshold the specular term into one crisp shape. Stylised highlights are often stretched or textured.
- A rim light brightens edges facing away from the viewer, using a Fresnel-like term. It separates characters from the background. Tick "Rim" in the demo.

```cpp
float spec = step(0.92, pow(max(dot(N, H), 0.0), 32.0));
float rim  = smoothstep(0.62, 0.66, 1.0 - max(dot(N, V), 0.0)) * smoothstep(0.0, 0.2, ndl);
```

## Outlines with an inverted hull

*Milestone 4, about 3:00*

The classic method: draw the mesh a second time, pushed out along its normals, with front faces culled, in the outline colour. Only the back of the slightly bigger copy shows, as a line around the silhouette. Cheap and controllable per object; width can vary with vertex colours for a brush look.

Problems: hard edges with split normals open gaps (use smoothed normals stored separately), and width needs scaling with distance.

```glsl
// outline pass, cull FRONT faces
vec3 p = pos + smoothNormal * uOutlineWidth * distanceScale;
gl_Position = uProj * uView * uModel * vec4(p, 1.0);
// fragment: fragColor = uInkColor;
```

## Outlines from the depth and normal buffers

*Milestone 5, about 2:30*

A post-process alternative: compare each pixel's depth and normal with its neighbours (Sobel or Roberts cross). Big jumps are edges. One pass covers the whole scene and catches inner creases, but line width is harder to control and thin objects can flicker.

The demo uses a third option that only works for raymarching: a ray that passes close to a surface without hitting it is on the silhouette.

```glsl
float d0 = depth(uv), d1 = depth(uv + texel), d2 = depth(uv + vec2(texel.x, -texel.y));
vec3  n0 = normal(uv), n1 = normal(uv + texel);
float edge = step(0.02 * d0, abs(d0 - d1) + abs(d0 - d2)) + step(0.4, 1.0 - dot(n0, n1));
```

## Where it gets hard

*Milestone 6, about 1:30*

- Faces: ordinary normals make blotchy shadow shapes. Artists edit normals by hand or transfer them from a sphere (Guilty Gear Xrd, GDC 2015).
- Shadow maps produce noisy band edges: blur or threshold them on their own.
- Consistent line width across distances and resolutions.

## Recap

- Quantise N · L into bands, anti-aliased with fwidth.
- Use ramp textures and hand-picked shadow colours.
- Threshold highlights; add a rim light.
- Outlines: inverted hull, or depth and normal edges.
- Good toon art comes from edited normals and colour choices.

## Shot list and further reading

- Breath of the Wild, Guilty Gear Xrd, and a cel-shaded indie game.
- This page's demo switching smooth and toon.
- The inverted hull shown in wireframe.
- Motomura, Guilty Gear Xrd's Art Style: The X Factor Between 2D and 3D (GDC 2015).
- Gooch et al., A Non-Photorealistic Lighting Model (SIGGRAPH 1998).
- Decaudin, Cartoon-Looking Rendering of 3D Scenes (1996).

## Full fragment shader of the hook demo

The complete shader the interactive demo runs. The JavaScript around it is in the [interactive version](/guides/toon-shading.html#source).

```glsl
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
}
```
