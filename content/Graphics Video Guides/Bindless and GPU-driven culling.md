---
title: "Bindless and GPU-driven culling"
date: "2026-12-09"
category: "Computer Graphics"
description: "Classic engines loop over objects on the CPU and issue a draw call for each. GPU-driven engines upload everything once, and every frame a compute shader tests every instance against the view and the depth of what is..."
order: 20
image: "/images/guides/gpu-driven-culling.png"
---

# GPU-driven rendering: one draw call for a whole city

Classic engines loop over objects on the CPU and issue a draw call for each. GPU-driven engines upload everything once, and every frame a compute shader tests every instance against the view and the depth of what is already in front, then writes the survivors into an indirect draw. Bindless resources make one draw able to use any texture.

**Length:** 15 to 18 minutes, 6 milestones · **Audience:** Knows draw calls and instancing · **Builds on:** Instancing, the depth buffer, a compute shader

> Hook, 0:00 to 1:00. A camera turns in a town of a thousand objects. Grey ones are outside the view, red ones are hidden behind buildings, and only the teal ones are drawn, all with one draw call. Say: "The CPU does not know what is on screen any more. The GPU works it out, every frame."

[Open the interactive version of this guide](/guides/gpu-driven-culling.html), with every slider and demo live.

## A GPU-driven frame

Instance data lives on the GPU. Compute passes cull and compact; the draw reads its own arguments from a buffer the GPU just wrote.

![Two-pass occlusion culling then redraws the depth pyramid and tests the rejected instances again, to catch newly visible objects.](/images/guides/gpu-driven-culling-fig1.png)

*Two-pass occlusion culling then redraws the depth pyramid and tests the rejected instances again, to catch newly visible objects.*

## Why draw calls became the bottleneck

*Milestone 1, about 2:00*

Every draw call means CPU work: bind a shader, textures and buffers, validate state, write commands. A few thousand per frame is fine; a city with a hundred thousand objects is not. Instancing helps only when objects share mesh and material, and the CPU still has to decide what is visible.

## Bindless: any texture from any draw

*Milestone 2, about 2:30*

Binding textures per draw forces a draw per material. With bindless resources (descriptor indexing in Vulkan, DirectX 12 resource heaps), all textures sit in one big array and a material is just an index. Different objects can share one draw call and still look different.

```glsl
// GLSL with descriptor indexing
layout(set = 0, binding = 0) uniform texture2D textures[];
layout(set = 0, binding = 1) uniform sampler   linearSampler;

vec4 albedo = texture(sampler2D(textures[nonuniformEXT(mat.albedoIdx)], linearSampler), uv);
```

## Frustum culling in a compute shader

*Milestone 3, about 2:30*

One thread per instance tests its bounding sphere against the six planes of the view frustum. Ten thousand instances is ten thousand threads: a fraction of a millisecond. In the demo, grey instances fail this test.

```glsl
bool InFrustum(vec4 sphere) {             // xyz centre, w radius, view space
    for (int i = 0; i < 6; ++i)
        if (dot(planes[i].xyz, sphere.xyz) + planes[i].w < -sphere.w) return false;
    return true;
}
```

## Occlusion with a depth pyramid

*Milestone 4, about 3:00*

Objects behind a big building are inside the frustum but invisible. Build a **Hi-Z pyramid**: mip levels of the depth buffer where each texel keeps the *farthest* depth of the four below it. To test an object, project its bounds, pick the mip level where the bounds cover about 2 by 2 texels, and compare its nearest depth to the farthest depth there. If it is farther than everything stored, it is hidden.

The demo is top-down, so its depth buffer is one row: the strip under the map, with its mip levels stacked below. Red instances failed this test.

```glsl
// screen-space rectangle and nearest depth of the instance
vec4 r = ProjectSphere(sphere);           // minX, minY, maxX, maxY in pixels
float w = max(r.z - r.x, r.w - r.y);
float lod = ceil(log2(w * 0.5));
float zFar = max(max(textureLod(hiz, uv00, lod).r, textureLod(hiz, uv10, lod).r),
                 max(textureLod(hiz, uv01, lod).r, textureLod(hiz, uv11, lod).r));
bool occluded = nearestDepth(sphere) > zFar;
```

## Which depth to test against

*Milestone 5, about 2:30*

The depth buffer is not ready before you draw. Common answer, two-pass culling: test against last frame's pyramid and draw the survivors; build a new pyramid from that; then test only the instances rejected in pass 1 against the new pyramid and draw any that are now visible. Nothing that is visible gets missed, even when the camera moves.

## Compaction and indirect draws

*Milestone 6, about 2:30*

Survivors are appended to an output buffer with an atomic counter, and the counter becomes the instance count in a draw-arguments buffer. `DrawIndexedIndirect` (or `MultiDrawIndirect` with one entry per mesh) reads those arguments on the GPU, so the CPU never learns what was culled.

```cpp
// cull.comp, one thread per instance
if (InFrustum(s) && !Occluded(s)) {
    uint slot = atomicAdd(drawArgs.instanceCount, 1u);
    visibleInstances[slot] = gl_GlobalInvocationID.x;
}
// CPU, once per frame
vkCmdDrawIndexedIndirect(cmd, drawArgsBuffer, 0, 1, sizeof(VkDrawIndexedIndirectCommand));
```

## Recap

- Draw calls cost CPU time; visibility needs to be known up front.
- Bindless lets one draw use any material.
- A compute pass tests every instance against the frustum.
- A max-depth pyramid tests occlusion in a few texture reads.
- Two passes avoid missing newly visible objects.
- Survivors are compacted into an indirect draw.

## Shot list and further reading

- A RenderDoc capture showing thousands of draw calls, then one indirect call.
- A frozen culling camera flown around in a debug view.
- This page's demo turning.
- Wihlidal, Optimizing the Graphics Pipeline with Compute (GDC 2016).
- Haar, Aaltonen, GPU-Driven Rendering Pipelines (SIGGRAPH 2015, Assassin's Creed Unity).
- Kapoulkine, niagara renderer streams (two-pass occlusion culling).
