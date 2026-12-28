# FANTASTIC — interactive 3D indirect-geometry TOF spectrometer

## Run privately over Tailscale with Docker

For a Docker deployment that uses Tailscale installed on the host, see [Private access with Docker and system Tailscale](docs/tailscale-docker.md). The app port is published on host loopback only, and the host's Tailscale Serve provides private tailnet access. Archived school data is mounted read-only.

A local, dependency-free WebGL2 application for neutron-scattering schools and presentations. It separates the manuscript research design, school McStas model, archived McCode runs and illustrative physics. It draws metric geometry, animates representative neutron histories, replays real stored detector histograms, and performs the school's nominal powder Q–ΔE reconstruction.

## Main workspaces

- **Explore instrument:** the primary experience. It opens on the All channels animation: numbered neutron balls leave the sample, cross the filters, reflect at each of the 30 analysers and hit both detector tubes. Six spaced channels run in each wave by default; choose one channel or all 30 at once. The full sweep covers all 60 tube routes. The channel strip and detector-hit counter track progress, with replay buttons for individual channels, waves and flight stages. Balls stay opaque in a persistent overlay with continuous trails; short steady yellow bands mark the impact position on both detector tubes in a channel when either tube receives a hit. Their flight continues through the sample, filter and analyser without presentation pauses. The instrument redraws only when its view, geometry or detector highlights change. The Pulse journey preset retains the guide-to-detector view. The scene also includes flat 30 × 70 mm HOPG plates, 60 detector tubes, dimensions and camera presets. The rotating-analyser mode gives individual channels 3.8, 4.2 or 5.0 Å final wavelengths and recalculates their Bragg angles, reflections and detector intercepts.
- **Open experiments:** discovers completed runs under the optional `fantastic-app/data/` folder, displays exact parameters and monitor headers, replays stored `I`, `I_err` and `N` bins, links detector selections to 3D, reduces archived powder intensity, drills Q–ΔE cells down to exact stored contributors, fits stored tunnelling peaks, and compares saved TOF spectra without rerunning McStas.
- **How it works:** explains indirect-geometry TOF spectroscopy in six steps, with a distance–time diagram driven by one energy-transfer slider. `src/ui/howItWorks.js` calculates every number from the research profile and the physics modules. It is an illustration, not recorded data.
- **Plan Q–E:** calculates nominal central-ray kinematics for the paper design at 0° and +40° bank settings. It exposes the 30 channel centres and keeps the paper's ~60° effective acceptance separate from the 120° mechanical arc.
- **From paper to instrument:** sixteen manuscript-linked chapters, bundled reference figures and a live PSC/AOC/BC time–distance model with selectable cascade, phases and physically stopped rejected rays.

The provenance documents are in [`docs/`](docs/). [`docs/implementation-status.md`](docs/implementation-status.md) lists remaining work.

## Run

Requires Node.js 20+ and a modern Firefox or Chromium browser with WebGL2 enabled.

From the workspace root:

```sh
npm run dev
```

No install step is needed. The same command also works inside `fantastic-app/`.

Open the printed URL, normally `http://localhost:5173`. Press `Ctrl+C` to stop the server. For a static deployment:

```sh
npm run build
# serve the dist/ directory with any static HTTP server
```

The renderer uses browser WebGL2 and native JavaScript modules. `npm run dev` also provides a read-only API on the same localhost origin. It scans only the optional `fantastic-app/data/` archive folder, canonicalizes each data path, and never executes notebooks or simulations. The app runs without archive data.

```sh
npm run test
```

The physics and scene tests run with Node's built-in test library. The server smoke test runs when localhost sockets are permitted. For browser interaction checks, open `http://localhost:5173/tests/browser-smoke.html`; it reports WebGL loading, chapter selection, component controls, playback, camera presets, and Q–E updates.

## Controls

