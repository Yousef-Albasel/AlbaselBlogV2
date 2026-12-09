---
title: "Parallax occlusion mapping"
date: "2026-12-09"
category: "Computer Graphics"
description: "Normal maps change lighting but the surface still looks flat from a low angle. Parallax occlusion mapping marches the view ray through a height map inside the pixel shader, so bricks hide the mortar behind them and..."
order: 10
image: "/images/guides/parallax-occlusion.png"
---

# Parallax occlusion mapping: deep bricks on a flat wall

Normal maps change lighting but the surface still looks flat from a low angle. Parallax occlusion mapping marches the view ray through a height map inside the pixel shader, so bricks hide the mortar behind them and the wall gains real depth.

**Length:** 13 to 16 minutes, 6 milestones · **Audience:** Knows normal mapping and tangent space · **Builds on:** Normal maps, tangent space, height maps

> Hook, 0:00 to 1:00. A wall at a shallow angle. Normal mapping: flat paint. Occlusion mapping: bricks stand out, mortar sinks, bricks hide each other. Say: "This wall is two triangles."

[Open the interactive version of this guide](/guides/parallax-occlusion.html), with every slider and demo live.

## Try the shader here

Move the mouse up and down to change the viewing angle. The code is live: edit it and the canvas recompiles.

```glsl-canvas
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
#define res u_resolution
#define time u_time
#define v_UV (gl_FragCoord.xy / u_resolution)
// values the guide sets from its sliders
#define mode 4.0
#define elev (12.0 + 70.0 * u_mouse.y)
#define hs 0.045
#define layers 24.0
#define shadows 1.0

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
}
```

## Where it runs

Entirely in the pixel shader. The only inputs beyond a normal-mapped material are a height map and the view direction in tangent space.

![Every other texture of the material is read at the shifted UV, so they all line up with the fake depth.](/images/guides/parallax-occlusion-fig1.png)

*Every other texture of the material is read at the shifted UV, so they all line up with the fake depth.*

## What normal maps can not do

*Milestone 1, about 1:30*

A normal map changes how light hits each pixel, but each pixel still shows the texture at its own place on the flat surface. From a low angle the eye expects bricks to cover the mortar behind them and the near edge of each brick to be visible. Show the demo in "Normal map" mode at 15 degrees.

## Parallax offset: shift the UV once

*Milestone 2, about 2:00*

The simplest fix (Kaneko 2001, Welsh 2004): read the height at the pixel and shift the UV along the view direction by that height. Cheap, one extra sample, and it works at steep angles. At shallow angles it falls apart because one height read can not know what is in front.

```glsl
vec3 V = normalize(viewDirTangent);         // z out of the surface
float h = texture(heightMap, uv).r;
vec2 uvP = uv - V.xy / V.z * (h * heightScale);  // Welsh adds an offset limit
```

## Steep parallax: march in layers

*Milestone 3, about 3:00*

Treat the height map as a volume and step the view ray into it in N equal depth layers. At each step compare the ray's depth with the depth stored in the map. The first step where the ray is below the surface is the hit.

Drop the layer count in the demo to 4 in "Steep parallax" mode: you see the stair steps of the layers.

```glsl
float layer = 1.0 / N, rayDepth = 0.0;
vec2 delta = V.xy / V.z * heightScale / N;
float mapDepth = 1.0 - texture(heightMap, uv).r;
while (rayDepth < mapDepth) {
    uv -= delta; rayDepth += layer;
    mapDepth = 1.0 - texture(heightMap, uv).r;
}
```

## Occlusion mapping: interpolate the hit

*Milestone 4, about 2:00*

Parallax occlusion mapping (Tatarchuk 2006) removes the steps with one more line: the true crossing is between the last two layers, so interpolate between them using how far each one was from the surface. Use more layers at grazing angles and fewer head-on, where the shift is small.

```glsl
vec2 prevUV = uv + delta;
float after  = mapDepth - rayDepth;
float before = (1.0 - texture(heightMap, prevUV).r) - (rayDepth - layer);
float t = after / (after - before);
uv = mix(uv, prevUV, t);
// adaptive count
float n = mix(maxLayers, minLayers, abs(V.z));
```

## Self shadows from the same height map

*Milestone 5, about 2:00*

From the found point, march again toward the light. If the ray goes under the height map anywhere before leaving the top, the point is in shadow. A soft version keeps the largest "how far under" along the way. Toggle self shadows in the demo and move the angle.

## Limits

*Milestone 6, about 1:30*

- Silhouettes stay flat: the edge of the polygon is still a straight line. That is the giveaway; use real geometry or tessellation for edges.
- Cost grows with layers; at 32 layers it is 32 texture reads per pixel.
- Depth only goes into the surface; nothing can stick out above it.
- The depth buffer still sees a flat wall, so things placed against it do not intersect the bricks.

## Recap

- Normal maps light a flat surface; they do not move what you see.
- Offset mapping shifts the UV by one height read.
- Steep parallax marches N layers until the ray is under the height.
- Occlusion mapping interpolates the last two layers.
- March toward the light for self shadows; silhouettes stay flat.

## Shot list and further reading

- A brick wall at a low angle with each technique.
- The layers made visible with 4 layers.
- The flat silhouette at the edge of a wall.
- This page's demo for each mode.
- Tatarchuk, Practical Parallax Occlusion Mapping (ShaderX5, 2006).
- Welsh, Parallax Mapping with Offset Limiting (2004).
- McGuire, McGuire, Steep Parallax Mapping (I3D 2005 poster).

## Full fragment shader of the hook demo

The complete shader the interactive demo runs. The JavaScript around it is in the [interactive version](/guides/parallax-occlusion.html#source).

```glsl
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
}
```
