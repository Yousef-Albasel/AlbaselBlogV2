---
title: "Mesh clusters and virtual geometry"
date: "2026-12-09"
category: "Computer Graphics"
description: "Unreal's Nanite draws film-quality meshes by never drawing most of their triangles. Meshes are cut into clusters of about 128 triangles, built into a hierarchy of simpler versions, and every frame the GPU picks, per..."
order: 18
image: "/images/guides/virtual-geometry.png"
---

# Virtual geometry: drawing only the triangles you can see

Unreal's Nanite draws film-quality meshes by never drawing most of their triangles. Meshes are cut into clusters of about 128 triangles, built into a hierarchy of simpler versions, and every frame the GPU picks, per cluster, the coarsest version whose error is smaller than a pixel.

**Length:** 17 to 20 minutes, 6 milestones · **Audience:** Knows LODs and how a mesh is stored · **Builds on:** LOD, frustum culling, the GPU-driven culling video

> Hook, 0:00 to 1:00. A landscape coloured by cluster: near the camera, tiny patches; far away, big ones, yet every patch has the same number of triangles. Raise the error limit and watch the count fall. Say: "Nanite does not draw millions of triangles. It draws the right few hundred thousand, every frame."

[Open the interactive version of this guide](/guides/virtual-geometry.html), with every slider and demo live.

## Build once, select every frame

Offline, the mesh becomes a hierarchy of clusters. At run time, compute shaders walk it, keep clusters whose error is under a pixel and that pass culling, and rasterise them.

![Offline steps on the left, per-frame steps on the right. The hierarchy is streamed in pages, like virtual textures.](/images/guides/virtual-geometry-fig1.png)

*Offline steps on the left, per-frame steps on the right. The hierarchy is streamed in pages, like virtual textures.*

## Why classic LODs are not enough

*Milestone 1, about 2:00*

Classic LOD swaps the whole mesh: four or five versions per object, chosen by distance. A big object like a cliff or a building is near the camera at one end and far at the other, so one LOD is wrong for most of it. Swaps also pop, and artists spend days making LODs.

## Clusters, or meshlets

*Milestone 2, about 2:30*

Cut the mesh into small connected patches of about 64 to 128 triangles, each with its own bounding sphere and normal cone. A cluster is small enough to cull on its own and big enough to keep the GPU busy.

**Mesh shaders** (DirectX 12 Ultimate, Vulkan) are designed around this: one workgroup takes one meshlet, culls it, and outputs its triangles directly, without the fixed vertex fetch of the old pipeline.

```glsl
struct Meshlet {
    uint vertexOffset, triangleOffset;
    uint vertexCount, triangleCount;   // <= 64, <= 124
    vec4 boundingSphere;
    vec4 normalCone;                   // backface cull a whole cluster
};
```

## A hierarchy of simpler clusters

*Milestone 3, about 3:00*

Nanite's build: group neighbouring clusters (around 4), merge them, simplify the merged patch to half the triangles while **locking its outer border**, then split it back into clusters. Repeat until one cluster is left. Every level still has clusters of about 128 triangles; they just cover more area.

The demo uses a quadtree on a height field to show the same property: each square is one cluster of 128 triangles, whatever its size.

## Picking by screen-space error

*Milestone 4, about 3:00*

Each cluster stores how far its simplified surface can be from the original (in metres). Project that error to the screen at the cluster's distance: if it is under a pixel, nobody can see the difference, so stop there. Otherwise use its children.

On the GPU this is a parallel test, not a tree walk: a cluster is drawn if its own error is small enough and its parent's error is not. Keeping parent errors larger than children's makes that decision consistent.

```glsl
float ProjectedError(float err, vec3 center, float radius) {
    float d = max(length(center - camPos) - radius, nearZ);
    return err / d * screenHeight / (2.0 * tan(fovY * 0.5));  // pixels
}
bool Draw(Cluster c) {
    return ProjectedError(c.error,       c.bounds) <= 1.0
        && ProjectedError(c.parentError, c.parentBounds) > 1.0;
}
```

## No cracks between levels

*Milestone 5, about 2:00*

Neighbouring clusters at different levels must meet. Locking group borders while simplifying means the edges a cluster shares with neighbours only change at the next level up, where a different grouping simplifies them. The demo's simple quadtree does not do this, so you can spot small cracks between squares of different sizes.

## Culling and the tiny-triangle rasteriser

*Milestone 6, about 2:30*

- Clusters are frustum- and occlusion-culled against a Hi-Z buffer, as in the GPU-driven culling video. Untick frustum culling to see how much work it saves.
- When triangles are about one pixel, the hardware rasteriser wastes work on 2 by 2 pixel quads. Nanite rasterises those clusters in a compute shader with 64-bit atomics (depth and triangle id in one value).
- The output is a visibility buffer: triangle and cluster ids per pixel, shaded afterwards.

## Recap

- Whole-mesh LODs are wrong for big objects.
- Cut meshes into clusters of about 128 triangles.
- Build a hierarchy by grouping, simplifying with locked borders, and re-splitting.
- Pick per cluster where projected error is under a pixel.
- Cull clusters on the GPU; rasterise tiny triangles in compute.

## Shot list and further reading

- Unreal's Nanite cluster and triangle visualisation modes.
- A cliff mesh with classic LODs, then with clusters.
- This page's demo with a moving camera.
- Karis, Stubbe, Wihlidal, Nanite: A Deep Dive (SIGGRAPH 2021 course).
- Kapoulkine, meshoptimizer: meshlet building and cone culling.
- Microsoft, Mesh Shader specification (DirectX 12 Ultimate).
