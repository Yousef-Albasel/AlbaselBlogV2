---
title: "Triplanar mapping"
date: "2026-12-09"
category: "Computer Graphics"
description: "Procedural terrain and sculpted rocks often have no usable texture coordinates. Triplanar mapping projects the texture from the three world axes and blends the three results by how much the surface faces each axis."
order: 9
image: "/images/guides/triplanar-mapping.png"
---

# Triplanar mapping: texturing a cliff that has no UVs

Procedural terrain and sculpted rocks often have no usable texture coordinates. Triplanar mapping projects the texture from the three world axes and blends the three results by how much the surface faces each axis.

**Length:** 11 to 14 minutes, 5 milestones · **Audience:** Has sampled a texture in a shader · **Builds on:** UV mapping, normals, texture sampling

> Hook, 0:00 to 1:00. A rock with the texture projected straight down: the top looks fine and the sides are smeared streaks. Switch to triplanar and every side is crisp. Say: "This rock has no UVs at all. Here is how it still gets a texture."

[Open the interactive version of this guide](/guides/triplanar-mapping.html), with every slider and demo live.

## Try the shader here

The rock spins on its own; the blend sharpness is fixed at 4. The code is live: edit it and the canvas recompiles.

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
#define k 4.0
#define showW 0.0
#define spin 1.0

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
}
```

## What the shader does per pixel

Three texture lookups using world position, one blend using the normal. Nothing else in the pipeline changes.

![Three texture fetches instead of one. That cost is the whole price.](/images/guides/triplanar-mapping-fig1.png)

*Three texture fetches instead of one. That cost is the whole price.*

## Why a single projection stretches

*Milestone 1, about 1:30*

Without UVs, the obvious move is to use world position as UV: texture coordinates from x and z, projected straight down. On flat ground it is perfect. On a steep side, a whole cliff face maps to a thin line of texture, so the texture smears into streaks.

Show the demo in "Top projection only" mode and orbit to the sides.

## Project from all three axes

*Milestone 2, about 2:00*

Sample the texture three times: once projected along x (using y and z), once along y (x and z), once along z (x and y). Each one is perfect for surfaces that face its axis and smeared for surfaces side-on to it.

```glsl
vec3 tx = texture(tex, p.zy * scale).rgb;   // projected along x
vec3 ty = texture(tex, p.xz * scale).rgb;   // projected along y
vec3 tz = texture(tex, p.xy * scale).rgb;   // projected along z
```

## Blend by the normal

*Milestone 3, about 2:30*

Weight each projection by how much the surface faces its axis: the absolute value of the matching normal component. Raise the weights to a power to make the transitions tighter, then normalise them so they add up to one.

Tick "Show weights as colour" in the demo: red, green and blue are the x, y and z projections. Push the sharpness slider and watch the blend zones shrink.

```glsl
vec3 w = pow(abs(n), vec3(k));      // k = 4 is a good start
w /= (w.x + w.y + w.z);
vec3 color = tx * w.x + ty * w.y + tz * w.z;
```

## Normal maps need care

*Milestone 4, about 3:00*

Each projection's normal map is in its own tangent space. Treating it as if it was in the surface's tangent space gives lighting that points the wrong way. The common fix, the "whiteout" or "reoriented" blend (Golus, 2017), swizzles each sample into world space for its axis and adds the surface normal:

```glsl
vec3 nx = unpack(texture(nrm, p.zy)); vec3 ny = unpack(texture(nrm, p.xz)); vec3 nz = unpack(texture(nrm, p.xy));
// whiteout blend: tangent normal + surface normal, per axis
nx = vec3(nx.xy + n.zy, abs(nx.z) * n.x);
ny = vec3(ny.xy + n.xz, abs(ny.z) * n.y);
nz = vec3(nz.xy + n.xy, abs(nz.z) * n.z);
vec3 N = normalize(nx.zyx * w.x + ny.xzy * w.y + nz.xyz * w.z);
```

## Costs and tricks

*Milestone 5, about 2:00*

- Three samples per texture. With albedo, normal and roughness that is nine. Skip a projection when its weight is near zero; with a high sharpness most pixels use one or two.
- Use a different texture on top (grass) and on the sides (rock), driven by the y weight. That is how most terrain shaders get grass on flats and rock on cliffs.
- On moving objects, use object-space position and normal, or the texture swims across them.
- A single-sample alternative: pick the dominant axis per pixel and dither between two at the boundaries (stochastic triplanar).

## Recap

- World-position UVs stretch on steep faces.
- Project the texture along x, y and z.
- Weight by |normal|^k, normalised.
- Swizzle normal maps per axis (whiteout blend).
- Cost is three samples; use the y weight to pick grass or rock.

## Shot list and further reading

- A generated terrain with planar mapping, then triplanar.
- Weights as RGB on a rock.
- A cliff with grass on top using the y weight.
- This page's demo for the sharpness section.
- Golus, Normal Mapping for a Triplanar Shader (2017).
- Geiss, Generating Complex Procedural Terrains Using the GPU (GPU Gems 3, ch. 1).

## Full fragment shader of the hook demo

The complete shader the interactive demo runs. The JavaScript around it is in the [interactive version](/guides/triplanar-mapping.html#source).

```glsl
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
}
```
