---
title: "Physically based sky"
date: "2026-12-09"
category: "Computer Graphics"
description: "Sunlight crossing the atmosphere bounces off air molecules and dust. Molecules scatter blue far more than red, and dust scatters forward around the sun. Integrate that along each view ray and the colours of the sky..."
order: 13
image: "/images/guides/physical-sky.png"
---

# Why the sky is blue and sunsets are red, in one shader

Sunlight crossing the atmosphere bounces off air molecules and dust. Molecules scatter blue far more than red, and dust scatters forward around the sun. Integrate that along each view ray and the colours of the sky at every hour come out on their own, with no keyframes.

**Length:** 16 to 20 minutes, 6 milestones · **Audience:** Comfortable with a raymarching loop and exponentials · **Builds on:** Raymarching, Beer-Lambert absorption, the day and night video

> Hook, 0:00 to 1:00. Drag the sun from noon down to the horizon: blue sky, then a golden band, then red and purple, with no colours typed in anywhere. Say: "Our game's sky uses hand-picked colours. This one uses physics, and it gets sunsets right for free."

[Open the interactive version of this guide](/guides/physical-sky.html), with every slider and demo live.

## Try the shader here

Move the mouse up and down over the canvas to raise and lower the sun. The code is live: edit it and the canvas recompiles.

```glsl-canvas
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
#define res u_resolution
#define time u_time
#define v_UV (gl_FragCoord.xy / u_resolution)
// values the guide sets from its sliders
#define sunE (-4.0 + 52.0 * u_mouse.y * u_mouse.y)
#define kR 1.0
#define kM 1.0
#define onR 1.0
#define onM 1.0
#define expo 20.0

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
}
```

## What the shader integrates

Two nested loops: along the view ray, and from each sample toward the sun. Production engines precompute most of it into small lookup textures.

![Transmittance (T) is the share of light that survives a path: exp of minus optical depth.](/images/guides/physical-sky-fig1.png)

*Transmittance (T) is the share of light that survives a path: exp of minus optical depth.*

## Two kinds of scattering

*Milestone 1, about 2:30*

- **Rayleigh**: air molecules, much smaller than the wavelength of light. Scattering grows with 1/λ⁴, so blue (450 nm) scatters about 5.5 times more than red (700 nm). That is the blue sky.
- **Mie**: dust, water droplets, pollution, about the size of the wavelength. Almost colourless, but strongly forward: a bright haze around the sun.

Toggle each in the demo. Rayleigh only: a deep blue sky with no glow around the sun. Mie only: white haze.

```glsl
// scattering coefficients at sea level, per metre (Bruneton, Hillaire)
const vec3  betaR = vec3(5.8e-6, 13.5e-6, 33.1e-6);   // red, green, blue
const float betaM = 21e-6;
const float Hr = 8000.0, Hm = 1200.0;                  // scale heights (m)
float densityR(float h) { return exp(-h / Hr); }
float densityM(float h) { return exp(-h / Hm); }
```

## Optical depth and transmittance

*Milestone 2, about 2:30*

Light travelling through air loses some of itself at every step. Add up density along a path to get the **optical depth**; the share that survives is `exp(-β × depth)` (Beer-Lambert). At noon the sun's light crosses about 8 km of equivalent air. At sunset it crosses nearly 40 times more, so almost all blue and green is scattered away before it reaches you. The strip under this section shows the sun's colour at each height.

## Phase functions: where the light goes

*Milestone 3, about 2:00*

A phase function says how much light scatters toward each angle. Rayleigh's is gentle and symmetric. Mie's is peaked forward; games use the Henyey-Greenstein or Cornette-Shanks form with g around 0.76.

```cpp
float phaseR(float mu) { return 3.0 / (16.0 * PI) * (1.0 + mu * mu); }
float phaseM(float mu, float g) {   // Cornette-Shanks
    float g2 = g * g;
    return 3.0 / (8.0 * PI) * ((1.0 - g2) * (1.0 + mu * mu)) /
           ((2.0 + g2) * pow(1.0 + g2 - 2.0 * g * mu, 1.5));
}
```

## The single-scattering integral

*Milestone 4, about 3:30*

For a view ray: step from the eye to the top of the atmosphere. At each sample, light from the sun arrives after crossing some air (transmittance to the sun), scatters toward the eye (phase × β × density), then crosses more air back to the eye (transmittance to the eye). Sum it up.

This is single scattering, as in Nishita (1993). It is the code running in the demo, 16 by 8 samples per pixel.

One more ingredient: **ozone**, a layer around 25 km up that absorbs orange light without scattering it. Leave it out and the twilight sky turns a dull grey-green; put it in and the zenith stays blue after sunset. The demo includes it.

```glsl
for (int i = 0; i < 16; ++i) {
    vec3 p = eye + dir * (t + 0.5 * dt);
    float h = length(p) - Re;
    float dR = exp(-h / Hr) * dt, dM = exp(-h / Hm) * dt;
    odR += dR; odM += dM;                              // eye to sample
    vec2 odL = OpticalDepthToSun(p, sunDir);           // 8 more steps
    vec3 tau = betaR * (odR + odL.x) + betaM * 1.1 * (odM + odL.y);
    vec3 T = exp(-tau);
    sumR += T * dR; sumM += T * dM;
    t += dt;
}
vec3 sky = sunI * (sumR * betaR * phaseR(mu) + sumM * betaM * phaseM(mu, 0.76));
```

## Making it fast: lookup tables

*Milestone 5, about 3:00*

The inner loop depends only on height and sun angle, so it can be stored in a 2D **transmittance LUT**. Bruneton and Neyret (2008) precompute multiple scattering too, in 3D and 4D tables. Hillaire (2020), used in Unreal, renders a small sky-view LUT each frame (about 200 by 100) from a transmittance LUT and a multiple-scattering LUT, then reads it for every pixel. That costs well under a millisecond.

- Multiple scattering matters most at twilight and for bright, hazy days.
- The same LUTs give aerial perspective on the ground and the colour of sunlight for the sun light itself.

## Using it in a stylised game

*Milestone 6, about 1:30*

A cozy game wants control. A practical mix: compute the physical sky, then grade it with a colour curve per time of day, or sample it once per frame to produce the zenith and horizon colours our keyframe sky already uses. You get believable twilight transitions while keeping the art direction.

## Recap

- Rayleigh: tiny molecules, scatters blue (1/λ⁴).
- Mie: dust and droplets, forward haze around the sun.
- Transmittance is exp(-β × optical depth); long paths at sunset remove blue.
- Sum along the view ray, with a shorter march to the sun per sample.
- Ozone absorbs orange and keeps the twilight zenith blue.
- Precompute LUTs (Bruneton, Hillaire) to make it cheap.

## Shot list and further reading

- A real sunset timelapse next to the demo.
- Rayleigh only and Mie only.
- The sun colour strip from noon to the horizon.
- Unreal's Sky Atmosphere component with its LUTs shown.
- Nishita et al., Display of the Earth Taking into Account Atmospheric Scattering (SIGGRAPH 1993).
- Bruneton, Neyret, Precomputed Atmospheric Scattering (EGSR 2008).
- Hillaire, A Scalable and Production Ready Sky and Atmosphere Rendering Technique (EGSR 2020).

## Full fragment shader of the hook demo

The complete shader the interactive demo runs. The JavaScript around it is in the [interactive version](/guides/physical-sky.html#source).

```glsl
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
}
```
