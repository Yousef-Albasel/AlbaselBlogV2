---
title: "Stable shadow mapping"
date: "2026-12-09"
category: "Computer Graphics"
description: "A shadow map that follows the camera resamples every edge each frame. Moving it only in whole texels, measured in the sun's own space, makes the edges hold perfectly still."
order: 1
image: "/images/guides/shadows.png"
---

# Why your shadows shimmer, and the two lines that fix it

A shadow map that follows the camera resamples every edge each frame. Moving it only in whole texels, measured in the sun's own space, makes the edges hold perfectly still.

**Length:** 14 to 18 minutes, 8 milestones · **Audience:** Has done a basic shadow map tutorial and seen the artifacts · **Files:** render/ShadowMap.cpp Renderer.cpp depth.shader and SunShadow() in every lit shader

> Hook, 0:00 to 1:00. Both panels show the same tree shadow and the same camera. Left: the shadow box follows the camera smoothly, so the grid slides under the shape and the edge cells flicker. Right: the box moves in whole texels, so the blocky edge is the same picture every frame, just carried along. Say: "Every shadow tutorial gets you to the left side. Almost none get you to the right. The fix is two lines, but you need to know why it works."

[Open the interactive version of this guide](/guides/shadows.html), with every slider and demo live.

## Where the shadow map lives in a frame

![The matrix that places the box is used twice: once to draw depth from the sun, once to look up that depth when shading. If those two disagree by even a texel, shadows break.](/images/guides/shadows-fig1.png)

*The matrix that places the box is used twice: once to draw depth from the sun, once to look up that depth when shading. If those two disagree by even a texel, shadows break.*

## Shadow mapping in 90 seconds

*Milestone 1, about 1:30*

Get everyone on the same page fast, without re-teaching the basics.

1. Render the scene from the sun into a depth-only texture, the shadow map.
1. When shading a pixel, move it into the sun's view and compare its depth with what the sun saw there.
1. If it is deeper than the stored value, something is in front of it, so it is in shadow.

Show the game's depth pass state. Colour writes are off, so the pass only fills the depth buffer, and polygon offset is already there (milestone 5 explains it).

> Visual: the shadow map texture as a grey image next to the game view.

```cpp
void ShadowMap::BeginDepthPass() const {
    glBindFramebuffer(GL_FRAMEBUFFER, framebuffer);
    glViewport(0, 0, size, size);
    glClear(GL_DEPTH_BUFFER_BIT);
    glEnable(GL_DEPTH_TEST);
    glColorMask(GL_FALSE, GL_FALSE, GL_FALSE, GL_FALSE); // depth only
    glEnable(GL_POLYGON_OFFSET_FILL);
    glPolygonOffset(2.0f, 4.0f);
}
```

## The sun is directional, so its camera is a box

*Milestone 2, about 1:30*

The sun is so far away that its rays are parallel. That calls for an orthographic projection: the shadow map covers a box in world space, not a frustum.

The box has a fixed width in world units and a fixed resolution in texels, so one texel always covers `2 * radius / size` world units. Say the real number for the game, for example "a 2048 map over 60 m is about 3 cm a texel".

Point out the guard on the up vector: when the sun is straight overhead, `lookAt` with up = (0, 1, 0) has no valid answer, so the game switches to (0, 0, 1).

![Everything inside the box gets the same number of texels per metre, wherever it is.](/images/guides/shadows-fig2.png)

*Everything inside the box gets the same number of texels per metre, wherever it is.*

```cpp
const glm::vec3 up = std::abs(sun.y) > .99f ? glm::vec3(0, 0, 1) : glm::vec3(0, 1, 0);
const glm::mat4 rotation = glm::lookAt(glm::vec3(0), -sun, up); // sun's view at the origin
const glm::mat4 projection = glm::ortho(left, right, bottom, top, near, far);
return projection * rotation;                                   // lightSpace
```

## Put the box mostly ahead of the camera

*Milestone 3, about 2:00*

A box over the whole world wastes resolution, so it follows the camera. The game centres it 0.6 of a radius ahead of the player, where shadows are actually seen. Nothing behind the camera is visible, so that space goes to what is in front.

- The forward vector is flattened onto the ground, so looking down doesn't pull the box under the terrain.
- Looking straight down leaves no horizontal direction, so it falls back to (0, 0, -1).

Turn the heading and the look-ahead in the drawing. The dashed wedge is roughly what the camera sees.

```cpp
const float radius = distance * .5f;
glm::vec3 forward(cameraFront.x, 0, cameraFront.z); // flatten
forward = glm::length(forward) > 1e-3f ? glm::normalize(forward) : glm::vec3(0, 0, -1);
// Most of the box lies ahead of the camera, where the shadows are seen.
const glm::vec3 focus = glm::vec3(cameraPos.x, 0, cameraPos.z) + forward * radius * .6f;
```

## The shimmer, and why snapping cures it

*Milestone 4, about 4:00, the heart of the video*

1. Every frame the box moves by some arbitrary fraction of a texel.
1. The shadow map is a grid. When the grid slides by half a texel, every edge is sampled at new points.
1. A cell whose centre sits near an edge flips between lit and shadowed from frame to frame. That flipping is the crawl.

