---
title: "Temporal anti-aliasing"
date: "2026-12-09"
category: "Computer Graphics"
description: "Every modern engine smooths its edges by borrowing from the past. Each frame samples a slightly different spot inside each pixel, and the result is blended with the previous frames, moved to where they belong now. It..."
order: 17
image: "/images/guides/temporal-aa.png"
---

# Temporal anti-aliasing: sixteen samples per pixel, one per frame

Every modern engine smooths its edges by borrowing from the past. Each frame samples a slightly different spot inside each pixel, and the result is blended with the previous frames, moved to where they belong now. It costs almost nothing, and it is also where smearing and ghosting come from.

**Length:** 15 to 18 minutes, 6 milestones · **Audience:** Knows what aliasing and a render target are · **Builds on:** Basic rasterisation, motion vectors helpful

> Hook, 0:00 to 1:00. Big blocky pixels, a fence and a rolling ball. No AA: the fence crawls. Switch to TAA: smooth, like supersampling. Untick the ball's motion vectors: a smeared trail appears. Say: "Your game is quietly rendering the last sixteen frames into this one. Here is how, and why it sometimes smears."

[Open the interactive version of this guide](/guides/temporal-aa.html), with every slider and demo live.

## Where TAA sits in a frame

Rendering is jittered by a sub-pixel offset each frame. After lighting, one full-screen pass merges the new image with the history, which is then kept for the next frame.

![Upscalers like DLSS, FSR 2 and XeSS are the same loop with a smarter resolve and a lower input resolution.](/images/guides/temporal-aa-fig1.png)

*Upscalers like DLSS, FSR 2 and XeSS are the same loop with a smarter resolve and a lower input resolution.*

## Why edges crawl

*Milestone 1, about 2:00*

A pixel is a small square, but the rasteriser asks one question per pixel: is its centre inside the triangle? Thin lines and edges that cross pixels at shallow angles flip between in and out as they move. That is the crawl and shimmer in "No AA".

The cure is to average many sample points per pixel (supersampling). Sixteen samples cost sixteen times the shading. MSAA only multiplies coverage tests, but it does nothing for shader aliasing and fits poorly with deferred rendering.

## One different sample per frame

*Milestone 2, about 2:30*

Instead of sixteen samples now, take one sample per frame at a different position inside the pixel: shift the whole projection by a sub-pixel offset. A low-discrepancy sequence like Halton (2, 3) covers the pixel evenly in a few frames.

On its own this just makes the image wobble ("Jitter only"). The magic is in averaging frames.

## Blending with history

*Milestone 3, about 2:30*

Keep last frame's output. Each pixel becomes `mix(history, current, α)` with α around 0.1: an exponential moving average, so the last 10 to 20 jittered samples all contribute. With a still camera this converges to the supersampled image.

```glsl
// per pixel, every frame
vec3 cur  = texture(currentFrame, uv).rgb;
vec3 hist = texture(history, uv).rgb;
vec3 outC = mix(hist, cur, 0.1);
// outC goes to the screen and becomes next frame's history
```

## Moving things: reprojection

*Milestone 4, about 3:00*

When the camera moves, last frame's pixel for this surface point is somewhere else. Store a **motion vector** per pixel (screen position now minus screen position last frame, computed in the vertex shader from both frames' matrices) and fetch history there.

Static geometry can get its motion from the camera alone. Animated and moving objects must write their own; when they do not, history comes from the wrong place and you get a trail. Untick "Ball motion vectors" and pick "History, no clamp".

```glsl
// vertex shader writes both positions
vCurr = uViewProj     * uModel     * pos;
vPrev = uPrevViewProj * uPrevModel * pos;
// fragment shader
vec2 motion = vCurr.xy / vCurr.w - vPrev.xy / vPrev.w;   // NDC
outMotion = motion * 0.5;                                 // to UV units
```

## Rejecting bad history

*Milestone 5, about 3:00*

Reprojection is never perfect: surfaces appear from behind others (disocclusion), lighting changes, objects lack motion vectors. The standard fix (Lottes, Karis 2014): look at the 3 by 3 neighbourhood of the current frame, and clamp the history colour into the range of colours found there. If history is something that could not be here now, it is pulled back.

Better versions clip toward the average in YCoCg colour space instead of clamping each channel. Compare "History, no clamp" and "TAA with clamp" with motion vectors turned off.

```glsl
vec3 mn = vec3(1e9), mx = vec3(-1e9);
for (int y = -1; y <= 1; ++y)
for (int x = -1; x <= 1; ++x) {
    vec3 c = texture(currentFrame, uv + vec2(x, y) * texel).rgb;
    mn = min(mn, c); mx = max(mx, c);
}
hist = clamp(hist, mn, mx);
vec3 outC = mix(hist, cur, 0.1);
```

## Blur, sharpening and upscaling

*Milestone 6, about 2:00*

- History is resampled with bilinear filtering every frame, which slowly blurs. Use a Catmull-Rom history fetch and a light sharpen afterwards.
- Small α means smooth but slow to react; large α means responsive but jittery. Try the slider.
- Thin and transparent things that do not write depth or motion are hard cases: particles, hair, UI in the world.
- Upscalers render at lower resolution and use the jitter to rebuild detail: temporal super-resolution.

## Recap

- Aliasing comes from one sample per pixel.
- Jitter the projection a sub-pixel amount each frame.
- Blend with history: an exponential average of many frames.
- Reproject with motion vectors so history follows the surface.
- Clamp history to the current neighbourhood to stop ghosting.

## Shot list and further reading

- A game's fence or foliage with TAA on and off.
- A ghosting trail behind a character with missing motion vectors.
- The Halton pattern animating inside a single pixel.
- This page's demo in each mode.
- Karis, High Quality Temporal Supersampling (SIGGRAPH 2014 course).
- Salvi, An Excursion in Temporal Supersampling (GDC 2016).
- Yang et al., A Survey of Temporal Antialiasing Techniques (2020).
