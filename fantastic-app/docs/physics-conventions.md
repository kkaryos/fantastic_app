# Physics conventions

Internal distance is metre, time is second, angle is radian, wavelength is Å, energy is meV and wavevector is Å⁻¹.

For sample scattering angles α and φ:

```text
u_f = (cosφ sinα, sinφ, cosφ cosα)
k_i = (0,0,2π/λ_i)
k_f = (2π/λ_f) u_f
Q = k_i - k_f
ΔE = 81.8042/λ_i² - 81.8042/λ_f²
```

The analyser-to-detector direction is excluded from the sample Q calculation. Bragg selection uses `λf=2d sin(A5)` for first order and requires `λf≤2d`. A fixed analyser reflection changes direction without changing neutron energy.

TOF reconstruction uses actual piecewise path lengths when event histories exist. Histogram-only school reduction follows the documented notebook approximation:

```text
Li = 0.5 + 35 + 1.5 = 37 m
Lf = d_sample_analyser + detector_arm / sin(2A5)
t0 = pulse_length/2 + moderator_tau*(moderator_n+1)/moderator_n
ti = t_detector - t0 - Lf*λf/3956.0346
λi = 3956.0346*ti/Li
```

The source emission time is a distribution. The school `t0` is an estimate used by the checked-in reducer, not an exact event timestamp.

Recorded histogram replay sums only complete saved bins whose edges lie within the selected interval. Intensities are McStas weighted values and are not divided by Ncount or by recorded event count. Independent stored errors combine in quadrature.

## Interactive display controls

The Explore Q–E panel uses its own positive, ordered incident wavelength interval; changing it recalculates nominal kinematic loci without changing the source distribution or claiming new measured intensity. The source-frequency control changes the synthetic pulse period and pulse-train spacing. It does not retime an archived histogram or silently modify the PSC, AOC or BC rotation frequencies. Neutron colour is a continuous violet-to-red display mapping over the active wavelength band and does not represent visible-light emission.

## Analytic planning views

The Q–E planner evaluates the 30 nominal analyser centre directions for the research preset at independently selected 0° and +40° rail offsets. It uses the actual three-dimensional angle between incident and sample-scattered wavevectors. It does not calculate analyser shadowing, detailed gaps, flux, resolution or measured intensity. The manuscript's approximately 60° effective coverage per setting remains a separately labelled design statement because per-channel acceptance polygons were not found.

PSC timing uses `Δt[μs] = 10^6 θ/(360 f)` and the displayed wavelength estimate uses `Δλ/λ ≈ Δt/(252.78 L λ)`. Slit opening uses the manuscript's HWHM convention. These predictions are intentionally kept separate from the embedded manuscript simulation figures and from archived McCode histograms.

The source lab retains absolute arrival time `t_arrival=t_emission+1000 L λ/3956.0346` in milliseconds. Its frame number and modulo time are derived views using the chosen station period. The time–distance chapter defines chopper phase as the beginning of a periodic opening window; a representative analytic ray stops at its first closed gate. Neither modulo time nor the analytic gate test replaces a run's absolute McStas TOF.
