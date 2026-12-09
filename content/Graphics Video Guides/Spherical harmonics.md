---
title: "Spherical harmonics"
date: "2026-12-09"
category: "Computer Graphics"
description: "Diffuse lighting from an environment is very smooth, so it can be described with a few low-frequency patterns on a sphere. Nine of them, the first three bands of spherical harmonics, capture it to within a few percent."
order: 7
image: "/images/guides/spherical-harmonics.png"
---

# Spherical harmonics: a whole sky of light in nine numbers

Diffuse lighting from an environment is very smooth, so it can be described with a few low-frequency patterns on a sphere. Nine of them, the first three bands of spherical harmonics, capture it to within a few percent.

**Length:** 15 to 18 minutes, 6 milestones · **Audience:** Comfortable with dot products and normals; no calculus needed on screen · **Builds on:** Diffuse lighting, environment maps, a little Fourier intuition

> Hook, 0:00 to 1:00. Left, the environment as a panorama. Middle, a sphere lit only by nine colours. Right, the same sphere lit by adding up every direction of the environment. Say: "The middle one uses 27 floats. The right one used thousands of samples per pixel. Can you tell them apart?"

[Open the interactive version of this guide](/guides/spherical-harmonics.html), with every slider and demo live.

## Where spherical harmonics live in an engine

Projection happens offline or once per probe update. Shading costs nine multiply-adds per colour channel.

![The expensive part, projection, happens once. The per-pixel part is a short dot product.](/images/guides/spherical-harmonics-fig1.png)

*The expensive part, projection, happens once. The per-pixel part is a short dot product.*

## Diffuse light is blurry, so store it blurry

*Milestone 1, about 2:00*

The light a matte surface receives is the environment averaged over a hemisphere, weighted by the cosine of the angle. That averaging wipes out all fine detail: a bright window and a sunset become broad soft gradients. Show an environment map next to its diffuse convolution.

Anything that smooth can be described with a few smooth building blocks, like a sound made of a few low notes. On a sphere those building blocks are the spherical harmonics.

## The basis functions, band by band

*Milestone 2, about 3:00*

Band 0 is one constant. Band 1 is three linear functions of the direction: x, y and z. Band 2 is five quadratics. That is 1 + 3 + 5 = 9 functions. Show each as a sphere coloured positive and negative.

- L0 is the average light from everywhere.
- L1 says which direction is brighter, like a dipole.
- L2 captures things like "bright above and below, darker at the sides".

Use the bands slider in the demo: L0 alone is flat, L1 adds the main direction, L2 adds the shape.

```cpp
float Y[9];
Y[0] = 0.282095;
Y[1] = 0.488603 * n.y;  Y[2] = 0.488603 * n.z;  Y[3] = 0.488603 * n.x;
Y[4] = 1.092548 * n.x * n.y;  Y[5] = 1.092548 * n.y * n.z;
Y[6] = 0.315392 * (3.0 * n.z * n.z - 1.0);
Y[7] = 1.092548 * n.x * n.z;  Y[8] = 0.546274 * (n.x * n.x - n.y * n.y);
```

## Projecting an environment

*Milestone 3, about 2:30*

Each coefficient measures how much the environment looks like one basis function: multiply the light by the function and sum over all directions, weighting each cubemap texel by its solid angle.

Do it on the CPU, in a compute shader with a reduction, or as Monte Carlo with random directions. A tiny bright sun is best added analytically, as the demo does, or you need very many samples to find it.

```glsl
vec3 c[9] = {};
for (each texel with direction w, colour L, solid angle dw)
    for (int i = 0; i < 9; ++i)
        c[i] += L * Y_i(w) * dw;
```

## The cosine lobe is a free multiply

*Milestone 4, about 2:00*

Turning incoming light into diffuse irradiance means convolving with the clamped cosine. In SH space that convolution is just a multiply per band (Ramamoorthi and Hanrahan, 2001): π for band 0, 2π/3 for band 1, π/4 for band 2. That is also why nine numbers are enough: the cosine lobe has almost nothing above band 2, under 1% of its energy.

```cpp
const float A0 = 3.141593, A1 = 2.094395, A2 = 0.785398;
c[0] *= A0;
c[1] *= A1; c[2] *= A1; c[3] *= A1;
for (int i = 4; i < 9; ++i) c[i] *= A2;
```

## Evaluating it in a shader

*Milestone 5, about 1:30*

Per pixel: evaluate the nine basis functions at the normal, multiply by the coefficients and add. Divide by π for a Lambertian surface's outgoing light. That is the whole ambient term, with no texture reads.

```glsl
vec3 Irradiance(vec3 n, vec3 c[9]) {
    vec3 e = c[0] * 0.282095
           + c[1] * 0.488603 * n.y + c[2] * 0.488603 * n.z + c[3] * 0.488603 * n.x
           + c[4] * 1.092548 * n.x * n.y + c[5] * 1.092548 * n.y * n.z
           + c[6] * 0.315392 * (3.0 * n.z * n.z - 1.0)
           + c[7] * 1.092548 * n.x * n.z + c[8] * 0.546274 * (n.x * n.x - n.y * n.y);
    return max(e, 0.0);
}
vec3 diffuse = albedo * Irradiance(N, shCoeffs) / 3.141593;
```

## Where it breaks: ringing and hard light

*Milestone 6, about 2:00*

A tiny, very bright light, like a sun, has lots of high-frequency energy. Cutting it off at band 2 causes **ringing**: negative light on the side facing away. Push the sun strength up in the demo and look at the dark side of the middle sphere.

- Clamp the result at zero, as above.
- Window the coefficients (multiply higher bands by a factor below 1), trading sharpness for less ringing.
- Best: keep the sun as a separate directional light and put only the soft sky and bounce into SH.

Close with where SH shows up: light probes (next video), Unity's light probes, Half-Life 2's ambient cube cousin, precomputed radiance transfer.

## Recap

- Diffuse light is low frequency, so a few smooth basis functions describe it.
- Nine functions: bands 0, 1 and 2.
- Project by summing light × basis function × solid angle.
- Convolve with the cosine by scaling each band.
- Evaluate with nine multiply-adds; keep the sun out to avoid ringing.

## Shot list and further reading

- Each basis function on a rotating sphere.
- An HDR environment and its SH reconstruction side by side.
- This page's demo stepping bands 0, 1, 2.
- Ringing on the shadow side with a strong sun.
- Ramamoorthi, Hanrahan, An Efficient Representation for Irradiance Environment Maps (SIGGRAPH 2001).
- Sloan, Stupid Spherical Harmonics Tricks (GDC 2008).
- Green, Spherical Harmonic Lighting: The Gritty Details (2003).
