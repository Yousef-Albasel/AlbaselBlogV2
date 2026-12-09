---
title: "The PS1 look: wobble and warping"
date: "2026-12-09"
category: "Computer Graphics"
description: "Polygons that jitter as the camera moves, textures that bend across floors, faces that pop in front of each other. These were not style choices. They came from hardware that snapped vertices to whole pixels, could..."
order: 22
image: "/images/guides/ps1-wobble.png"
---

# The PS1 look: why old 3D wobbled, and how to fake it on purpose

Polygons that jitter as the camera moves, textures that bend across floors, faces that pop in front of each other. These were not style choices. They came from hardware that snapped vertices to whole pixels, could not divide per pixel and had no depth buffer. Today indie games reproduce each one deliberately, and each takes a few lines.

**Length:** 13 to 16 minutes, 6 milestones · **Audience:** Anyone who has written a vertex shader · **Builds on:** Texture coordinates, perspective projection

> Hook, 0:00 to 1:00. A small textured room rendered by a real software rasteriser at 320 by 240. Everything wobbles and the floor bends. Turn the effects off one by one until it looks modern, then back on. Say: "Every one of these glitches has a precise cause, and you can switch each one on and off."

[Open the interactive version of this guide](/guides/ps1-wobble.html), with every slider and demo live.

## The PS1 pipeline in one picture

The CPU and a geometry coprocessor (the GTE) transform vertices with fixed-point maths. The GPU only draws flat 2D triangles with integer corners, in the order it is given.

![Each highlighted box causes one famous artefact: jitter, sorting pops, and texture warping.](/images/guides/ps1-wobble-fig1.png)

*Each highlighted box causes one famous artefact: jitter, sorting pops, and texture warping.*

## What the hardware could not do

*Milestone 1, about 1:30*

- No floating point: the geometry coprocessor works in fixed point and outputs whole-pixel screen positions.
- No per-pixel divide: textures are interpolated linearly in screen space.
- No depth buffer: triangles are drawn in the order they are sorted.
- Small video memory: 320 by 240 output, 15-bit colour, small textures.

## Vertex snapping: the wobble

*Milestone 2, about 2:30*

After projection each vertex is rounded to a whole pixel. As the camera moves smoothly, a vertex's true position moves smoothly too, but its drawn position jumps from pixel to pixel, and neighbouring vertices jump at different moments. Shapes shiver. Untick "Vertex snapping" and the shimmer stops.

To fake it: in the vertex shader, after projection, snap to a low-resolution grid.

```glsl
// vertex shader
vec4 clip = uProj * uView * uModel * vec4(pos, 1.0);
vec2 grid = vec2(320.0, 240.0) * 0.5;
clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;   // snap in NDC
gl_Position = clip;
```

## Affine texture mapping: the warp

*Milestone 3, about 3:00*

Under perspective, equal steps on screen are not equal steps across a surface: far parts are squashed. Correct texturing interpolates u/w, v/w and 1/w across the triangle, then divides per pixel. The PS1 skipped the divide and interpolated u and v directly. Textures slide and bend along the diagonal of each triangle, worst on big polygons close to the camera, like floors.

In GLSL the divide happens automatically. Undo it by passing uv × w and w, and dividing in the fragment shader yourself: the varying then interpolates linearly in screen space.

```glsl
// vertex shader: pre-multiply by w
vAffine = vec3(uv * gl_Position.w, gl_Position.w);

// fragment shader: the hardware divides by w, we multiply it back
vec2 uvAffine = vAffine.xy / vAffine.z;
vec4 col = texture(uTex, uvAffine);
```

## The period fix: more, smaller polygons

*Milestone 4, about 2:00*

Affine error grows with the depth range across a triangle. Developers split big polygons near the camera into smaller ones, which hides the warp at the cost of more vertices. Tick "Subdivide big polygons": the floor straightens, the wobble stays.

## Ordering tables: no depth buffer

*Milestone 5, about 2:00*

Each triangle is placed in a bucket by its average depth, and buckets are drawn far to near (the painter's algorithm). Large polygons next to small ones, or meshes that intersect, get the wrong order for parts of a frame, so faces pop through each other. Many modern remakes skip this, because players read it as a bug rather than a style.

## 15-bit colour and dithering

*Milestone 6, about 2:00*

Output had 5 bits per channel, 32 levels. Gradients from lighting and fog would band, so the GPU added a 4 by 4 ordered dither before rounding (see the blue noise video for why that works). Combine it with low resolution and nearest-neighbour textures for the full look.

```cpp
const float bayer4[16] = float[16](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
float d = bayer4[int(mod(gl_FragCoord.y, 4.0)) * 4 + int(mod(gl_FragCoord.x, 4.0))] / 16.0 - 0.5;
col.rgb = floor(col.rgb * 31.0 + d + 0.5) / 31.0;
```

## Recap

- Vertices rounded to whole pixels: jitter.
- Linear UVs in screen space: affine warping.
- Subdividing big polygons hides the warp.
- No depth buffer: ordering tables and pops.
- 15-bit colour with ordered dithering.

## Shot list and further reading

- Real PS1 footage of a floor warping (with permission or fair use).
- Each toggle in the demo, one at a time.
- An indie game that uses the look today.
- Sony, PlayStation hardware documentation (psx-spx by Martin Korth).
- Fabien Sanglard, PlayStation 1 rendering notes.
- Hecker, Perspective Texture Mapping (Game Developer, 1995).
