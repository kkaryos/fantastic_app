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
- flat 30 × 70 mm analyser geometry and rotating per-channel wavelength selection;
- continuous wavelength rainbow endpoints and distinct intermediate hues;
- editable source-frequency pulse spacing and flat-bank pulse acceptance.

- unchanged default detector hits, ΔE and |Q| for all nine neutron views;
- removed controls, plain loss explanations, disabled settings and non-overlapping 3D labels;
- curved analyser segments that meet, share one shape and reflect to the detector pair;
- the How it works values, and opening and leaving that tab;
- the help page and the Google verification file as served over HTTP.

Latest verification: **68 tests, 58 passed, 0 failed, 10 skipped**. The skipped cases require archived run files, which are not included in the repository; enable them with `FANTASTIC_ARCHIVE_TESTS=1` after adding compatible data under `fantastic-app/data/`. `npm run build` completed successfully without archive data.

Browser rendering still requires a normal Firefox or Chromium session. The sandbox can prohibit local socket binding, in which case the existing server smoke test is reported as skipped.
