---
title: "Day and night sky"
date: "2026-12-09"
category: "Computer Graphics"
description: "The whole sky is one fullscreen shader, and every surface in the world reads the same few values from the game clock. That shared source is why dusk looks right everywhere at once."
order: 2
image: "/images/guides/sky.png"
---

# One clock, one sky: a day and night cycle with no textures

The whole sky is one fullscreen shader, and every surface in the world reads the same few values from the game clock. That shared source is why dusk looks right everywhere at once.

**Length:** 16 to 20 minutes, 9 milestones · **Audience:** Knows what a fragment shader is · **Files:** sky.shader environment/Sky.cpp scene/Scene.cpp Renderer.cpp and the shared lighting block

> Hook, 0:00 to 1:00. This is the game's sky shader running in your browser, with a flat field and one lantern added so you can see the world follow the sky. Play the day for the timelapse. Say: "There's no skybox here, no texture, no HDRI. The whole sky is one shader, and the whole world takes its colours from one clock." The sun path and the night and midday colours here are stand-ins; dawn and dusk use the game's keyframe values.

[Open the interactive version of this guide](/guides/sky.html), with every slider and demo live.

## The architecture: one clock drives everything

![Every colour you see at dusk traces back to the clock through one of these arrows.](/images/guides/sky-fig1.png)

*Every colour you see at dusk traces back to the clock through one of these arrows.*

## Draw the sky as one fullscreen pass, per pixel ray

*Milestone 2, about 2:00*

The sky is a quad covering the screen. For each pixel the shader undoes the projection and the view to get the world direction the camera looks through that pixel. From then on, every part of the sky is a function of that one direction.

- Setting `w = 0` makes it a direction, so the camera's position doesn't apply. The sky stays infinitely far away however far you walk.
- `Sky.cpp` saves the GL state, turns depth writes off, draws and restores, so the sky never hides the world.

Tick "Ray direction as colour" in the demo. That debug view makes the idea click instantly: right is red, up is green, toward you is blue.

![Undo projection, then rotate by the inverse view. Translation never touches a direction.](/images/guides/sky-fig2.png)

*Undo projection, then rotate by the inverse view. Translation never touches a direction.*

```glsl
vec2 ndc = v_UV * 2.0 - 1.0;
vec4 clipPos = vec4(ndc, 1.0, 1.0);
vec4 viewPos = invProjection * clipPos;    // back to view space
viewPos = vec4(viewPos.xy, -1.0, 0.0);     // a direction: w = 0
vec3 rayDir = normalize((invView * viewPos).xyz);
```

## Sky colours come from keyframes by hour

*Milestone 3, about 2:30*

The sky has two colours that change through the day, zenith (straight up) and horizon. `SkyColorsAt` in `Scene.cpp` stores them at key hours and blends linearly between the two keys around the current time: night, dawn, day, dusk, night. Hour 24 repeats hour 0, so midnight wraps.

Why keyframes and not a physical scattering model: full art control, a few numbers to tune, and for a cozy game the mood matters more than physical accuracy.

The shader then builds a three-band gradient: horizon up to a mid colour at 30 degrees, mid up to zenith, and a slightly darker band below the horizon.

```glsl
// simplified from SkyColorsAt in Scene.cpp
{ 6.5f, {0.28f, 0.40f, 0.70f}, {0.98f, 0.62f, 0.38f}, 0}, // dawn: orange horizon
{18.2f, {0.22f, 0.25f, 0.52f}, {0.98f, 0.48f, 0.28f}, 0}, // dusk
// shader: three-band gradient
vec3 skyMid = mix(u_Horizon, u_Zenith, 0.6);
if (y > 0.3)      skyColor = mix(skyMid, u_Zenith, clamp((y - 0.3) / 0.7, 0.0, 1.0));
else if (y > 0.0) skyColor = mix(u_Horizon, skyMid, y / 0.3);
else              skyColor = mix(u_Horizon, u_Horizon * 0.9, clamp(-y * 2.0, 0.0, 1.0));
```

## A sun made of powers of one dot product

*Milestone 4, about 2:00*

`dot(rayDir, sunDir)` is 1 looking straight at the sun and falls away around it. Raising it to a power tightens the falloff. Four powers stacked give a wide warm halo, a mid glow, an inner glow and a sharp disc. A fifth, low power (4) warms the whole side of the sky near the sun.

Everything sun related is multiplied by `sunVisible`, which fades as the sun drops below the horizon so no glow shines through the ground at night.

> Visual: build the sun one layer at a time with the graph on screen.

```glsl
float sunDot = max(dot(rayDir, sunDir), 0.0);
float sunVisible = smoothstep(-0.12, 0.05, sunDir.y);
skyColor += (vec3(1.0, 0.8, 0.5)  * pow(sunDot, 16.0)   * 0.2 +  // halo
             vec3(1.0, 0.9, 0.6)  * pow(sunDot, 64.0)   * 0.4 +  // mid glow
             vec3(1.0, 0.95, 0.8) * pow(sunDot, 256.0)  * 0.8 +  // inner glow
             vec3(1.0, 1.0, 0.95) * pow(sunDot, 2048.0) * 3.0)   // disc
            * sunVisible;
```

## Horizon glow and painted god rays

*Milestone 5, about 1:30*

**Horizon band.** `1 - |y|` is 1 at the horizon; a power of 12 turns it into a thin bright band. It turns warm on the sun's side and dims at night.

