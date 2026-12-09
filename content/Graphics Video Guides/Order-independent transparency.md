---
title: "Order-independent transparency"
date: "2026-12-09"
category: "Computer Graphics"
description: "Opaque things can be drawn in any order thanks to the depth buffer. See-through things can not: the blend depends on which is in front. Sorting objects mostly works, until surfaces intersect or overlap in a cycle...."
order: 19
image: "/images/guides/order-independent-transparency.png"
---

# Order-independent transparency: when sorting is not enough

Opaque things can be drawn in any order thanks to the depth buffer. See-through things can not: the blend depends on which is in front. Sorting objects mostly works, until surfaces intersect or overlap in a cycle. Order-independent methods solve it per pixel, exactly or approximately.

**Length:** 13 to 16 minutes, 6 milestones · **Audience:** Knows alpha blending and the depth buffer · **Builds on:** Alpha blending, the depth buffer

> Hook, 0:00 to 1:00. Three coloured glass panels pass through each other. Sorted by object, one panel jumps in front of another as they turn. Switch to exact: correct at every pixel. Say: "Every engine has this bug. Here is why sorting cannot fix it, and what does."

[Open the interactive version of this guide](/guides/order-independent-transparency.html), with every slider and demo live.

## Three ways to draw glass

Sorting happens per object on the CPU. Exact OIT sorts fragments per pixel. Weighted blended OIT skips sorting and approximates.

![Depth peeling, the older exact method, renders the scene once per layer instead of storing lists.](/images/guides/order-independent-transparency-fig1.png)

*Depth peeling, the older exact method, renders the scene once per layer instead of storing lists.*

## The over operator depends on order

*Milestone 1, about 2:00*

Alpha blending computes `result = src × α + dst × (1 − α)`: the new colour goes over what is already there. Blending red over blue is not blue over red. So transparent surfaces must be drawn from back to front, while opaque ones only need the depth test.

"Unsorted" in the demo draws in a fixed order every frame: whichever panel happens to be drawn last always looks in front.

```cpp
// fixed-function blend state for "over"
glEnable(GL_BLEND);
glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
glDepthMask(GL_FALSE);   // test against opaque depth, do not write
```

## Sort by object, and where it breaks

*Milestone 2, about 2:00*

The usual fix: sort transparent objects by distance from the camera each frame. That is correct only if objects never overlap in depth. Two panels that intersect are each partly in front of the other. Three panels can overlap in a cycle: A over B, B over C, C over A. No order of whole objects is right.

Watch "Sorted by object": the panels swap abruptly as their centres pass each other, and the intersections are wrong.

```cpp
std::sort(transparent.begin(), transparent.end(),
    [&](const Draw& a, const Draw& b) {
        return dist2(a.center, cam) > dist2(b.center, cam);  // far first
    });
```

## Depth peeling

*Milestone 3, about 2:00*

Render the transparent scene several times. Pass 1 keeps the nearest fragment per pixel. Pass 2 keeps the nearest fragment behind the depth from pass 1, and so on: each pass peels one layer. Blend the layers in order. Exact, but N layers cost N full passes.

## Per-pixel fragment lists

*Milestone 4, about 3:00*

With atomic counters and writable buffers, one pass can store every transparent fragment in a linked list per pixel (Yang et al. 2010). A full-screen pass then sorts each pixel's short list and blends it. This is "Exact per pixel".

- Correct for intersections and cycles.
- Memory depends on how many layers there are, which is unbounded. Real versions cap it (k-buffer) or merge the farthest fragments.

```glsl
// pass 1, per transparent fragment
uint idx  = atomicAdd(counter, 1u);
uint prev = imageAtomicExchange(heads, ivec2(gl_FragCoord.xy), idx);
nodes[idx] = Node(color, gl_FragCoord.z, prev);

// pass 2, per pixel: walk the list, sort by depth (insertion sort), blend back to front
```

## Weighted blended OIT

*Milestone 5, about 3:00*

McGuire and Bavoil (2013) skip sorting entirely. Every fragment adds its premultiplied colour times a weight into one buffer, and multiplies the background coverage by (1 − α) in another. The weight falls with depth, so nearer fragments count more. A final pass divides by the summed weights.

It is one pass, fixed memory and order-independent, so it never pops. It is an approximation: colours of overlapping layers blend rather than stack. Good for smoke, particles and foliage cards; less good for strongly coloured glass.

```glsl
// accumulation pass, blend ONE, ONE for accum and ZERO, ONE_MINUS_SRC_ALPHA for reveal
float w = clamp(pow(min(1.0, a * 10.0) + 0.01, 3.0) * 1e8 * pow(1.0 - z * 0.9, 3.0), 1e-2, 3e3);
accum  = vec4(color * a, a) * w;
reveal = a;
// composite pass
vec4  A = texture(accumTex, uv);  float r = texture(revealTex, uv).r;
vec3  col = A.rgb / max(A.a, 1e-5);
fragColor = vec4(col, 1.0 - r);   // blended over the opaque image
```

## Which one to use

*Milestone 6, about 1:30*

- Few transparent objects that do not intersect: sort them. Most games.
- Particles and smoke: weighted blended, or sorted particles within one system.
- CAD, medical and anything with many intersecting layers: per-pixel lists or a k-buffer.
- Hair: dedicated methods, often a few sorted layers plus weighted for the rest.

## Recap

- Alpha blending depends on draw order.
- Sorting objects fails for intersecting and cyclic overlaps.
- Depth peeling: exact, one pass per layer.
- Per-pixel lists: exact in one pass, memory grows with layers.
- Weighted blended: one pass, fixed memory, approximate.

## Shot list and further reading

- A game's glass or particle sorting bug, paused.
- Three panels in a cycle, rotated slowly.
- Weighted blended against exact, side by side.
- Everitt, Interactive Order-Independent Transparency (NVIDIA 2001).
- Yang et al., Real-Time Concurrent Linked List Construction on the GPU (EGSR 2010).
- McGuire, Bavoil, Weighted Blended Order-Independent Transparency (JCGT 2013).
