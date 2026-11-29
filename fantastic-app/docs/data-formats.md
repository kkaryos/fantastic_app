# Supported local data formats

## Implemented

- `mccode.sim`: simulation metadata, run parameters and monitor registry.
- McCode ASCII `array_2d(ny,nt)`: strict y-position by TOF parsing with three successive `I`, `I_err`, `N` blocks.
- Existing application imports: trajectory JSON and reduced detector-bin CSV.
- Dataset catalog metadata for allowlisted Parquet, CSV and NPZ products. Cataloging never implies event-level semantics.
- Paper PDF/PNG assets: reference display only.

## Indexed but not yet interactively reduced

- Parquet crystal tables. Their footer schema is inventoried, but PyArrow, fastparquet, Polars and DuckDB are absent, so row groups are not decoded.
- Existing CSV and NPZ derived powder products.

## Not found in the project audit

NeXus/HDF5 event files and MCPL ray-history files. The application does not enable a true particle replay unless such event-level positions and times are supplied.

Unknown or malformed monitor files produce explicit errors. Missing tube files remain missing; they are not filled with fabricated zeros.

The powder API preserves raw McStas weighted intensity and uncertainty. Its optional per-meV arrays divide each contributing TOF bin by the energy width obtained from that bin's transformed TOF edges before aggregation. Neither view divides intensity by Ncount or event count.

The monitor registry reads only the header window of each stored monitor file until a spectrum is explicitly selected. Resolution fitting sums the archived reduced energy profile, uses stored uncertainties as weights, and reports a numerical half-maximum width. It is an empirical fit to that run, with no inferred parameter covariance or claim of universal instrument resolution.
