---
title: "Volumetric clouds"
date: "2026-12-09"
category: "Computer Graphics"
description: "Modern game clouds are not textures. They are density fields made of 3D noise, raymarched per pixel: step through the cloud layer, add up how much light each bit of cloud sends toward the eye, and how much of that..."
order: 14
image: "/images/guides/volumetric-clouds.png"
---

# Volumetric clouds: raymarching a sky full of noise

Modern game clouds are not textures. They are density fields made of 3D noise, raymarched per pixel: step through the cloud layer, add up how much light each bit of cloud sends toward the eye, and how much of that survives the cloud in front of it.

**Length:** 17 to 20 minutes, 6 milestones · **Audience:** Knows what raymarching is · **Builds on:** Signed distance fields video, fbm noise, Beer-Lambert absorption

> Hook, 0:00 to 1:00. Clouds drift and light up at their edges when the sun is behind them. Turn off the light march and they become flat cutouts. Say: "No textures, no meshes. Every pixel walks through a cloud made of noise."

[Open the interactive version of this guide](/guides/volumetric-clouds.html), with every slider and demo live.

## Try the shader here

Move the mouse left and right to move the sun around the sky. The code is live: edit it and the canvas recompiles.

```glsl-canvas
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
#define res u_resolution
#define time u_time
#define v_UV (gl_FragCoord.xy / u_resolution)
// values the guide sets from its sliders
#define cov 0.52
#define dens 1.5
#define steps 40.0
#define sunA (u_mouse.x * 360.0 - 180.0)
#define powder 1.0
#define lmarch 1.0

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
}
```

## One pixel of a cloud renderer

A primary march along the view ray, and at each step a short march toward the sun. Production engines render this at quarter resolution and reproject over frames.

![T is the transmittance so far: how much of what lies behind is still visible.](/images/guides/volumetric-clouds-fig1.png)

*T is the transmittance so far: how much of what lies behind is still visible.*

## A density field made of noise

*Milestone 1, about 3:00*

Clouds are a density function over 3D space. Start with fractal noise (several octaves of smooth noise), then shape it:

- Restrict it to a layer, say 1.5 to 4 km up, with a height gradient: flat bottoms, rounded tops.
- Coverage: subtract a threshold and keep what is above. The coverage slider in the demo.
- Erode edges with a finer, faster noise (Schneider's Worley "detail" noise in Horizon Zero Dawn).
- Animate by sliding the noise with wind.

```glsl
float density(vec3 p) {
    float h = (p.y - cloudBottom) / (cloudTop - cloudBottom);     // 0..1 in the layer
    float shape = smoothstep(0.0, 0.15, h) * smoothstep(1.0, 0.6, h);
    float n = fbm(p * 0.0006 + wind * time);
    return max(n * shape - (1.0 - coverage), 0.0) * densityScale;
}
```

## Beer-Lambert along the view ray

*Milestone 2, about 2:30*

Walk the view ray through the layer. At each step, the cloud there blocks some of what is behind it: transmittance is multiplied by `exp(-σ × density × step)`. Stop early when transmittance is close to zero: nothing behind matters any more.

```glsl
float T = 1.0; vec3 light = vec3(0.0);
for (int i = 0; i < STEPS; ++i) {
    float d = density(p);
    if (d > 0.0) {
        vec3 S = LightAt(p) * d * sigmaS;          // light scattered toward the eye
        float Ts = exp(-sigmaT * d * dt);
        light += T * (S - S * Ts) / sigmaT;        // energy-conserving step (Hillaire 2015)
        T *= Ts;
        if (T < 0.01) break;
    }
    p += dir * dt;
}
```

## Light reaching each sample

*Milestone 3, about 2:30*

How much sunlight reaches a point inside the cloud? March a few steps toward the sun, add up density, apply Beer-Lambert again. Thick parts facing away from the sun come out dark; thin edges stay bright. Untick "Light march" in the demo: clouds turn into flat white shapes.

Add an ambient term from the sky, stronger near the top of the cloud, so shadowed parts are blue-grey and not black.

```glsl
vec3 LightAt(vec3 p) {
    float od = 0.0;
    for (int j = 0; j < 6; ++j) { p += sunDir * lightStep; od += density(p) * lightStep; }
    float beer = exp(-sigmaT * od);
    return sunColor * beer * phase + ambient;
}
```

## Forward scattering: silver linings

*Milestone 4, about 2:00*

Water droplets scatter light mostly forward. A Henyey-Greenstein phase with g around 0.6 to 0.8 makes clouds near the sun bright and gives the silver lining when the sun is behind them. Mixing a forward lobe with a weaker backward lobe keeps clouds lit from the front as well. Turn the sun angle toward 0 in the demo.

## The powder effect

*Milestone 5, about 1:30*

Beer-Lambert alone makes the edges facing the sun too bright and the creases too flat. Schneider (Horizon Zero Dawn, 2015) observed that the dark edges of cumulus come from light not yet having scattered in, and added a "powder" term: `1 - exp(-2 × od)`, multiplied in. It darkens thin edges facing you and reads as fluffier. Toggle it in the demo.

## Making it run in a game

*Milestone 6, about 2:30*

- Render at quarter resolution and update one pixel in each 4 by 4 block per frame, reprojecting the rest (Horizon Zero Dawn, Red Dead Redemption 2).
- Jitter the start of each ray with blue noise to turn banding into noise, then let temporal accumulation clean it up (see the blue noise video).
- Take big steps in empty space and small ones inside clouds.
- Fog and god rays use the same code: a froxel grid (a 3D texture over the view frustum) stores fog density and light, and one march per pixel reads it (Wronski 2014, Hillaire 2015).

## Recap

- Density is shaped noise in a layer.
- Transmittance falls by exp(-σ·ρ·dt) at each step.
- A short march toward the sun lights each sample.
- Henyey-Greenstein gives silver linings; powder darkens edges.
- Quarter resolution, reprojection and jittered starts make it fast.

## Shot list and further reading

- A timelapse of real cumulus.
- The demo with each feature turned off in turn.
- Horizon Zero Dawn or Red Dead Redemption 2 skies.
- Banding with fixed steps, then with jitter.
- Schneider, The Real-Time Volumetric Cloudscapes of Horizon Zero Dawn (SIGGRAPH 2015).
- Hillaire, Physically Based and Unified Volumetric Rendering in Frostbite (SIGGRAPH 2015).
- Wronski, Volumetric Fog (SIGGRAPH 2014).

## Full fragment shader of the hook demo

The complete shader the interactive demo runs. The JavaScript around it is in the [interactive version](/guides/volumetric-clouds.html#source).

```glsl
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
}
```