The fix: only ever move the box in whole texel steps. Then the grid lines land on the same world positions every frame, and the blocky edge is identical, just carried along.

### Three things to stress

- **Snap in sun space, after the rotation.** The texel grid lives in the sun's view. Snapping world x and z doesn't line up with it, as the drawing on the right shows.
- **Only x and y.** Depth along the sun doesn't cause shimmer.
- **The box size must never change.** If the box were fitted tightly to the view each frame, the texel size would change and snapping couldn't help. A fixed radius plus snapping is the trade.

When the sun itself moves over the day, the rotation changes and shadows slide slowly. That's correct: it's the sun moving. Use it to tease the day and night video.

```cpp
glm::vec3 center = glm::vec3(rotation * glm::vec4(focus, 1)); // focus in sun space
const float texel = 2 * radius / std::max(size, 1);           // world units per texel
center.x = std::floor(center.x / texel) * texel;              // the fix
center.y = std::floor(center.y / texel) * texel;
const glm::mat4 projection = glm::ortho(
    center.x - radius, center.x + radius,
    center.y - radius, center.y + radius,
    -center.z - 250.0f, -center.z + 250.0f);
```

![Seen from above, the shadow map's texels are tilted to the sun. Round to this grid, not the world's.](/images/guides/shadows-fig3.png)

*Seen from above, the shadow map's texels are tilted to the sun. Round to this grid, not the world's.*

## Shadow acne and the three biases

*Milestone 5, about 3:00*

With stable shadows the next ugly thing is acne: stripes of self-shadowing on lit ground. Each shadow texel stores one depth for a patch of surface. On a slope, half of that patch is deeper than the stored value and shadows itself.

The game uses three layers of defence. Turn them on one at a time in the side view.

1. **Polygon offset** in the depth pass pushes stored depth back, more on steep slopes.
1. **Normal offset** moves the lookup point 6 cm along the surface normal before projecting.
1. **Slope-scaled bias** is 0.0003 for surfaces facing the sun and up to 0.0012 at grazing angles.

Then show too much bias: the villager's shadow detaches from their feet (peter-panning). That's why the numbers are small.

```glsl
// depth pass (C++)
glPolygonOffset(2.0f, 4.0f);
// SunShadow() (GLSL)
vec4 clip = lightSpace * vec4(worldPos + normal * 0.06, 1.0);
float facing = dot(normal, lightDir);
float bias = mix(0.0012, 0.0003, clamp(abs(facing), 0.0, 1.0));
```

## Soft edges for free with hardware PCF

*Milestone 6, about 2:00*

The shadow texture is a `sampler2DShadow` with linear filtering. The GPU compares the four nearest texels against your depth and blends the four answers. Nine of those taps give a soft edge cheaply.

- It returns "how lit", not a depth. Filtering the comparison results is what softens the edge. Averaging depths first and then comparing would be wrong.
- Grass uses one tap instead of nine. Thin blades don't show the difference, and there are thousands of them.

```glsl
uniform sampler2DShadow shadowMap;
vec2 texel = 1.0 / vec2(textureSize(shadowMap, 0));
float lit = 0.0;
for (int y = -1; y <= 1; ++y)
    for (int x = -1; x <= 1; ++x)
        lit += texture(shadowMap, vec3(p.xy + vec2(x, y) * texel, p.z - bias));
lit /= 9.0;
```

## Hide the edge of the box

*Milestone 7, about 1:30*

The box is finite. At its border the shadows would stop in a hard line. The game fades shadow strength to nothing over the outer 8% of the map, and distance fog covers the rest, so the border is never seen.

> Visual: fly the camera up until the border shows, with and without the fade.

```glsl
vec2 edge = min(p.xy, 1.0 - p.xy); // distance to the nearest border, 0..0.5
return mix(1.0, lit, smoothstep(0.0, 0.08, min(edge.x, edge.y)));
```

## Polish that makes it feel right

*Milestone 8, about 2:00*

1. **Lacy tree shadows.** The depth shader discards transparent leaf pixels, so leaf cards cast leaf shapes, not rectangles.
1. **Shadows sway with the trees.** The depth shader runs the same `WindSway()` as the model shader. Without it the tree moves and its shadow stays frozen. Toggle it in the drawing.
1. **Only nearby casters.** `Renderer.cpp` skips props outside the box in the depth pass.
1. **One cheap shader for every caster.** No lighting work per shadow texel.

```glsl
// depth.shader, fragment
if (hasTexture && texture(textureSampler, fragTexCoord).a < 0.5) discard;
// depth.shader, vertex: same function as model.shader
vec3 world = vec3(model * pos);
world += WindSway(pos.xyz, world);
```

## Recap

- An ortho box of fixed size follows the camera, 0.6 of a radius ahead.
- Snap the box to whole texels in sun space.
- Polygon offset, normal offset and slope bias against acne.
- Hardware PCF through sampler2DShadow , nine taps.
- Fade shadows out near the border of the box.

## Shot list and further reading

- Debug key that turns texel snapping off, for the before and after.
- Overlay that draws the shadow map texture in a corner.
- Top-down camera with the box outline drawn.
- Toggles for each bias, plus a "too much bias" preset.
- Slow pan over a tree shadow at golden hour, where long shadows show shimmer best.
- Screen recordings of the demos on this page for the diagram sections.