**God rays.** Noise sampled by the angle around the vertical axis gives radial streaks, and `pow(sunDot, 8)` keeps them near the sun. Be honest on camera: these aren't volumetric light shafts, they're painted. Toggle both in the demo at dusk.

```glsl
float horizonGlow = pow(1.0 - abs(y), 12.0);
vec3 horizonColor = mix(u_Horizon, vec3(1.0, 0.85, 0.6), sunDot * 0.5 * sunVisible);
skyColor += horizonColor * horizonGlow * 0.2 * (1.0 - 0.7 * u_Night);

float rayAngle = atan(rayDir.x, rayDir.z);
float rayNoise = fbm(vec3(rayAngle * 8.0, y * 4.0 + time * 0.02, time * 0.01));
float godRays  = pow(sunDot, 8.0) * rayNoise * 0.15 * smoothstep(0.0, 0.3, y);
```

## Clouds on a plane that isn't there

*Milestone 6, about 2:30*

1. Value noise, then fbm: four octaves, each twice as fine and half as strong. Show them adding up.
1. Project the ray onto an imaginary flat cloud layer. Dividing by `y` stretches clouds toward the horizon, which gives perspective for free; the `+ 0.1` stops it blowing up at the horizon.
1. Two layers, high wispy cirrus and lower puffy cumulus, each cut by a coverage threshold with `smoothstep(threshold, 1.0, noise)`.
1. Clouds take the time of day: lit by the sun, tinted by the horizon colour at dawn and dusk, darkened at night.

```glsl
vec2 cloudUV = rayDir.xz / (rayDir.y + 0.1) * cloudHeight;
float cumulusNoise = fbm(vec3(cloudUV * 0.3 + time * 0.005, 0.0));
float cumulusMask  = smoothstep(cumulus, 1.0, cumulusNoise * 1.1);
cloudColor = mix(cloudColor, cloudColor * u_Horizon * 1.4, 0.35)
           * mix(1.0, 0.18, u_Night);
```

## Stars from a hash

*Milestone 7, about 1:00*

Cut the sky into tiny cells by direction, hash each cell, and light the rare ones: 0.9975 means one cell in 400 is a star. They fade near the horizon, where the air is thicker, and because they're tied to directions they never move as you walk. Set the demo to night and turn the stars on and off.

```glsl
vec3 cell  = floor(rayDir * 260.0);
float star = step(0.9975, hash(dot(cell, vec3(1.0, 57.0, 113.0))));
skyColor  += vec3(0.9, 0.92, 1.0) * star * u_Night * smoothstep(0.05, 0.3, y);
```

## Make the world agree with the sky

*Milestone 8, about 3:00*

This is what separates a nice sky from a day and night cycle.

- **Fog is the horizon colour.** Distant fields fade into exactly the sky behind them at every hour. Tick "Fog stuck at day blue" at dusk to see how wrong it looks otherwise.
- **Hemisphere ambient.** Shadows aren't black: up-facing surfaces get the sky colour, down-facing ones get light bounced from the ground. Both change with the hour.
- **Smooth transitions.** `Scene.cpp` blends day and night lighting with `t * t * (3 - 2t)`, so dawn and dusk never snap.
- **The sun direction drives the shadows** (the shadow mapping video) and **the sky colours reach the pond** (the Fresnel video).

```glsl
vec3 ApplyFog(vec3 color, vec3 worldPos) {
    float d = max(length(worldPos - viewPos) - 35.0, 0.0) * fogDensity;
    return mix(color, fogColor, 1.0 - exp(-d * d));   // fogColor = horizon
}
vec3 HemisphereAmbient(vec3 normal) {
    return mix(groundAmbient, ambientColor, clamp(normal.y * 0.5 + 0.5, 0.0, 1.0));
}
```

## Night: lanterns that pool warm light

*Milestone 9, about 2:30*

1. **Choose the lights.** At night `Renderer.cpp` takes the lanterns nearest the camera, up to the shader's 16, and uploads position, radius and colour.
1. **A soft pool.** The falloff reaches exactly zero at the radius, so there's no visible cut-off, and it wraps a little around surfaces.
1. **Glowing glass.** In `model.shader` only the pale parts of a lantern glow, and only at night.

```glsl
float x = dist / radius;
float falloff = (1.0 - x * x) * (1.0 - x * x);
float facing  = max(dot(normal, d / max(dist, 0.001)) * 0.7 + 0.3, 0.0);
sum += pointLightColor[i].rgb * falloff * facing;
// model.shader: lantern glass
float pale = smoothstep(0.55, 0.85, dot(baseColor, vec3(0.3, 0.5, 0.2)));
result += glow * nightGlow * (baseColor * 0.15 + vec3(1.0, 0.72, 0.42) * 0.9 * pale);
```

## Recap

- One clock, a few values, every shader reads them.
- A ray per pixel: gradient, sun glows, horizon band, god rays, clouds, stars.
- Fog is the horizon colour; ambient is sky above and ground below.
- Smooth blends at dawn and dusk.
- Nearest 16 lanterns with a windowed falloff.

## Shot list and further reading

- Debug time scale for the timelapse, from a camera that sees sky, pond and a lantern.
- Debug mode that outputs rayDir as colour.
- Layer toggles in the game's sky shader, matching the ones on this page.
- Live sliders for the cirrus and cumulus thresholds.
- The real keyframe table from SkyColorsAt as colour swatches.
- Split screen at sunset: fog following the horizon against fog fixed to blue.
