# Developer guide

Run from the repository root:

```sh
npm run dev
```

The development server binds to `127.0.0.1`, serves the static WebGL application and exposes the read-only `/api` archive service. It scans only the optional `fantastic-app/data/` folder; paths are canonicalized and checked again before every data read. No archive files are needed to start the app.

```sh
npm test
npm run build
```

The static build copies the bundled manuscript figures from `fantastic-app/assets/paper` to `fantastic-app/dist/assets/paper`. Static hosting has no local archive API and reports that limitation in the experiments workspace.

The default `npm test` run does not need archived run files. To enable the archive integration cases, add a compatible run tree under `fantastic-app/data/` and run `FANTASTIC_ARCHIVE_TESTS=1 npm test`.

The current read-only API includes `/api/runs`, `/api/datasets`, per-run `/geometry`, `/monitors`, `/detectors`, monitor data and replay routes, `/api/runs/{id}/qe` with optional rectangular ROI bounds, `/api/runs/{id}/resolution`, and `/api/compare?ids=...`. Q–E ROI responses contain exact retained channel, tube and TOF-bin contributors. Comparisons preserve each run's own stored axis and McStas weighted intensity. Resolution responses contain the archived energy profile, skewed-Gaussian model, residuals and numerical FWHM.

The browser-only `Plan Q–E` and `Performance` workspaces use the typed research preset and analytic physics modules. They do not call the archive API and never transform their predictions into recorded counts.

Keep visitor-facing wording in `src/ui/explain.js`. A setting that a neutron view ignores must be listed in `overriddenSettings`, and a new `absorptionReason` in the event engine needs a plain explanation there; the interface tests check both. `src/ui/labels.js` places the 3D labels so they do not overlap.

Run notes and named view snapshots are stored in browser `localStorage`, keyed by the stable run ID. Deleting browser site data removes them; they never modify the source run directory.

Do not add raw simulation outputs to the application cache. New derived exports belong in a future app-controlled export directory and must retain source identity, file size/mtime/hash and parser version.
