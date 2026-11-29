# Optional archive data

FANTASTIC runs without archived simulation output. Its instrument explorer, physics views, and design chapters use files bundled with the app. The archive workspaces start empty when no run data is supplied.

To browse your own archived McStas runs, place each run folder under `fantastic-app/data/`. The Docker Compose service mounts that one app-local directory read-only. The server never runs notebooks or simulations and checks that every file read stays within this directory.

An archived run can include `mccode.sim`, `tube1_detN.dat` / `tube2_detN.dat` monitor files, and optional instrument or notebook source files. Supported derived dataset formats include CSV, NPZ, Parquet, HDF5/Nexus, and MCPL; the browser reports the parser and metadata available for each format.

No archive data, external instrument model folders, or manuscript source tree is required to build or launch the app. Archive integration tests are opt-in with `FANTASTIC_ARCHIVE_TESTS=1` and need a compatible run tree under `fantastic-app/data/`.