- The **Pulse journey** preset shows travel across the guide, then holds a close view of the secondary flight. Stage buttons replay Guide, Sample, Filter, Analyser or Detector for the inspected neutron. The ball-size slider adjusts the screen diameter from 5 to 25 px (default 25 px, with a white outline on the inspected ball). Drag or scroll to take camera control while keeping staged slow motion. Nine camera presets include Pulse journey, full, top, side, front, secondary, analyser, detector and neutron follow views.
- Select a chapter or component. The inspector shows coordinates and dimensions. **Measure** lets you select two visible components; the distance appears over the 3D view and its three parts in the inspector.
- Use the instrument-layer switches to show or hide categories. The inspector can also hide or fade a selected component.
- **Parameters** changes the analyser channel, detector tube, incident and final wavelength, scattering process, analyser geometry, source frequency, free direction and length unit. A parameter that the selected simulation mode ignores is switched off and says why. **Reset to defaults** restores the research design; the camera and playback speed stay as they are.
- When neutrons do not reach a detector, a message above the 3D view gives the number and the reason. The wording lives in `src/ui/explain.js`. The sample rotation (A3) and vertical angle (φ) have no control in Explore instrument and stay at 0; the geometry is fixed to the profile. The physics functions for rotation, UB matrices, bank offset and TOF corrections remain in `src/physics/` with their tests.
- The bottom controls pause, step, restart and scrub the animation. A second Play/Pause button sits beside the illustration, including on narrow screens. Beside the illustration, a logarithmic speed slider, precise numeric entry and quick presets cover 0.001× to 2×; the selected speed is remembered in this browser. The new minimum is 50 times slower than the previous 0.05× limit. The pulse starts at 0.25× so its travel through the guide is easier to follow. Pulse journey allocates time to guide travel and uses one continuous physical time scale from the sample through the filter and analyser to the detector. Only the final detector hit or absorption briefly holds; its progress slider and step buttons use presentation time. Other views use uniform physical time. The clock always displays physical event time, and each ball retains its real path and wavelength-dependent velocity relationship. In Pulse journey, the selected history determines the loop; choose another neutron in the inspector to follow its complete journey. In All channels, the loop continues through every channel and both tubes, with illustrative emission offsets separating the waves. All channels uses the selected final wavelength, so equally colored outgoing balls have equal wavelengths. Its channel numbers identify their destinations. Animation work is suspended when the instrument leaves the viewport, another workspace is open, or the browser tab is hidden. Tablet and phone layouts wrap the controls and keep the instrument within the screen width.
- The Q–E plot has independent incident-wavelength minimum and maximum inputs and shows **nominal kinematic coverage** without mechanical shadowing or full acceptance modelling. Its event dots and histogram come from synthetic demonstration events or imported data; they are not measured S(Q,ω) intensity. A continuous violet-to-red rainbow maps shorter/faster to longer/slower wavelengths in rays, particles and analyser selection.

## Coordinate and physics conventions

The sample is `(0, 0, 0)` m. Global `+Y` is vertical, the incoming beam travels along `+Z`, and `+X` is horizontal transverse. The source is upstream at negative Z. Red, green and blue axes are X, Y and Z. All internal geometry is in metres; angles are in radians. Display units can switch between m, cm and mm.

For sample scattering angle `α` and vertical elevation `φ`:

```text
u_scattered = (cosφ sinα, sinφ, cosφ cosα)
k_i = (0, 0, 2π/λ_i)
k_f = (2π/λ_f) u_scattered
Q = k_i − k_f
ΔE = 81.8042(1/λ_i² − 1/λ_f²) meV
```

The analyser-to-detector reflected direction is **not** used to calculate sample Q. The crystal analyser selects `λ_f = 2d sin θ_B`. The manuscript research profile uses HOPG(002) `d = 3.355 Å`; the checked-in school model uses `d = 3.357 Å`. The event engine records an emission time and sums `distance/speed` for every actual straight segment; `speed = 3956.0346/λ` m/s. It then reconstructs incident energy by subtracting the pulse reference and broken secondary flight time from detector arrival time. The profile's pulse-reference and effective-`L₁` values (zero and the nominal length) are applied during reconstruction, not to the visual neutron speed.

Sample rotation about Y and UB-matrix conversion to H, K, L are available as tested functions in `src/physics/scattering.js` (`crystalQ`, `hklFromUB`). The interface does not expose them.

## Geometry provenance

