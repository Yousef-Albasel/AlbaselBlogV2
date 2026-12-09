---
title: "Subsurface scattering"
date: "2026-12-09"
category: "Computer Graphics"
description: "Skin, wax, marble and leaves let light in. It scatters around under the surface and leaves somewhere else, softening shading and making thin parts glow when lit from behind. Games approximate it with wrapped..."
order: 11
image: "/images/guides/subsurface-scattering.png"
---

# Subsurface scattering: why skin, wax and leaves glow

Skin, wax, marble and leaves let light in. It scatters around under the surface and leaves somewhere else, softening shading and making thin parts glow when lit from behind. Games approximate it with wrapped lighting, blurring the lighting on screen, and a thickness-based transmission term.

**Length:** 14 to 17 minutes, 5 milestones · **Audience:** Knows Lambert diffuse lighting · **Builds on:** Diffuse lighting, normals, a little about light absorption

> Hook, 0:00 to 1:00. Move the light behind the candle: in Lambert mode the candle goes black; with transmission the thin top glows orange. Say: "Light does not stop at the surface of wax. Or skin. Or the leaves in our game."

[Open the interactive version of this guide](/guides/subsurface-scattering.html), with every slider and demo live.

## Try the shader here

Move the mouse left and right to swing the light around the candle. The code is live: edit it and the canvas recompiles.

```glsl-canvas
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
#define res u_resolution
#define time u_time
#define v_UV (gl_FragCoord.xy / u_resolution)
// values the guide sets from its sliders
#define mode 2.0
#define ang (u_mouse.x * 360.0)
#define dist 0.45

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
}
```

## Three approximations and where they run

Each one fakes a different part of the same physics. Games often use all three on one character.

![Wrap and transmission are per pixel; screen-space diffusion is a post pass over the lit image.](/images/guides/subsurface-scattering-fig1.png)

*Wrap and transmission are per pixel; screen-space diffusion is a post pass over the lit image.*

## What actually happens

*Milestone 1, about 2:30*

Light hitting skin mostly does not bounce off the top. It goes in, bounces off cells and fibres many times, is partly absorbed, and comes out a few millimetres away. Red light travels furthest in skin, blue the least, which is why the edge of a shadow on skin is red and why backlit ears glow red.

The full model is a BSSRDF: light entering at one point and leaving at another. Too expensive in real time, so games fake its visible effects.

## Wrap lighting: soften the terminator

*Milestone 2, about 2:00*

Lambert lighting cuts to black exactly where the surface turns away from the light. Light scattering under the surface reaches a bit past that line. Wrap lighting shifts and rescales the dot product so the falloff wraps around. Tinting the wrapped part red gives the warm shadow edge of skin.

```glsl
float NdotL = dot(N, L);
float wrap = 0.5;                                  // 0 = Lambert
float diffuse = max((NdotL + wrap) / (1.0 + wrap), 0.0);
// coloured terminator: red wraps further than blue
vec3 wrapRGB = vec3(0.6, 0.3, 0.2);
vec3 d = max((NdotL + wrapRGB) / (1.0 + wrapRGB), 0.0);
```

## Screen-space diffusion for skin

*Milestone 3, about 3:00*

The standard in games for faces (Jimenez et al. 2009, 2015). Render diffuse lighting to a buffer, then blur it across the skin with a kernel shaped like skin's diffusion profile: wide in red, narrow in blue. The blur width is scaled by depth, so it stays a fixed size in millimetres on the face, and it stops at depth edges so the face does not bleed into the background.

- Separable: one horizontal and one vertical pass.
- Only applied where a stencil marks skin.
- Specular is added after the blur so it stays sharp.

```glsl
// one direction of a separable SSS blur
vec3 sum = texture(diffuse, uv).rgb * kernel[0].rgb;
float scale = sssWidth / linearDepth(uv);           // world-size blur
for (int i = 1; i < N; ++i) {
    vec2 o = dir * kernel[i].a * scale;
    vec3 c = texture(diffuse, uv + o).rgb;
    float dz = abs(linearDepth(uv + o) - linearDepth(uv));
    c = mix(c, texture(diffuse, uv).rgb, clamp(dz * follow, 0.0, 1.0)); // stop at edges
    sum += c * kernel[i].rgb;
}
```

## Transmission: light through thin parts

*Milestone 4, about 3:00*

When the light is behind, thin parts glow: ears, fingers, leaves, a candle's tip. Estimate how much material the light passes through to reach the point. Options:

- A baked thickness map (Frostbite's approach, Barré-Brisebois 2011).
- The shadow map: the difference between the depth the light sees and the point's own depth is the thickness.
- In this raymarched demo, march through the shape toward the light.

Then attenuate exponentially with thickness, coloured so red survives longest, and brighten it when the viewer looks toward the light.

```glsl
float thickness = ShadowDepthBehind(worldPos) ;      // or a baked map
vec3 sigma = vec3(1.0, 2.6, 5.0) / scatterDistance;  // red travels furthest
vec3 trans = exp(-sigma * thickness);
float look = pow(clamp(dot(V, -L), 0.0, 1.0), 4.0) * 0.8 + 0.2;
color += albedo * lightColor * trans * look;
```

## Leaves, wax and foliage in games

*Milestone 5, about 1:30*

Foliage usually skips the blur and uses only a transmission term with a constant thickness, often stored per vertex or in a texture channel. That is what the crop and grass shaders in Hearth and Harvest do with their small "subsurface" term. Wax and jade need more wrap and a smaller absorption.

## Recap

- Light enters, scatters and exits elsewhere; red travels furthest in skin.
- Wrap lighting softens and tints the shadow edge.
- Screen-space diffusion blurs lighting with a skin profile.
- Transmission uses thickness toward the light.
- Foliage often needs only transmission.

## Shot list and further reading

- A backlit hand or ear (real footage).
- A character face with SSS off and on.
- A candle in the demo with the light moving behind it.
- Leaves in a game lit from behind.
- Jimenez et al., Separable Subsurface Scattering (Computer Graphics Forum, 2015).
- Barré-Brisebois, Bouchard, Approximating Translucency for a Fast, Cheap and Convincing Subsurface Scattering Look (GDC 2011).
- d'Eon, Luebke, Advanced Techniques for Realistic Real-Time Skin Rendering (GPU Gems 3, ch. 14).

## Full fragment shader of the hook demo

The complete shader the interactive demo runs. The JavaScript around it is in the [interactive version](/guides/subsurface-scattering.html#source).

```glsl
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
}
```
