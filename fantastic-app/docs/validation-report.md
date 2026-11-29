# Validation report

The automated suite covers existing coordinate, Bragg, TOF, Q, event-engine, geometry and camera tests plus:

- separation of research and school presets;
- paper HOPG value `d=3.355 Å`, `λf=4.2 Å`;
- per-run `mccode.sim` metadata;
- strict three-block `array_2d(2,1000)` parsing;
- 20–45 ms / 25 μs bin centres in archived monitor data;
- discovery of complete 30-channel / 60-tube archives;
- exact complete-bin replay integration;
- rejection of paths outside approved roots.
- exact Q–energy ROI contributor records and quadrature uncertainties;
- independent saved-run TOF comparisons and parameter differences;
- 0°/+40° research central-ray coverage with 3D scattering angles;
- manuscript PSC timing, divergence-slit and focusing equations.
- absolute wavelength-dependent source arrivals, pulse-frame decomposition and periodic chopper gate decisions;
- exact McStas mid-dimension ellipse construction and bounded deterministic 14-section tolerance examples;
- stored detector-centre geometry, dataset classification and per-meV powder arrays.
- monitor-registry header/size inspection and synthetic plus archived skewed-peak fits.
- flat 70 × 30 mm analyser geometry and rotating per-channel wavelength selection;
- continuous wavelength rainbow endpoints and distinct intermediate hues;
- editable source-frequency pulse spacing and flat-bank pulse acceptance.

Historical full-data verification: **50 tests, 49 passed, 0 failed, 1 environment skip**. `npm run build` also completed successfully. This run used archived sample outputs that are not included in the repository. Archive integration cases are opt-in with `FANTASTIC_ARCHIVE_TESTS=1`; the default app and test run need no simulation data.

Browser rendering still requires a normal Firefox or Chromium session. The sandbox can prohibit local socket binding, in which case the existing server smoke test is reported as skipped.