| Item | Research design | Checked-in full-bank school model | Status |
|---|---:|---:|---|
| ICONE source station | HR, 50 Hz, 400 μs | `Source_pulsed` at 50 Hz | manuscript / school model |
| Source wavelength band | optimization 1–6 Å | sampled 2–4 Å default | manuscript / school model |
| Source → guide gap | 0.5 m | 0.5 m | manuscript / school model |
| Guide length | 35 m | 35 m | manuscript / school model |
| Guide exit → sample gap | 1.5 m | 1.5 m | manuscript / school model |
| Nominal axial source → sample | 37 m | 37 m | manuscript / school model |
| Guide mid-section aperture | 0.12 × 0.12 m | 0.12 × 0.12 m | manuscript / school model |
| Guide entrance/exit aperture | calculated from the ellipse focal parameters | calculated from imported McStas parameters | analytic McStas profile |
| Analyser channels and spacing | 30 at 0°, 4°, …, 116°; optional +40° setting | 30 at 0°, 4°, …, 116° | manuscript / school model |
| Sample → analyser radius | 0.868 m | 0.858 m | manuscript / school model |
| Selected final wavelength | 4.2 Å | 4.0 Å | manuscript / school model |
| HOPG lattice spacing | 3.355 Å | 3.357 Å | manuscript / school model |
| Analyser aperture / segmentation | 30 × 70 mm flat Explore plate; 3 × 7 optional focus grid | 30 × 70 mm, 11 × 11 | project-owner display specification / school model |
| Analyser mosaic | 30 arcmin | 30 arcmin | manuscript / school model |
| Detector arm dimension | nominal 0.500 m | 0.500 m vertical arm separation | manuscript / school model |
| Tube active length | 0.560 m | 0.5588 m | manuscript / school model |
| Sample radius / height | 10 / 20 mm | 10 / 20 mm default | proposed / school model |
| Filter | radius 0.534 m, Be/HOPG options | absent | manuscript / absent school model |
| Choppers | PSC 2.00 m, AOC 2.05 m, BC 19.00 m | absent | manuscript / absent school model |
| Collimator | radial 0.300–0.800 m plus conceptual detector blades | absent | manuscript / absent school model |

The bundled McStas snapshot preserves its source values (`analyser_width=70 mm`, `analyser_height=30 mm`); the app transposes those values for the requested 30 mm horizontal × 70 mm vertical display orientation.

The research profile and imported school-model parameters are included in [`src/config/fantasticGeometry.js`](src/config/fantasticGeometry.js) and [`src/config/mcstasSnapshot.js`](src/config/mcstasSnapshot.js). Original manuscript files, instrument source files, and notebooks are not needed to run the application. The earlier 20° reference remains a labelled legacy preset.

The checked-in full-bank detector coordinate chain places the detector arm vertically below each analyser, then rolls the tube frame so its active length is radial in the horizontal plane. The `0.500 m` parameter is arm separation, not central neutron flight length. At `λ_f = 4.0 Å`, the central reflected ray length is `0.500/sin(2θ_B) ≈ 0.5225 m`. At the brief's `λ_f = 4.2 Å`, it is `≈ 0.51225 m`. The brief's worked `1.368 m` final path and `1.452 ms` use a **nominal** 0.500 m analyser-to-detector *flight* distance; the McStas arm construction gives a slightly longer actual path. The live app always uses its configured geometry and computed hit position.

The McStas detector components are planar `Monitor_nD` surfaces. The rendered cylindrical tube shells convey their position and active length; the circular tube cross-section is illustrative. Synthetic hits use a configurable 0.25 mm inset inside a monitor surface, which does not claim a measured pixel position. No physical collimator or detector slit occurs in this full-bank file, so the collimation layer is empty by default.

The guide walls use the `Elliptic_guide_gravity` ellipse with `dimensionsAt="mid"` and the imported `linx`, `liny`, `loutx` and `louty` focal parameters. The scene derives every longitudinal X/Y aperture from those equations and shows the 14 manuscript study sections. Seeded ±0.2 mm perturbation calculations remain in the scientific core and tests; they are explanatory examples because the manuscript's original random realization was not supplied. The reported 0.701→0.684 brilliance-transfer result remains a cited scalar. Wall substrate thickness, mechanical housing and individual McStas bounce histories remain unavailable. The source emission centre is the existing reduction script's `404 μs` estimate; the actual McStas source samples an emission-time distribution from 0–4 ms. Synthetic events use an illustrative small spread about that centre.

## Filters, choppers and focusing

