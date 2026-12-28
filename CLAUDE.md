# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Run everything from the repository root. There are no npm dependencies and no install step; Node.js 20+ is required (the Dockerfile uses Node 22).

```sh
npm run dev            # dev server at http://127.0.0.1:5173 (static app + read-only /api)
npm run build          # static build into fantastic-app/dist/
npm run test           # full suite: tests/run.mjs imports the seven test files in sequence
npm run import:mcstas -- /abs/path/to/updated.instr   # regenerates src/config/mcstasSnapshot.js
FANTASTIC_ARCHIVE_TESTS=1 npm test   # also runs archive integration cases (needs runs under fantastic-app/data/)
```

Running a single test file (the test files use `node:test` and can be run directly; add `--test-name-pattern='…'` before the file path to run one test; avoid `node --test`, whose subprocess isolation some sandboxes forbid):

```sh
node fantastic-app/tests/physics.test.mjs
node fantastic-app/tests/library.test.mjs
node fantastic-app/tests/scene.test.mjs
node fantastic-app/tests/ui.test.mjs
node fantastic-app/tests/analyser.test.mjs
node fantastic-app/tests/howitworks.test.mjs
node fantastic-app/tests/server.test.mjs    # skips itself when localhost sockets are not permitted
```

Browser checks are manual: open `http://localhost:5173/tests/browser-smoke.html` while `npm run dev` is running.

Docker (from the repo root): `docker compose up -d --build`, `docker compose logs -f web`, `curl http://127.0.0.1:5173/api/health`.

## Architecture

**Two halves, one origin.** `fantastic-app/` is a dependency-free browser app (native ES modules, WebGL2, no bundler) served by a plain Node HTTP server in `scripts/dev.mjs`. That same server exposes a read-only `/api/*` archive API backed by `backend/library.mjs`. `npm run build` only copies static files; the static build has no `/api`. The navigation exposes only Explore instrument, How it works, Plan Q–E and Logo; the experiments and paper-chapter code in `virtualLab.js` is currently unreachable, and the profile menu offers only the research design.

**Physics pipeline (`src/`).** Geometry is data-first: `src/config/fantasticGeometry.js` holds the research-design profile and the checked-in school-model profile, and `src/config/mcstasSnapshot.js` is generated from the McStas `.instr` file. Pure physics modules (`physics/geometry.js`, `bragg.js`, `neutron.js`, `scattering.js`, `tof.js`, `eventEngine.js`) consume those profiles. `eventEngine.js` builds neutron histories; `tof.js` reconstructs incident energy from detector arrival time. Keep physics free of DOM and WebGL so `tests/physics.test.mjs` can exercise it under Node.

**Rendering and orchestration.** `src/app.js` is the single wiring point: it imports the physics, the scene modules (`scene/webgl.js`, `neutronLayer.js`, `camera.js`, `journey.js`, `bankPlayback.js`), the SVG plots in `ui/plots.js`, and the workspaces in `data/` (`virtualLab.js`, `import.js`). Changes to behavior usually touch the physics module, the scene/playback module, and `app.js` together.

**Archive data path (`backend/`).** `scanLibrary` walks only `fantastic-app/data/` for directories containing `mccode.sim`, parses McCode text (`parseMcCodeSim`, `parseMonitor`), and returns runs identified by a 16-hex-char hash of the path. Run directories and single-monitor reads go through `canonicalAllowed` (realpath + prefix check against the approved root), which returns 403 outside it. Replay, run comparison and `mccode.sim` reads check only the run directory or nothing, so new reads should call it on the file itself. `dev.mjs` validates route params with regexes before calling into the library; `/replay` is capped at a 0.2 s window. Reduction helpers (`powderMap`, `resolutionProfile` via `science/fits.mjs`, ROI contributors) live in the same file.

**Two separate workflows.** The "Plan Q–E" workspace is a browser-only analytic prediction and never calls the archive API. `src/data/performanceLab.js` is not imported anywhere. Do not blend predictions with archived McStas results.

## Conventions that are easy to get wrong

- Coordinates: sample at origin, +Y vertical, beam along +Z, source at negative Z. All geometry in metres, angles in radians; display units are converted only in the UI.
- Q and energy: `ΔE = 81.8042(1/λᵢ² − 1/λ_f²)` meV, `speed = 3956.0346/λ` m/s. Sample Q uses the incident and sample-scattered directions only; the analyser-to-detector reflected direction is not used for Q.
- The analyser selects `λ_f = 2d sin θ_B`. The research profile uses HOPG d = 3.355 Å and the school model uses 3.357 Å. Check which profile a test or feature uses before comparing numbers.
- The 0.500 m detector parameter is arm separation, not flight length; the actual reflected path is computed from geometry.
- The bundled school model has no filter and no chopper. The chopper (Chapter 3) and filter (Chapter 4) overlays are illustrative and do not gate the full-bank events; `app.js` still triggers them at the old chapter numbers, 4 and 7.
- Analyser plates are imported as `analyser_width=70 mm`, `analyser_height=30 mm` and displayed transposed (30 mm horizontal × 70 mm vertical). Don't "fix" this apparent swap.
- Flat and curved analysers are both drawn from `src/physics/analyserShape.js`, never from the selected channel or tube. In curved mode `segmentY` is the distance along that curve, so rays hit the drawn surface; in flat mode it is still a vertical offset.
- A3 and φ have no control in Explore instrument and stay at 0. Visitor-facing text uses scientific terminology (incident/final wavelength, energy transfer, wavevector transfer, Bragg angle), not everyday paraphrases. Wording and the reasons for lost neutrons live in `src/ui/explain.js`.
- Imported CSV events are drawn as reconstructed nominal central rays, not individual tracks; only JSON trajectories animate their supplied points.
- Imports are capped at 500 entries. Archive monitors are capped at 200,000 bins (`MAX_POINTS`).
- `npm run import:mcstas` rewrites `src/config/mcstasSnapshot.js` and it only recognizes the existing component naming pattern. Review `fantasticGeometry.js` when the instrument topology changes; the app does not silently infer absent components.
- The Docker container sets `HOST=0.0.0.0` through `compose.yaml` (the Dockerfile default is 127.0.0.1); the host port is loopback-bound at `127.0.0.1:5173`.

## Never remove the Google verification file

`fantastic-app/google6102f71e7ad3d18c.html` proves ownership of the site to Google Search Console. Google rechecks it, so never remove, rename or edit it. It must stay at the top level of the site and in the copy list of `scripts/build.mjs`; `tests/server.test.mjs` checks this.

## Data and generated files

- `fantastic-app/data/` is git-ignored except `.gitkeep`; compose mounts it read-only. Never write into it from the app.
- Do not put raw simulation output in an application cache. Any future server-side exports belong in an app-controlled export directory that records source identity (size/mtime/hash) and parser version.
- `dist/`, `backend/cache/`, `exports/`, `*.npz`, `*.parquet`, and McCode output files are git-ignored.

## Further reading

`fantastic-app/docs/` holds the provenance and reference material: `developer-guide.md` (API routes, localStorage behaviour), `physics-conventions.md`, `geometry-provenance.md`, `data-formats.md`, `implementation-status.md` (remaining work), and `validation-report.md`. Consult these before changing physics constants or geometry profiles.
