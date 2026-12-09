---
title: "Clustered lighting"
date: "2026-12-09"
category: "Computer Graphics"
description: "Looping over every light for every pixel dies at a few dozen lights. Tiled and clustered shading split the view into a grid, find which lights touch each cell once per frame, and let each pixel loop only over its own..."
order: 6
image: "/images/guides/clustered-lighting.png"
---

# Clustered lighting: how a game shades a thousand lights per frame

Looping over every light for every pixel dies at a few dozen lights. Tiled and clustered shading split the view into a grid, find which lights touch each cell once per frame, and let each pixel loop only over its own cell's short list.

**Length:** 14 to 17 minutes, 6 milestones · **Audience:** Has written a point light shader · **Builds on:** Forward and deferred shading, view space, compute shaders

> Hook, 0:00 to 1:00. A street at night with 400 small lights. The naive shader tests all 400 at every pixel. With clusters, an average pixel tests a handful. Set slices to 1 to see plain tiles and how depth slicing helps. Say: "This is how a game draws a city at night."

[Open the interactive version of this guide](/guides/clustered-lighting.html), with every slider and demo live.

## The clustered frame

One extra compute pass builds the light lists. Everything else is ordinary shading that reads a little index data.

![Works the same with forward and deferred shading. Forward+ is the name for the forward version.](/images/guides/clustered-lighting-fig1.png)

*Works the same with forward and deferred shading. Forward+ is the name for the forward version.*

## The naive loop and why it fails

*Milestone 1, about 1:30*

The simplest shader loops over every light for every pixel. Most lights are tiny and far away, so almost every iteration does nothing, but it still costs. 100 lights at 1080p is 200 million light tests per frame.

Deferred shading reorganised this as one draw per light, but every light then reads the G-buffer again, which is a bandwidth problem. Both versions need a way to skip lights that cannot matter.

```glsl
for (int i = 0; i < lightCount; ++i) {      // every light, every pixel
    vec3 d = lights[i].pos - worldPos;
    float dist = length(d);
    if (dist > lights[i].radius) continue;     // almost always taken
    color += Shade(lights[i], d / dist, dist);
}
```

## Tiled shading: a 2D grid on the screen

*Milestone 2, about 2:30*

Split the screen into tiles, for example 16 by 16 pixels. For each tile, find the lights whose spheres overlap the tile's slice of the view frustum, and store their indices. Each pixel loops over its tile's list.

The weakness: a tile is a long thin wedge from the near plane to the far plane. A tile that shows a nearby wall in front of a distant lit street still gets every light along the whole wedge. Set depth slices to 1 in the demo and look at the columns.

Tiled deferred fixes some of it by using the tile's min and max depth from the depth buffer, but a tile with an edge in it still spans everything in between.

## Clusters: slice the wedges by depth

*Milestone 3, about 2:30*

Clustered shading (Olsson, Billeter and Assarsson, 2012) also slices each tile along depth. Now a cluster is a small box-like cell, and each one touches only the lights really near it.

Slice depth **exponentially**, so the slices are thin near the camera and long far away. This matches perspective: each cluster then covers about the same number of pixels. The id of a slice comes straight from view depth with one log:

```cpp
// near n, far f, S slices
int slice = int(floor(log(viewZ) * S / log(f / n) - S * log(n) / log(f / n)));
ivec3 cluster = ivec3(gl_FragCoord.xy / tileSize, slice);
```

## The light assignment pass

*Milestone 4, about 3:00*

Once per frame a compute shader builds the lists. One common layout: one thread per cluster. It computes the cluster's bounding box in view space and tests every light's sphere against it. Lights that pass are appended to the cluster's range.

- Sphere against box: clamp the sphere centre to the box, compare the distance with the radius.
- With many lights, first cull lights against the frustum, or build a light BVH, so each cluster tests fewer.
- Cluster boxes only depend on the projection, so they can be built once and cached until the field of view changes.

```glsl
bool SphereAABB(vec3 c, float r, vec3 bmin, vec3 bmax) {
    vec3 q = clamp(c, bmin, bmax);
    return dot(q - c, q - c) <= r * r;
}
// per cluster: for each light (view space) if SphereAABB(...) list[count++] = i;
```

## Data layout: offset, count, index list

*Milestone 5, about 2:00*

Each cluster stores two numbers: where its lights start in one shared index list, and how many there are. The index list is a packed array of light ids. Lights themselves sit once in a buffer.

That keeps memory proportional to the number of light-cluster overlaps, not clusters times maximum lights.

```glsl
struct Cluster { uint offset; uint count; };
layout(std430) buffer Clusters { Cluster clusters[]; };
layout(std430) buffer Indices  { uint lightIndex[]; };

Cluster c = clusters[ClusterId(gl_FragCoord.xy, viewZ)];
for (uint i = 0u; i < c.count; ++i)
    color += Shade(lights[lightIndex[c.offset + i]], worldPos, N);
```

## Where it is used and where it struggles

*Milestone 6, about 2:00*

- Used in Doom (2016), Detroit: Become Human, many Unity and Unreal projects (Unity's Forward+ path, Unreal's clustered deferred).
- It lets forward rendering handle many lights, which keeps MSAA and transparency easy.
- It struggles with very large lights, which land in many clusters, and with shadows: every shadowed light still needs its own shadow map, which is the real limit on light counts.

## Recap

- The naive loop tests every light at every pixel.
- Tiles: a 2D grid of light lists, but each tile is a long wedge.
- Clusters: slice the wedges exponentially by depth.
- One compute pass tests light spheres against cluster boxes.
- Offset and count per cluster, plus one shared index list.

## Shot list and further reading

- A night scene with hundreds of lights, with a heatmap overlay of lights per pixel.
- The same heatmap with tiles only, then clusters.
- This page's demo with slices going from 1 to 16.
- Olsson, Billeter, Assarsson, Clustered Deferred and Forward Shading (HPG 2012).
- Harada, McKee, Yang, Forward+: Bringing Deferred Lighting to the Next Level (2012).
- Sousa, Geffroy, The Devil is in the Details: idTech 666 (SIGGRAPH 2016).