The bundled full-bank model has **no filter and no chopper**. Chapter 4 shows a separate teaching-beamline chopper example; its phase and slot illustrations do not gate full-bank events. Chapter 7 temporarily overlays the brief's reference filter radius and a smooth, explicitly illustrative transmission curve. With the reference profile active, a synthetic pulse can contain both transmitted and rejected filter events. Rejected histories stop at the filter.

The normal Explore view renders every analyser as one flat 30 × 70 mm HOPG plate. The wavelength-selection animation rotates each complete plate from the nominal 4.2 Å orientation to select 3.8, 4.2 or 5.0 Å before the rays arrive. The separate vertical-focusing chapter exposes a 3 × 7 segment comparison; in focused mode the segments follow one continuous curve, edge to edge (`src/physics/analyserShape.js`, the same shape for all 30 analysers), rays hit that drawn surface, and each segment receives its own reflection normal and the event engine checks Bragg deviation against the configured mosaic. The mechanical curvature stays fixed and is best focused near the 4.2 Å design point. The thin bank rails use the configured channel arc and detector active span, but remain schematic because engineering CAD was not supplied. This is a geometrical demonstration, not a replacement for the full McStas curved-monochromator scattering kernel or a claim of perfect point focus.

## Import updated McStas geometry

From the repository root:

```sh
npm run import:mcstas -- /absolute/path/to/updated.instr
# or: node fantastic-app/scripts/import-mcstas.mjs /absolute/path/to/updated.instr
npm run test
npm run build
```

The importer reads numeric `DEFINE INSTRUMENT` parameters, every analyser arm angle, and guide supermirror m from the `.instr` file, then regenerates `src/config/mcstasSnapshot.js`. Explicit imported angles take precedence over a uniform step. It requires the same component naming pattern as the checked-in full-bank file. Review `fantasticGeometry.js` when a new instrument changes component topology (extra filters, choppers, multiple analyser elevations, or a different detector coordinate chain). The current app does not silently infer absent components.

## Import neutron events

The **Import events** button accepts:

1. A trajectory JSON file with actual 3D points and timestamps:

```json
{"events":[{"id":"n1","channel":15,"tube":1,"lambdaI":3.0,"lambdaF":4.0,"points":[{"position":[0,0,-37],"time_s":0.0004},{"position":[0,0,0],"time_s":0.0285},{"position":[0.743,0,0.429],"time_s":0.0294},{"position":[0.874,-0.5,0.504],"time_s":0.0299}]}]}
```

2. A CSV with `tof_s`, `channel`, optional `tube`, `lambda_i_A`, `lambda_f_A`, and `events`. The existing `../reduce_powder.py` produces an appropriate reduced CSV from McCode tube files. Imported CSV bins are drawn as **reconstructed nominal central rays**; the instrument did not record their individual microscopic tracks. The histogram uses the recorded TOF and `events` count weight; the displayed central-ray animation is rebuilt from the configured geometry and labels its nominal arrival time separately. JSON trajectory files animate their supplied points and timestamps, calculate segment velocity from those timestamps, and calculate sample Q when a sample point is identified. Imports are limited to 500 entries, sampled across the file to retain channel coverage on a laptop.

## Tests and verification limits

`npm run test` covers coordinate transformations, 90°/180° scattering, sample rotations, analyser positions, Bragg angles/reflection, wavelength-energy-speed conversion, broken-path TOF, Q, event reconstruction, focusing acceptance, filter rejection, research Q–E bank settings, PSC/slit performance equations, finite 3D mesh geometry, strict monitor parsing, archived replay sums, ROI contributors, run comparisons and camera projections. The local browser checks live in `tests/browser-smoke.html`.

In restricted workspaces that prohibit listening on localhost, the server smoke test reports a skip; it runs normally on a local machine. Some sandboxed Firefox installations also refuse to start a headless browser. Those environment limits do not change the static build or the physics tests, but a normal local browser should be used before a conference presentation.

## Project map

```text
src/config/          geometry profiles and imported McStas snapshot
src/physics/         vectors, Bragg reflection, scattering, TOF, event engine
src/scene/           WebGL2 instrument geometry and camera
src/ui/              SVG plots, plain-language explanations, 3D label placement
help.html            student help page opened by the Help link
src/data/            imports plus virtual-experiment and Q–E workspaces
backend/             read-only archive catalog, parsers, replay and powder reduction
scripts/             local HTTP server, static build, McStas import
tests/               physics, scene, interface, server and browser checks
```
