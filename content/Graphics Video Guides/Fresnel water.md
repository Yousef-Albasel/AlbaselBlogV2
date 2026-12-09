---
title: "Fresnel water"
date: "2026-12-09"
category: "Computer Graphics"
description: "The Fresnel effect decides how much of the sky a surface reflects at each angle. In the pond it's one line of code, and everything else in the shader is built around it."
order: 3
image: "/images/guides/water.png"
---

# Why water is a mirror from the side and clear from above

The Fresnel effect decides how much of the sky a surface reflects at each angle. In the pond it's one line of code, and everything else in the shader is built around it.

**Length:** 12 to 16 minutes, 8 milestones · **Audience:** Has written a basic lit shader · **Files:** water.shader environment/FarmState.h ( Pond::Basin ) Renderer.cpp

> Hook, 0:00 to 1:00. Drag the view angle from high to low: looking down you see the pond floor, close to the water you see only sky. Open with the same two angles on a real pond filmed on a phone, then this. Say: "This is the Fresnel effect, the single most important thing that makes water look like water. It's one line of code. Let's build the whole pond around it." The shader is the game's water code, traced against the same basin shape.

[Open the interactive version of this guide](/guides/water.html), with every slider and demo live.

## What the water shader reads and how it decides each pixel

![Fresnel sits in the middle of everything: it decides the colour mix and, in milestone 7, the transparency too.](/images/guides/water-fig1.png)

*Fresnel sits in the middle of everything: it decides the colour mix and, in milestone 7, the transparency too.*

## The physics in two minutes

*Milestone 1, about 2:00*

- When light meets a surface, part of it reflects and part passes in. How much reflects depends on the angle.
- Looking straight down at water, about 2% reflects. That's the `0.02` in the code.
- At grazing angles it reaches nearly 100%.
- It isn't just water: a table, a phone screen and a road in the distance all do it.

For curious viewers: the 2% comes from the refractive index. `F0 = ((n1 - n2) / (n1 + n2))²` with air 1.0 and water 1.33 gives 0.02.

Drag the angle. The width of each line shows how much light goes that way.

## Schlick's approximation, the one line

*Milestone 2, about 2:00*

The real equations are long. Schlick's version is close enough and costs one power.

- `dot(N, V)` is the cosine of the angle between the surface normal and the direction to the eye.
- Looking straight down it's 1, so the bracket is 0 and the result is 0.02.
- At a grazing angle it's near 0, so the result is near 1.
- The fifth power keeps it low for most angles and makes it climb only near the edge.

Visual: switch the demo to "Fresnel" view. Dark near the camera, white toward the far bank.

```cpp
float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
//              F0   + (1 - F0) * (1 - cos θ)^5
```

## What the water reflects: the sky gradient

*Milestone 3, about 1:30*

There's no reflection pass. The pond reflects the sky's own two colours, which is enough for a small pond.

- `reflect(-V, N)` is the direction the eye sees after bouncing off the surface.
- `R.y` near 0 looks at the horizon, near 1 straight up. `sqrt` pushes the mix toward the zenith sooner, which reads better.
- These are the same values the sky shader uses, so the pond turns orange at sunset with no extra work. Switch the demo between Day and Sunset.
- What you lose: trees and houses don't appear in it. Say so, and mention planar or screen-space reflections as a next step.

```glsl
vec3 R = reflect(-V, N);  // mirror the view ray
vec3 sky = mix(skyHorizon, skyZenith, sqrt(clamp(R.y, 0.0, 1.0)));
```

## Waves without moving a vertex

*Milestone 4, about 3:00*

The pond is a flat disc. The ripples live only in the normal: five sine waves with different directions, sizes and speeds. The shader adds up their slopes and builds a normal from them.

- One wave's height is `amp * sin(dot(d, p) * freq + t)`. Its slope is the derivative, `d * freq * amp * cos(...)`. That's the only calculus in the video.
- A height field `h(x, z)` has the normal `(-dh/dx, 1, -dh/dz)`, normalised.
- Frequencies 0.9 to 5.9 and amplitudes 0.04 down to 0.006: gentle swells plus fine ripples, in directions chosen so no pattern repeats visibly.
- Fine waves are tiny in height but steep in slope, which is why they matter so much for the look. The lower graph shows it.

