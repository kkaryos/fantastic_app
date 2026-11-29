# FANTASTIC data inventory

Inventory date: 2026-10-12. Discovery was metadata-first. Original files were not modified and notebooks were not executed.

## Archived McCode runs

| Relative path | Stored data | Approximate size | Classification |
|---|---|---:|---|
| `solutions/full_instrument/full_instrument` | `mccode.sim`, instrument snapshot, 60 `array_2d(2,1000)` tube monitors | 4.1 MB | archived McCode run |
| `solutions/full_instrument/full_instrument_0` | same monitor topology, 20–45 ms TOF window | 3.6 MB | archived McCode run |
| `solutions/full_instrument/SQW` | full bank, S(Q,ω)-style sample run | 4.8 MB | archived McCode run |
| `solutions/full_instrument/SQW2` | full bank, 20–45 ms TOF window | 4.6 MB | archived McCode run |
| `solutions/full_instrument/E2_5` | full bank, stored `sample_E_tun=2.5 meV` | 3.5 MB | archived McCode run |
| `solutions/full_instrument/E5` | full bank, stored `sample_E_tun=5 meV` | 3.5 MB | archived McCode run |
| `SQW` | separate full-bank S(Q,ω) archive | 3.6 MB | archived McCode run |
| `solutions/one_channel/one_channel_instrument` | two tube files and one-channel metadata | 1.1 MB | school archived run |
| `solutions/full_primary/full_primary_spectometer` | wavelength, TOF, PSD and divergence monitors | 1.0 MB | school archived primary run |

Every full-bank directory contains 30 channel indices and two tube monitors per channel. The local API discovers these directories recursively beneath its allowlisted roots. It does not assume that the path recorded inside `mccode.sim` still exists.

## Derived data

| Path | Description | Classification |
|---|---|---|
| `solutions/full_instrument/powder_reduced.csv` | row-wise powder reduction with Q, ΔE, intensity and uncertainty | derived data |
| `solutions/full_instrument/powder_reduced_map.npz` | binned powder map | derived data |
| `reduction_crystal/crystal1.parquet` | crystal reduction table | derived data, 23.8 MB |
| `reduction_crystal/crystal2.parquet` | crystal reduction table | derived data, 23.8 MB |
| `reduction_crystal/crystal3.parquet` | crystal reduction table | derived data, 19.2 MB |

The environment has NumPy, SciPy, Pandas and HDF5 support. PyArrow is absent, so the Parquet files are indexed by path and size but are not read by the dependency-free archive API. No `.nxs`, `.h5`, `.hdf5`, `.mcpl` or event-level ray-history files were found in the inspected project paths.

The Parquet footer metadata confirms columns `hw`, `Intensity`, `h`, `k`, `l`, `Rot_y`, and `file_index`; it records PyArrow 21.0.0 as the writer. Footer metadata alone does not authorize treating `h/k/l` as reciprocal lattice units, and the row groups are not decoded without a Parquet engine.

`to_github_for_school/` is a roughly 481 MB packaged duplicate with its own nested Git metadata. It is documented as a distribution copy and deliberately excluded from the live library allowlist to prevent duplicate run cards and repeated large-file indexing. The original working datasets under `solutions/`, `SQW/`, and `reduction_crystal/` remain authoritative for this app.

## Source models and notebooks

- `solutions/full_instrument/full_instrument.instr` and `full_instrument.ipynb`: school full bank and geometry source.
- `solutions/PSC/PulseChopper.instr` / notebook: separate PSC lesson.
- `solutions/BC/PSCandBC.instr` / notebook: separate PSC+BC lesson.
- `solutions/full_primary/full_primary_spectometer.instr` / notebook: primary-guide lesson.
- `solutions/one_channel/one_channel_instrument.instr` / notebook: one-channel secondary lesson.
- `reduce_powder.py` / `reduce_powder.ipynb`: authoritative checked-in powder-reduction implementation.
- `reduction_crystal/tubes_data_reduction_crystal.ipynb`: crystal reduction source.

`mccode.sim` files and tube monitor headers are run metadata. Generated `.c` and `.out` files are build products, not detector data.
