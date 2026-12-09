---
title: "Light probes and SSGI"
date: "2026-12-09"
category: "Computer Graphics"
description: "Real global illumination traces light as it bounces around a scene. Games fake it two cheap ways: sample a grid of probes that each know the light arriving at one point, or trace short rays through the depth buffer..."
order: 8
image: "/images/guides/gi-probes.png"
---

# Faking bounced light: light probes and screen-space GI

Real global illumination traces light as it bounces around a scene. Games fake it two cheap ways: sample a grid of probes that each know the light arriving at one point, or trace short rays through the depth buffer of the frame you already rendered.

**Length:** 16 to 20 minutes, 6 milestones · **Audience:** Knows direct lighting and has heard the term global illumination · **Builds on:** Spherical harmonics (previous video), depth buffers, bilinear interpolation

> Hook, 0:00 to 1:00. Sunlight pours in through a doorway and lights the first room. The second room has no door at all, yet it glows next to the wall: that is light leaking from probes on the wrong side. Tick the visibility test and the leak goes. Say: "Every game with baked lighting has fought this bug."

[Open the interactive version of this guide](/guides/gi-probes.html), with every slider and demo live.

## Two ways to get bounce light

Probes store light in world space ahead of time or over many frames. SSGI reuses the current frame. Many engines combine them: probes for the base, screen space for detail and contact.

![Probes see the whole world but are coarse. SSGI is detailed but only knows what is on screen.](/images/guides/gi-probes-fig1.png)

*Probes see the whole world but are coarse. SSGI is detailed but only knows what is on screen.*

## Why bounce light matters

*Milestone 1, about 1:30*

With direct light only, anything the sun does not reach is black, or a flat ambient grey. Real rooms are lit mostly by light that bounced off the floor and walls. That bounce also carries colour: a red wall tints the floor next to it.

Show a room with direct light only, then with GI. It is the single biggest jump in realism after shadows.

## Light probes: sample the light at points

*Milestone 2, about 3:00*

Place probes on a grid. Each one records the light arriving from every direction at its position: render or trace in many directions and compress the result, often as spherical harmonics (previous video) or a small octahedral map.

- Bake them offline for static scenes, or update a few per frame with ray tracing for dynamic ones, as DDGI does.
- A probe knows nothing about what is between it and the surface it lights. Remember that.

In the demo each dot is a probe; its colour is the light it gathered from 64 directions.

## Shading: blend the nearest probes

*Milestone 3, about 2:00*

A surface point finds the 8 probes around it in 3D (4 in this 2D demo) and blends them with trilinear weights, then evaluates each probe in the direction of its normal.

```glsl
vec3 g = (worldPos - gridOrigin) / probeSpacing;
ivec3 base = ivec3(floor(g)); vec3 f = fract(g);
vec3 sum = vec3(0); float wsum = 0.0;
for (int i = 0; i < 8; ++i) {
    ivec3 o = ivec3(i & 1, (i >> 1) & 1, i >> 2);
    vec3 tri = mix(1.0 - f, f, vec3(o));
    float w = tri.x * tri.y * tri.z;
    sum += w * ProbeIrradiance(base + o, N); wsum += w;
}
vec3 indirect = sum / wsum;
```

## The leak, and fixing it with visibility

*Milestone 4, about 2:30*

Put a thin wall between a bright probe and a dark room. The trilinear blend happily mixes the bright probe into the dark room because nothing tells it about the wall. That is light leaking, and its twin, shadow leaking, where dark probes inside a wall darken the outside.

The fix is a **visibility weight**: only trust a probe if it can see the point. DDGI (Majercik et al. 2019) stores, per probe and direction, the mean and mean-squared distance to the nearest surface, and uses a Chebyshev test, as in variance shadow maps, to fade out probes behind walls. The demo uses a simpler exact line test.

```glsl
// DDGI-style visibility weight for one probe
vec3 toProbe = probePos - worldPos; float d = length(toProbe);
vec2 m = DepthMoments(probe, -toProbe / d);          // mean, mean of squares
float variance = abs(m.y - m.x * m.x);
float cheb = variance / (variance + max(d - m.x, 0.0) * max(d - m.x, 0.0));
float vis = d <= m.x ? 1.0 : max(cheb * cheb * cheb, 0.0);
w *= vis;
```

## Screen-space GI: trace in the depth buffer

*Milestone 5, about 3:00*

The frame you just rendered already contains lit colours and depths. For each pixel, cast a few short rays over the hemisphere around its normal, step along each in screen space, and stop when the ray goes behind the depth buffer. The lit colour at that hit is light that bounces to you.

- Cheap and detailed: catches contact bounce under objects that probes miss.
- It only knows what is on screen. Turn the camera and bounce from an object just off screen disappears.
- It is noisy, so it needs temporal accumulation and a denoiser, and it is usually run at half resolution.

```glsl
// one SSGI ray (very simplified)
vec3 dir = CosineSample(N, noise);
vec3 p = viewPos;
for (int i = 0; i < 16; ++i) {
    p += dir * stepSize;
    vec2 uv = ProjectToUV(p);
    float sceneZ = LinearDepth(uv);
    if (p.z > sceneZ && p.z - sceneZ < thickness) { gi += texture(litColor, uv).rgb; break; }
}
```

## How engines combine them

*Milestone 6, about 1:30*

- Probes for the broad, stable light everywhere, including off screen.
- SSGI or ambient occlusion for small-scale contact.
- Unreal's Lumen goes further with a surface cache and software ray tracing against distance fields, then screen traces first, falling back to world traces.

Close on the trade: each method fixes the other's blind spot.

## Recap

- Bounce light carries most of the light indoors, and its colour.
- Probes record incoming light at grid points, often as SH.
- Shade by blending the nearest probes.
- Leaks happen through thin walls; fix with a visibility weight.
- SSGI traces the depth buffer: detailed, but only what is on screen.

## Shot list and further reading

- A room with direct light only, then with GI.
- A probe grid visualisation in Unity or Unreal.
- A leak through a thin wall, before and after a visibility fix.
- SSGI turned on and off on a close-up of a character near a coloured wall.
- Majercik et al., Dynamic Diffuse Global Illumination with Ray-Traced Irradiance Fields (JCGT 2019).
- Wright, Radiance Caching for Real-Time Global Illumination (Lumen, SIGGRAPH 2021).
- Hamilton, Precomputed light probes and leaking (various GDC talks).