```glsl
vec3 WaterNormal(vec2 p) {
    vec2 slope = vec2(0.0);
    for (int i = 0; i < count; ++i) {
        vec2 d = normalize(dirs[i]);
        slope += d * freq[i] * amp[i] * cos(dot(d, p) * freq[i] + time * speed[i]);
    }
    return normalize(vec3(-slope.x, 1.0, -slope.y));
}
```

## The water body, and depth without a depth buffer

*Milestone 5, about 2:00*

Where Fresnel is low you look into the water. Its colour depends on depth: greener and clearer in the shallows, dark teal in the middle.

The shader doesn't read a depth texture. It computes the ground height under each pixel itself, using the same basin formula the C++ side uses in `Pond::Basin`.

- The water mesh is a disc bigger than the pond. The shader trims it to the real shoreline by discarding pixels where the ground is above the water.
- Sharing one formula between C++ and GLSL means no extra pass, and the shoreline is exact to the pixel.

```glsl
float GroundHeight(vec2 xz) {
    float t = clamp((pondRadius + pondBank - length(xz - pondCenter.xz))
                    / (pondBank * 1.5), 0.0, 1.0);
    return -pondDepth * t * t * (3.0 - 2.0 * t);  // smoothstep bowl
}
float depth = waterLevel - GroundHeight(fragPos.xz);
if (depth <= 0.0) discard;
vec3 body = mix(shallow, deep, clamp(depth / 0.9, 0.0, 1.0));
```

## Put it together, then add what sells it

*Milestone 6, about 2:00*

1. **The heart:** mix the body and the sky by Fresnel.
1. **Sun glint:** a very sharp highlight where the reflected ray points at the sun, broken into sparkles by the ripples. Shadowed water doesn't glint.
1. **Lanterns at night:** a warm sheen that's stronger where Fresnel is high, so lanterns stretch across the pond. Switch the demo to Night.
1. **Shoreline:** a faint lighter band where the depth is nearly zero.

> Visual: build the final shot layer by layer with the toggles in the demo.

```glsl
vec3 color = mix(body, sky, fresnel);
color += lamp * (0.12 + 0.5 * fresnel);
color += lightColor * pow(max(dot(R, L), 0.0), 220.0) * 2.5 * shadow;
float shore = 1.0 - smoothstep(0.0, 0.08, depth);
color = mix(color, vec3(0.75, 0.78, 0.72) * (ambientColor + lightColor * 0.5), shore * 0.35);
```

## Transparency follows Fresnel too

*Milestone 7, about 1:30*

`Renderer.cpp` draws the water last and blends it over the pond floor. Its alpha uses both depth and Fresnel. `max(alpha, fresnel)` is the same physics again: at a grazing angle you can't see the bottom, because almost all the light is reflected.

> Visual: a villager wading in the shallows, visible through clear water, then the camera drops low and the water turns to a mirror.

```cpp
float alpha = mix(0.55, 0.92, clamp(depth * 1.6, 0.0, 1.0)); // deeper: less see-through
alpha = max(alpha, fresnel);                                  // grazing: a mirror
alpha *= smoothstep(0.0, 0.05, depth);                        // soft fade at the edge
```

## The same curve elsewhere: rim light

*Milestone 8, about 1:00*

The shape `pow(1 - dot(N, V), n)` shows up again on models in `model.shader`: edges turned away from the camera get a soft light. Close by saying that in physically based rendering Schlick's Fresnel is part of every material, not only water.

```glsl
vec3 viewDir = normalize(viewPos - fragPos);
float rim = 1.0 - max(dot(viewDir, norm), 0.0);
rim = pow(rim, 3.0) * 0.15 * max(lightColor.g, 0.25);
result += vec3(rim);
```

## Recap

- Fresnel: more reflection at grazing angles. Schlick: F0 + (1 - F0)(1 - cos θ)⁵.
- Reflect the sky gradient; no reflection pass.
- Ripples live only in the normal, from summed sine slopes.
- Depth from the basin formula, for colour, trimming and alpha.
- mix(body, sky, fresnel), then glint, lanterns and shoreline.

## Shot list and further reading

- A real pond or puddle filmed from above and from low down.
- Debug views in the game: Fresnel as grey, normals as colour, depth as colour.
- Toggles for each wave, the glint, the lantern sheen and the shoreline.
- The real against Schlick graph, recorded from this page.
- A low camera at water level at sunset, the best Fresnel shot.
- A night shot with lanterns around the pond.
