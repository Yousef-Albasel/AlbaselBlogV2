---
title: "Impostors and octahedral billboards"
date: "2026-12-09"
category: "Computer Graphics"
description: "A tree far away covers a few pixels but may still have thousands of triangles. Impostors replace it with a flat card that shows a picture of the tree taken from the angle you are looking from. Octahedral impostors..."
order: 16
image: "/images/guides/impostors.png"
---

# Impostors: how a forest of millions of trees fits on screen

A tree far away covers a few pixels but may still have thousands of triangles. Impostors replace it with a flat card that shows a picture of the tree taken from the angle you are looking from. Octahedral impostors store those pictures in one texture covering every direction, and blend the nearest ones.

**Length:** 14 to 17 minutes, 6 milestones · **Audience:** Has made billboards or LODs · **Builds on:** LOD, billboards, texture atlases

> Hook, 0:00 to 1:00. Left: one texture holding a tree photographed from 64 directions. Right: the real tree and the impostor made of those photos. Spin it and the impostor keeps up. Say: "From a hundred metres you can not tell which one is real, and the fake one is two triangles."

[Open the interactive version of this guide](/guides/impostors.html), with every slider and demo live.

## Impostors in an engine

Baking happens once per tree type. At run time, far instances become single quads whose pixel shader picks frames from the atlas.

![Normals and depth are baked too, so the impostor can be relit by a moving sun and intersect the ground correctly.](/images/guides/impostors-fig1.png)

*Normals and depth are baked too, so the impostor can be relit by a moving sun and intersect the ground correctly.*

## From LODs to billboards

*Milestone 1, about 2:00*

Level of detail swaps in simpler meshes with distance, but even the simplest tree mesh is too much when there are a million of them. The classic far LOD is a billboard: a camera-facing quad with a picture of the tree. It works from the side but looks wrong from above, and the picture never changes as you walk around, so the tree appears to turn with you.

## Store a picture per viewing direction

*Milestone 2, about 2:00*

Render the tree from many directions and store all the pictures. At run time, pick the picture taken from closest to the current view direction. The question is how to lay out directions so they are evenly spread and easy to look up.

A latitude and longitude grid bunches points at the pole. An octahedron does much better.

## The octahedral mapping

*Milestone 3, about 3:00*

Project the sphere of directions onto an octahedron, then unfold it into a square (Engelhardt and Dachsbacher 2008; Ryan Brucks popularised it for impostors in Unreal). Every square cell is one direction, spaced fairly evenly, and finding the cell for a direction is a few additions. Trees are never seen from below, so the hemi-octahedral version uses the whole square for the upper half.

In the demo, the highlighted cells move across the atlas as you drag azimuth and elevation.

```glsl
vec2 HemiOctEncode(vec3 d) {             // d.y >= 0, unit length
    vec2 v = d.xz / (abs(d.x) + abs(d.y) + abs(d.z));
    return vec2(v.x + v.y, v.x - v.y) * 0.5 + 0.5;  // 0..1
}
vec3 HemiOctDecode(vec2 uv) {
    vec2 p = uv * 2.0 - 1.0;
    vec2 v = vec2(p.x + p.y, p.x - p.y) * 0.5;
    return normalize(vec3(v.x, 1.0 - abs(v.x) - abs(v.y), v.y));
}
```

## Pick and blend three frames

*Milestone 4, about 2:30*

The view direction lands between grid points. Snapping to the nearest frame causes visible pops as you move. Instead, take the three surrounding frames (a triangle in the grid), sample each with its own projection of the quad, and blend by barycentric weights. Untick "Blend" in the demo and spin: the impostor jumps between frames.

```glsl
vec2 g = HemiOctEncode(viewDir) * (N - 1);
vec2 base = floor(g), f = fract(g);
// choose the triangle of the cell that contains f
vec2 c1 = f.x > f.y ? vec2(1, 0) : vec2(0, 1);
vec3 w = f.x > f.y ? vec3(1.0 - f.x, f.x - f.y, f.y) : vec3(1.0 - f.y, f.y - f.x, f.x);
vec4 col = w.x * SampleFrame(base, uv) + w.y * SampleFrame(base + c1, uv) + w.z * SampleFrame(base + 1.0, uv);
```

## Depth, normals and relighting

*Milestone 5, about 2:00*

- Bake normals as well as colour, and light the impostor at run time so it follows the time of day.
- Bake depth so each frame can be reprojected onto the quad more accurately (parallax), and so the impostor writes believable depth for shadows and fog.
- Dither the transition from mesh to impostor over a short distance, so the swap is invisible.

## Where impostors are used

*Milestone 6, about 1:30*

Forests in Fortnite and many Unreal open worlds, distant buildings in flight simulators, and crowds (animated impostors). Unreal ships an impostor baker; Amplify Impostors does it in Unity. Nanite-style virtual geometry (rendering tricks section) reduces the need for close impostors, but far forests still use them.

## Recap

- Far trees are too many triangles; billboards look wrong from above.
- Store a picture per direction.
- Lay out directions with a (hemi-)octahedral map.
- Blend the three nearest frames to avoid pops.
- Bake normals and depth to relight and fit in.

## Shot list and further reading

- A forest flyover with impostors highlighted.
- The baked atlas of a real tree.
- Nearest frame against three-frame blending while orbiting.
- This page's demo.
- Brucks, Octahedral Impostors (2018, shaderbits.com).
- Engelhardt, Dachsbacher, Octahedron Environment Maps (2008).
- Amplify Impostors documentation.
