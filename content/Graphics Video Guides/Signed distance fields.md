---
title: "Signed distance fields"
date: "2026-12-09"
category: "Computer Graphics"
description: "A signed distance field answers one question for any point: how far is the nearest surface, negative if you are inside. With that single function you can march rays safely through a scene, blend shapes smoothly, draw..."
order: 12
image: "/images/guides/signed-distance-fields.png"
---

# Signed distance fields: shapes made of one function

A signed distance field answers one question for any point: how far is the nearest surface, negative if you are inside. With that single function you can march rays safely through a scene, blend shapes smoothly, draw razor-sharp text from a tiny texture and get soft shadows almost for free.

**Length:** 16 to 20 minutes, 6 milestones · **Audience:** Comfortable with vectors and a fragment shader · **Builds on:** Vector length, ray-surface intersection, texture filtering

s does this."

[Open the interactive version of this guide](/guides/signed-distance-fields.html), with every slider and demo live.

## One function, many uses

The same distance function drives rendering, collision, shadows and outlines.

![If you can write f, you get the rest from the same code.](/images/guides/signed-distance-fields-fig1.png)

*If you can write f, you get the rest from the same code.*

## Distance instead of triangles

*Milestone 1, about 2:00*

A mesh lists triangles. A distance field is a function. For a sphere of radius r at the origin it is `length(p) - r`. Positive outside, zero on the surface, negative inside. The contour lines in the demo are lines of equal distance.

Important property: the value is a promise. Nothing is closer than f(p), so you can move that far in any direction without hitting anything.

```glsl
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
```

## Combine shapes with min, max and smooth min

*Milestone 2, about 3:00*

Union is `min(a, b)`, intersection is `max(a, b)`, subtraction is `max(a, -b)`. The magic one is the smooth minimum (Quílez): it blends the two shapes with a fillet of size k. Drag the smooth union slider and the circle and box melt together.

Also free: repetition with `mod`, twisting, rounding by subtracting a constant.

```glsl
float opSmoothUnion(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}
float scene(vec3 p) {
    return opSmoothUnion(sdSphere(p - c1, 1.0), sdBox(p - c2, vec3(0.8)), 0.3);
}
```

## Sphere tracing: march by the promise

*Milestone 3, about 3:00*

To render, shoot a ray per pixel. At each point, read f: that is a safe step length. Step that far and repeat. In open space the steps are big; near a surface they shrink. Stop when f is tiny (a hit) or the ray has gone too far (a miss). Hart described this in 1996 as sphere tracing.

Change the ray angle in the demo. A ray that skims past an edge takes many tiny steps: that is the worst case, and why SDF renderers use a step limit.

```cpp
float t = 0.0;
for (int i = 0; i < 128; ++i) {
    float d = scene(ro + rd * t);
    if (d < 0.001 * t) break;       // hit (relative epsilon)
    t += d;
    if (t > maxDist) break;         // miss
}
```

## Normals from the gradient

*Milestone 4, about 1:30*

The surface normal is the direction the distance grows fastest: the gradient of f. Get it with a few extra evaluations. The tetrahedron version uses four.

```glsl
vec3 calcNormal(vec3 p) {
    const vec2 k = vec2(1, -1) * 0.0005;
    return normalize(k.xyy * scene(p + k.xyy) + k.yyx * scene(p + k.yyx) +
                     k.yxy * scene(p + k.yxy) + k.xxx * scene(p + k.xxx));
}
```

## Soft shadows for almost nothing

*Milestone 5, about 2:00*

March from the surface toward the light. If a ray passes close to something without hitting it, the point is in a penumbra. Track the smallest ratio of distance to the travelled length; that ratio is roughly how much of the light is visible (Quílez).

```glsl
float softShadow(vec3 ro, vec3 rd, float k) {
    float res = 1.0, t = 0.02;
    for (int i = 0; i < 64 && t < 20.0; ++i) {
        float h = scene(ro + rd * t);
        if (h < 0.001) return 0.0;
        res = min(res, k * h / t);
        t += h;
    }
    return res;
}
```

## SDF fonts and where games use SDFs

*Milestone 6, about 2:30*

Store a glyph's 2D distance field in a small texture instead of its pixels (Green, Valve, 2007). Bilinear filtering of a distance stays a good distance, so a 32 by 32 texel glyph can be shown huge with a sharp edge: threshold at 0.5 with `smoothstep` over one pixel. Outlines, glows and drop shadows are just other thresholds.

- Unreal uses mesh distance fields for soft shadows and Lumen's software tracing.
- Dreams and Claybook build whole worlds from SDFs.
- UI and text in most engines (TextMesh Pro in Unity).

```glsl
float d = texture(glyphSDF, uv).r;          // 0.5 = edge
float w = fwidth(d);                         // one pixel in distance units
float alpha = smoothstep(0.5 - w, 0.5 + w, d);
float outline = smoothstep(0.4 - w, 0.4 + w, d) - alpha;
```

## Recap

- f(p) is the distance to the nearest surface, negative inside.
- min, max and smooth min combine shapes.
- Sphere tracing steps by f until it hits.
- Normals are the gradient; soft shadows track the closest miss.
- Fonts store a 2D distance field and threshold it.

## Shot list and further reading

- Contour lines of a distance field, animated.
- Sphere tracing steps drawn on top of a ray.
- A smooth union growing from 0 to large k.
- SDF text scaled up next to a normal bitmap font.
- Hart, Sphere Tracing (The Visual Computer, 1996).
- Quílez, distance functions and soft shadow articles (iquilezles.org).
- Green, Improved Alpha-Tested Magnification for Vector Textures and Special Effects (SIGGRAPH 2007).
