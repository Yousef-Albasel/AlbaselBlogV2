---
title: "Cascaded shadow maps"
date: "2026-12-09"
category: "Computer Graphics"
description: "One shadow map spreads its texels evenly over the world, but the screen needs far more of them up close. Cascades split the view into slices and give each slice its own map, so texel density follows the camera."
order: 4
image: "/images/guides/cascaded-shadows.png"
---

# Cascaded shadow maps: spend your shadow texels where the camera looks

One shadow map spreads its texels evenly over the world, but the screen needs far more of them up close. Cascades split the view into slices and give each slice its own map, so texel density follows the camera.

**Length:** 15 to 18 minutes, 6 milestones · **Audience:** Has written a single shadow map and seen it blur up close · **Builds on:** Basic shadow mapping, orthographic projection, view frustum

> Hook, 0:00 to 1:00. Start at one cascade: the single map covers 200 m, so each texel is huge. Step up to four and watch the near cascade shrink to a few metres. The bars show texels per metre for each cascade at a 2048 map. Say: "Your camera sees a pebble at two metres and a mountain at two hundred. One shadow map can not serve both."

[Open the interactive version of this guide](/guides/cascaded-shadows.html), with every slider and demo live.

## Where cascades sit in a frame

The CPU splits the view into slices and fits one light-space box per slice. The GPU renders each cascade into a layer of a texture array, then every lit pixel picks its cascade by view depth.

![The split distances travel to the shader too: that is how each pixel knows which cascade it belongs to.](/images/guides/cascaded-shadows-fig1.png)

*The split distances travel to the shader too: that is how each pixel knows which cascade it belongs to.*

## Why one shadow map is not enough

*Milestone 1, about 2:00*

A shadow map has a fixed number of texels spread evenly over its box. The screen does not work that way: a metre near the camera covers hundreds of pixels, a metre 150 m away covers a handful. This is **perspective aliasing**, and no amount of filtering fixes it.

- Make the box small: near shadows look sharp, distant ones disappear.
- Make it big: everything casts shadows, but near shadows turn to mush.

Show the numbers. A 2048 map over 200 m is about 10 texels per metre. A villager's hand is 10 cm wide: one texel.

## Where to split: uniform, logarithmic, practical

*Milestone 2, about 3:00*

Divide the view distance into N slices. Two obvious choices both fail:

- **Uniform** splits are equal in length. The first slice is huge, so the near problem stays.
- **Logarithmic** splits grow by a constant ratio, which matches the 1/distance curve exactly. But the first slice becomes tiny, a few centimetres when the near plane is close.

The **practical split scheme** (Zhang et al., parallel-split shadow maps) blends the two with one parameter, λ. Most engines ship around 0.7 to 0.9. Drag the second slider in the demo from 0 to 1.

```cpp
// i = 1..N-1, near n, far f (shadow distance), lambda 0..1
float uniformSplit = n + (f - n) * (float(i) / N);
float logSplit     = n * pow(f / n, float(i) / N);
split[i] = mix(uniformSplit, logSplit, lambda);
```

## Fit each slice with a sphere, then snap

*Milestone 3, about 3:00*

Take the 8 corners of each frustum slice and build a light-space box around them. The tight box changes size every time the camera turns, so its texels change size and shadows shimmer.

The fix is to fit a **bounding sphere** instead. A sphere looks the same from every angle, so its box never changes size, and the box can then be snapped to whole texels exactly like a single stable shadow map. Turn the camera heading in the demo: the squares slide but never resize.

The cost is wasted area in the corners of each square. Say it plainly: you trade some resolution for rock-steady edges.

```glsl
// corners: the 8 world-space corners of slice i
vec3 center = average(corners);
float radius = 0.0;
for (vec3 c : corners) radius = max(radius, length(c - center));
radius = ceil(radius * 16.0) / 16.0;              // keep size stable frame to frame
float texel = 2.0 * radius / shadowMapSize;
vec3 ls = lightView * center;                     // into light space
ls.xy = floor(ls.xy / texel) * texel;             // snap
proj[i] = ortho(ls.x - radius, ls.x + radius, ls.y - radius, ls.y + radius, ...);
```

## Pick the cascade for each pixel

*Milestone 4, about 2:00*

In the lit shader, compare the pixel's view depth with the split distances and take the first cascade it falls inside. Then project with that cascade's matrix and sample that layer of the texture array.

An alternative is to test the projected coordinates: use the first cascade whose box contains the point. With sphere fitting the boxes overlap a lot, so this picks finer cascades more often.

Debug view to record: tint each pixel by cascade index. It shows the bands on the ground instantly.

```glsl
uniform float splits[4];          // view-space far distance of each cascade
uniform mat4  lightSpace[4];
uniform sampler2DArrayShadow shadowMaps;

int cascade = 3;
for (int i = 0; i < 3; ++i)
    if (viewDepth < splits[i]) { cascade = i; break; }
vec4 p = lightSpace[cascade] * vec4(worldPos, 1.0);
p.xyz = p.xyz / p.w * 0.5 + 0.5;
float lit = texture(shadowMaps, vec4(p.xy, cascade, p.z - bias));
```

## Hide the seams between cascades

*Milestone 5, about 2:00*

At a split the shadow suddenly gets sharper or blurrier. Two common fixes:

- **Blend band:** in the last 10% of a cascade, sample both it and the next one and lerp. Twice the cost, only in a thin band.
- **Dithered switch:** in the same band, choose the next cascade for a random fraction of pixels that grows across the band. Same cost as one sample; temporal anti-aliasing smooths it out.

Tick "Blend bands" in the demo to see where those bands fall.

```cpp
float fade = (viewDepth - (splits[cascade] - band)) / band; // 0..1 in the band
float s = SampleCascade(cascade, worldPos);
if (fade > 0.0 && cascade < 3)
    s = mix(s, SampleCascade(cascade + 1, worldPos), fade);
// dithered version: if (fade > hash(gl_FragCoord.xy)) cascade += 1;
```

## What it costs and how engines cut it

*Milestone 6, about 2:00*

- **N depth passes.** Cull casters per cascade, so the near cascade draws few objects and the far one draws simplified ones.
- **Update far cascades less often.** Render cascade 3 every other frame or every fourth; the camera barely changes how it looks.
- **Pancaking:** clamp caster depth to the near plane of the light box (in the vertex shader, or with depth clamp) so the box can be shallow without losing tall casters behind it.
- **Texture arrays** keep all cascades in one binding.

Close with where it stops scaling: big open worlds want sharp shadows a kilometre away. That is the next video, virtual shadow maps.

```cpp
// depth clamp ("pancaking") in the depth pass vertex shader
gl_Position = lightSpace * worldPos;
gl_Position.z = max(gl_Position.z, -gl_Position.w);  // never in front of the near plane
```

## Recap

- Perspective aliasing: the screen needs texels in proportion to 1/distance.
- Practical split: mix uniform and log with λ.
- Fit a bounding sphere per slice, then snap to texels.
- Pick the cascade by view depth; blend or dither at the seams.
- Cull per cascade and update far cascades less often.

## Shot list and further reading

- Debug view tinting each cascade a different colour, on a long road.
- The same scene with one map and with four, same total memory.
- Camera rotating on the spot with tight-box fitting, then sphere fitting.
- A slow walk across a split with and without the blend band.
- Screen recording of this page's demo for the split scheme section.
- Zhang et al., Parallel-Split Shadow Maps (2006).
- Microsoft, Cascaded Shadow Maps (DirectX documentation).
- Valient, Stable Rendering of Cascaded Shadow Maps, ShaderX6.
