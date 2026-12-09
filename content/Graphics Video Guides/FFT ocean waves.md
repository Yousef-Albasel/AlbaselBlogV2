---
title: "FFT ocean waves"
date: "2026-12-09"
category: "Computer Graphics"
description: "Real seas are the sum of countless waves with different lengths, directions and speeds. Tessendorf's method draws their sizes from an ocean spectrum, moves each one at the speed physics gives it, and adds them all up..."
order: 15
image: "/images/guides/fft-ocean.png"
---

# FFT oceans: thousands of waves for the price of one transform

Real seas are the sum of countless waves with different lengths, directions and speeds. Tessendorf's method draws their sizes from an ocean spectrum, moves each one at the speed physics gives it, and adds them all up with an inverse fast Fourier transform. This demo runs a real 64 by 64 FFT in your browser.

**Length:** 17 to 20 minutes, 6 milestones · **Audience:** Knows what a sine wave and a complex number are · **Builds on:** The Fresnel water video, Fourier series intuition

> Hook, 0:00 to 1:00. A patch of sea moving in a way no hand-placed sine waves manage: groups of waves build and fade, and steep crests lean forward. Raise the wind and the swell grows. Say: "Every film ocean since Titanic starts from this idea, and it runs in a browser tab."

[Open the interactive version of this guide](/guides/fft-ocean.html), with every slider and demo live.

## One frame of an FFT ocean

The spectrum is generated once. Every frame only advances phases and runs the inverse transforms.

![On a GPU each inverse FFT of a 256² grid takes a fraction of a millisecond in a compute shader.](/images/guides/fft-ocean-fig1.png)

*On a GPU each inverse FFT of a 256² grid takes a fraction of a millisecond in a compute shader.*

## Start from a sum of waves

*Milestone 1, about 2:30*

The Fresnel water video summed five sine waves. Real seas need thousands, each with its own direction, wavelength, height and phase. Summing them directly per vertex is too slow. Two insights fix that: physics tells us which waves to use and how fast they move, and the FFT adds them all up in N log N time.

## An ocean spectrum says how big each wave is

*Milestone 2, about 3:00*

Oceanographers measured how wave energy depends on wavelength and wind. Tessendorf (2001) used the Phillips spectrum: energy grows with wind speed, peaks at a wavelength set by it (L = V² / g), and is strongest along the wind direction. Multiply its square root by Gaussian random numbers and you have one random sea.

The inset in the demo is this spectrum: the centre is long waves, the edges short ones. Turn the wind: it rotates.

```glsl
float phillips(vec2 k, vec2 windDir, float V) {
    float kl = length(k); if (kl < 1e-4) return 0.0;
    float L = V * V / 9.81;
    float kw = dot(k / kl, windDir);
    return A * exp(-1.0 / (kl * L * kl * L)) / pow(kl, 4.0) * kw * kw;
}
// h0(k) = (xi_r + i xi_i) / sqrt(2) * sqrt(phillips(k))
```

## Each wave moves at its own speed

*Milestone 3, about 2:00*

In deep water a wave of wavenumber k travels with angular frequency ω = √(g k): long waves are faster. Each frame, rotate each complex amplitude by ωt. Pairing k with −k keeps the result real. That mix of speeds is what makes wave groups form and fade, which hand-made sine sums miss.

```cpp
// per frequency, each frame
float w = sqrt(9.81 * length(k));
complex h = h0[k] * cexp(i * w * t) + conj(h0[-k]) * cexp(-i * w * t);
```

## The inverse FFT adds them all up

*Milestone 4, about 3:00*

The height at every grid point is the sum over all waves of h(k,t)·e^(ik·x). That is exactly an inverse discrete Fourier transform. The FFT computes all N² points in N² log N operations instead of N⁴: for 256², about half a million operations instead of four billion.

Do rows, then columns, with the radix-2 butterfly. On the GPU it is a few compute passes with a ping-pong buffer.

```cpp
// one radix-2 pass (iterative, in place) over a row of N complex values
for (int len = 2; len <= N; len <<= 1) {
    float ang = 2.0 * PI / len;                    // + for inverse
    for (int i = 0; i < N; i += len)
        for (int j = 0; j < len / 2; ++j) {
            complex w = cexp(i * ang * j);
            complex u = a[i + j], v = a[i + j + len / 2] * w;
            a[i + j] = u + v; a[i + j + len / 2] = u - v;
        }
}
```

## Choppy waves: move points sideways

*Milestone 5, about 2:00*

Pure height fields give round, sine-like crests. Real crests are sharp and troughs are wide. Tessendorf's fix: also displace each point horizontally by −i k/|k| × h, another pair of FFTs. Points crowd together at crests and spread out in troughs. Push choppiness in the demo. Too much and the surface folds through itself: the Jacobian of the displacement goes negative, which is also a good place to spawn foam.

```cpp
complex dx = -i * (k.x / length(k)) * h;   // inverse FFT -> displacement x
complex dz = -i * (k.y / length(k)) * h;
vec3 pos = vec3(x + lambda * Dx, H, z + lambda * Dz);
float J = (1.0 + lambda * dDx_dx) * (1.0 + lambda * dDz_dz) - lambda * lambda * dDx_dz * dDz_dx;
float foam = saturate(-J + bias);
```

## Normals, tiling and cascades

*Milestone 6, about 2:00*

- Slopes come from more FFTs of i k × h, or finite differences of the height map, then the normal feeds the same Fresnel shading as our pond.
- The result tiles seamlessly, so one patch covers the whole sea. Tiling shows from above; fix it with two or three cascades of different patch sizes added together (as in Sea of Thieves and Atlas).
- Far away, fade the geometry and keep only the normal map.

## Recap

- A sea is a sum of many waves.
- The Phillips spectrum gives each wave its size from the wind.
- ω = √(gk): each wave advances at its own speed.
- An inverse FFT adds all waves at all points at once.
- Horizontal displacement makes choppy crests; cascades hide tiling.

## Shot list and further reading

- Real ocean footage from a boat.
- The demo at low and high wind.
- Choppiness pushed until the surface folds.
- A tiled patch from above, then with two cascades.
- Tessendorf, Simulating Ocean Water (SIGGRAPH course notes, 2001).
- Horvath, Empirical Directional Wave Spectra for Computer Graphics (DigiPro 2015).
- Flügge, Realtime GPGPU FFT Ocean Water Simulation (2017).
