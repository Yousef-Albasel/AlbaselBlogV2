---
title: "Dithering and blue noise"
date: "2026-12-09"
category: "Computer Graphics"
description: "Whenever a value is rounded, whether to 8-bit colour, a few shadow samples or one ray per pixel, smooth gradients turn into bands. Adding a little noise before rounding hides the bands. The kind of noise decides..."
order: 21
image: "/images/guides/blue-noise.png"
---

# Dithering and blue noise: making few colours look like many

Whenever a value is rounded, whether to 8-bit colour, a few shadow samples or one ray per pixel, smooth gradients turn into bands. Adding a little noise before rounding hides the bands. The kind of noise decides whether the result looks grainy, patterned or clean, and blue noise is the one that looks cleanest.

**Length:** 12 to 15 minutes, 6 milestones · **Audience:** Anyone who has seen banding in a sky or a fog gradient · **Builds on:** None, Fourier basics help

> Hook, 0:00 to 1:00. A smooth sphere drawn with only four shades. Without dithering, ugly bands. White noise: grainy. Bayer: a crosshatch pattern. Blue noise: it looks like a smooth sphere. Say: "Same four colours in every one. The only difference is which noise we added."

[Open the interactive version of this guide](/guides/blue-noise.html), with every slider and demo live.

## Where dithering happens

Any time a continuous value becomes a coarse one. The noise is usually a small tiling texture, offset per frame so TAA can average it.

![The same idea is used for 8-bit output, stochastic transparency, soft shadows with few samples and ray tracing with one ray per pixel.](/images/guides/blue-noise-fig1.png)

*The same idea is used for 8-bit output, stochastic transparency, soft shadows with few samples and ray tracing with one ray per pixel.*

## Banding

*Milestone 1, about 1:30*

A slow gradient rounded to a few levels becomes flat bands with sharp steps. Our eyes are very good at finding edges, so the steps show even at 8 bits per channel in dark skies and fog. Pick "None" and lower the levels.

## Add noise before rounding

*Milestone 2, about 2:00*

Add a random offset of up to one step before rounding. A value 30 percent of the way between two levels becomes the upper level for about 30 percent of pixels. On average the gradient is right; the error has turned from bands into noise.

```glsl
float levels = 4.0;
float n = texture(noiseTex, gl_FragCoord.xy / 64.0).r;     // 0..1
float q = floor(value * (levels - 1.0) + n) / (levels - 1.0);
```

## White noise: right on average, grainy up close

*Milestone 3, about 2:00*

Independent random numbers per pixel have equal energy at all frequencies: a flat spectrum. Low frequencies are a problem: neighbouring pixels sometimes get similar values by chance, forming clumps and holes that look like grain.

## Ordered dithering: Bayer matrices

*Milestone 4, about 2:00*

A Bayer matrix is a fixed tile where thresholds are spread as evenly as possible (built recursively from a 2 by 2 pattern). No clumps, but strong regular frequencies: a crosshatch pattern that is easy to spot. Interleaved gradient noise (Jimenez 2014) is a one-line formula with similar structure, popular because it needs no texture.

```glsl
// Bayer, recursively: M(2n) = [[4M, 4M+2], [4M+3, 4M+1]]
float ign(vec2 p) {   // interleaved gradient noise
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
```

## Blue noise: only high frequencies

*Milestone 5, about 3:00*

Blue noise has almost no low-frequency energy: values are evenly spread with no clumps, but without a regular pattern. The spectrum in the demo shows a dark centre (no low frequencies) and an even ring, while white noise is flat and Bayer is a few bright spikes.

It is generated offline. The void-and-cluster algorithm (Ulichney 1993), used for the texture in this demo, repeatedly finds the tightest cluster and the largest void under a Gaussian blur and assigns ranks so that every threshold level is evenly spread.

```cpp
// void and cluster, ranking phase (sketch)
energy = gaussianBlur(points);                  // toroidal, sigma ~ 1.5
for (rank = n; rank < N * N; ++rank) {
    p = argmin(energy where !points);           // largest void
    points[p] = 1; rank[p] = rank; energy += splat(p);
}
threshold = rank / (N * N);
```

## Blue noise in games

*Milestone 6, about 2:30*

- Dithering 8-bit output and gradients in skies and fog.
- Stochastic transparency and LOD cross-fades: alpha-test against blue noise instead of blending.
- Few-sample effects: soft shadows, SSAO, volumetric fog, ray-traced reflections. Blue noise errors look like fine grain that the denoiser or TAA removes easily.
- Animate it: add frame × 0.618 (the golden ratio) and wrap, so each pixel walks through thresholds evenly over time. Tick "Animate".

```glsl
float n = texelFetch(blueNoise, ivec2(gl_FragCoord.xy) & 63, 0).r;
n = fract(n + float(frameIndex) * 0.61803398875);   // temporal golden ratio offset
```

## Recap

- Rounding smooth values causes bands.
- Add noise before rounding: correct on average.
- White noise clumps; Bayer shows a pattern.
- Blue noise has only high frequencies, so it looks smooth.
- Animate with a golden-ratio offset so TAA averages it away.

## Shot list and further reading

- A banded sky in a real game, then dithered.
- Each noise texture next to its spectrum.
- Ray-traced shadows with white noise against blue noise at one sample per pixel.
- Ulichney, The Void-and-Cluster Method for Dither Array Generation (1993).
- Jimenez, Next Generation Post Processing in Call of Duty: Advanced Warfare (SIGGRAPH 2014).
- Wolfe, Morrical, Akenine-Möller, Ramamoorthi, Spatiotemporal Blue Noise Masks (EGSR 2022).
