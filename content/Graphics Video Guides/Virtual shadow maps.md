---
title: "Virtual shadow maps"
date: "2026-12-09"
category: "Computer Graphics"
description: "Unreal Engine 5 gives every sun a 16384 by 16384 shadow map per clipmap level, far more than any GPU could hold. The trick is that almost none of it is real: only pages that visible pixels ask for get memory, and..."
order: 5
image: "/images/guides/virtual-shadow-maps.png"
---

# Virtual shadow maps: a 16k shadow map that only exists where you look

Unreal Engine 5 gives every sun a 16384 by 16384 shadow map per clipmap level, far more than any GPU could hold. The trick is that almost none of it is real: only pages that visible pixels ask for get memory, and pages that did not change are kept from frame to frame.

**Length:** 16 to 20 minutes, 6 milestones · **Audience:** Knows cascaded shadow maps and basic virtual memory ideas · **Builds on:** Cascaded shadow maps, texture atlases, page tables

> Hook, 0:00 to 1:00. The camera drives through a world; coloured squares are the only parts of the shadow map that exist. Bright squares were drawn this frame, dim ones were reused. Say: "This shadow map is sixteen thousand texels wide at every level. It uses less memory than a 4K texture."

[Open the interactive version of this guide](/guides/virtual-shadow-maps.html), with every slider and demo live.

## The virtual shadow map frame

Marking happens after the depth prepass, so only pixels that are actually visible request pages. Allocation and the page table are updated on the GPU, then only the dirty pages are rendered.

![The same page table that tells the renderer where to draw tells the lit shader where to read.](/images/guides/virtual-shadow-maps-fig1.png)

*The same page table that tells the renderer where to draw tells the lit shader where to read.*

## Why cascades stop scaling

*Milestone 1, about 2:00*

Cascades give each slice a fixed budget. In a big world with long views that budget is spread over hundreds of metres, and fine details like a fence 80 m away lose their shadows. You could add cascades and resolution, but memory grows with the square of the size.

The observation that unlocks everything: the screen has only about 2 to 8 million pixels. However big the shadow map is, the pixels can only ask for a bounded number of texels. So allocate only what they ask for.

## Clipmap levels around the camera

*Milestone 2, about 3:00*

For a sun, Unreal uses a **clipmap**: a stack of levels centred on the camera, each covering twice the area of the one inside it, each with the same virtual resolution of 16384² texels split into 128 by 128 pages of 128² texels.

- Level k covers about 2^k metres; near the camera the finest level applies.
- A pixel picks its level from its footprint: how big one screen pixel is in the world at that distance. That keeps about one shadow texel per pixel everywhere.
- Local lights use one virtual map per cube face instead, with mip levels instead of clipmap levels.

```cpp
// Which clipmap level a pixel needs: roughly log2 of its world-space footprint.
float footprint = viewDepth * pixelAngle;          // metres covered by one pixel
int level = clamp(int(ceil(log2(footprint / texelSizeAtLevel0))) + bias, 0, numLevels - 1);
```

## Mark the pages visible pixels need

*Milestone 3, about 3:00*

After the depth prepass, a compute pass runs over the screen. Each pixel reconstructs its world position, picks a level, projects into that level's virtual map and sets a flag for the page it lands in. Thousands of pixels hit the same page, so the result is a small set of flags.

Only visible surfaces mark pages. Hidden geometry, the sky and anything outside the view ask for nothing. In the demo the coloured squares are exactly those flags.

```glsl
// compute: one thread per screen pixel
vec3 world = ReconstructWorld(depth, uv);
int level = PickLevel(viewDepth);
vec2 vuv = (lightView[level] * vec4(world, 1)).xy * 0.5 + 0.5;   // 0..1 in the virtual map
ivec2 page = ivec2(vuv * 128.0);                                 // 128 x 128 pages
pageRequest[level][page.y][page.x] = 1;
```

## Allocate from a pool, write a page table

*Milestone 4, about 2:30*

The physical memory is one ordinary depth texture, for example 8192² texels, cut into 128² slots. A second pass walks the requested pages and hands each one a free slot, recording the mapping in a **page table**: a small texture with one entry per virtual page.

This is virtual memory, the same idea your operating system uses for RAM, done on the GPU with textures.

```glsl
// sampling through the page table in a lit shader
ivec2 vpage = ivec2(vuv * 128.0);
uint entry = texelFetch(pageTable[level], vpage, 0).r;
if (entry == INVALID) return 1.0;                       // no page: treat as lit (rare)
vec2 slot = vec2(entry & 0xFFFu, entry >> 12) * 128.0;    // slot origin in the pool
vec2 inPage = fract(vuv * 128.0) * 128.0;
float d = texelFetch(physicalPool, ivec2(slot + inPage), 0).r;
```

## Caching: most pages do not change

*Milestone 5, about 3:00*

If the sun, the page and everything in it stayed still since last frame, the page's contents are still right. Keep it. Only new pages and pages touched by moving objects get re-rendered.

- Objects that move mark the pages their bounds overlap as invalid. Untick "Cache pages" in the demo to see how much work caching saves, and watch the cart.
- Clipmap levels move with the camera in whole-page steps, so cached pages stay aligned.
- When the sun moves, everything is invalid. That is why time-of-day changes are usually stepped slowly.

## Rendering many small pages

*Milestone 6, about 2:30*

Drawing hundreds of separate 128² pages with ordinary draw calls would cost far too much. UE5 relies on Nanite clusters: each cluster is culled against each dirty page, and only overlapping clusters are rasterised into that page. Without fine-grained geometry the idea still works, but the culling has to be coarser.

Finish with filtering: Unreal's shadow map ray tracing (SMRT) samples several points in the virtual map along short rays toward the light, which gives contact-hardening soft shadows from the same data.

## Recap

- The screen bounds how many shadow texels can ever be needed.
- Clipmap levels around the camera; a pixel picks its level from its footprint.
- Mark pages from visible pixels, allocate from a pool, write a page table.
- Cache clean pages; moving objects invalidate the pages they touch.
- Render dirty pages with per-page culling, sample through the page table.

## Shot list and further reading

- Unreal's virtual shadow map debug views (page visualisation and cache).
- A comparison against four cascades on a wide landscape.
- A flying camera with the page overlay on.
- This page's demo, recorded with and without caching.
- Epic Games, Virtual Shadow Maps (Unreal Engine 5 documentation).
- Lefohn et al., Resolution-Matched Shadow Maps (2007).
- Fernando et al., Adaptive Shadow Maps (2001).
