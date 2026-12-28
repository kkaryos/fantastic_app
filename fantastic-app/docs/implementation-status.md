# Implementation status

## Implemented in v2 foundation

- Separate manuscript research, school full-instrument and legacy-reference presets.
- Research PSC/AOC/BC, filter, collimator and paper analyser/detector dimensions in the 3D profile.
- Read-only, allowlisted archive discovery with per-run metadata and size summaries.
- Strict 60-tube McCode histogram parsing and exact complete-bin replay.
- On-demand school powder reduction from stored tube bins with Q–ΔE heatmap, retained/excluded-bin accounting and error propagation.
- Q–ΔE cell drill-down to exact contributing channel/tube/TOF bins, with linked 3D selection.
- Height-resolved tube traces and an explicitly derived two-bin side-band subtraction with propagated uncertainty.
- Two-to-four-run TOF comparison with stored parameter differences, plus binned CSV and SVG exports.
- Read-only per-run monitor registry with header axes, sizes, stored positions and links to the 3D detector and saved spectrum.
- Uncertainty-weighted skewed-Gaussian fits of archived energy-transfer profiles, numerical FWHM, residuals and CSV export.
- Stored replay intensity mapped to the full 60-tube 3D detector bank.
- Linked run catalog, TOF plot, detector-bank heatmap and 3D detector selection.
- Paper chapter workspace with supplied figure registry and a live analytic time-distance/chopper widget.
- Research Q–E planner with separate 0°/+40° central-ray loci, 3D elevation, selectable λf and linked paper reference.
- Performance calculations remain in the tested scientific core and manuscript chapters. The standalone Performance tab was removed so the primary navigation centers the 3D Explore Instrument experience.
- Bright high-contrast Explore scene with a 60-history representative pulse, flat 30×70 mm analyser bank, schematic support rails, wavelength-coloured detector flashes, and an animated per-channel HOPG wavelength-selection mode for 3.8/4.2/5.0 Å.
- Source pulse laboratory with wavelength, emission time, speed, energy, absolute station arrivals, frame index and modulo-time comparison for HR/HF stations.
- PSC/AOC/BC time–distance simulator with repeated phase gates, selectable cascade and accepted/rejected representative ray paths.
- Exact analytic `Elliptic_guide_gravity` four-wall profile from imported focal parameters, longitudinal aperture inspector and 14-section seeded ±0.2 mm tolerance visualization.
- Conceptual split-pair magnet around the sample in the research preset (cryostat and furnace meshes remain in the scene code without a selector), with design specifications kept separate from unavailable engineering CAD.
- Browser-local run notes and named analysis snapshots; archived files remain read-only.
- Provenance badges for paper, archive, saved histogram and representative-ray states.
- Scientific provenance, format, preset, validation and developer documentation.

## Existing features preserved

WebGL2 instrument rendering, 30 selectable analysers and 60 tubes, physical representative rays, continuous rainbow wavelength coding, editable source frequency, camera presets, rulers, Bragg and focusing demonstrations, a Q–E plot with an independent incident band, event import, and physics tests.

The usability clean-up removed the interface for sample rotation (A3), vertical angle φ, UB input and all geometry editing from Explore instrument. The underlying physics functions and tests remain.

## Remaining work

- Full automatic McStas component-relative transform interpreter for arbitrary `.instr` topology.
- Free-form drag brushing across multiple Q–E cells and raw-row/NPZ exports.
- Crystal Parquet slicing; PyArrow or another compatible Parquet engine is required.
- NeXus event support when a real event file and its schema are supplied.
- Imported or computed guide wall-hit ray histories and quantitative misalignment curves from raw simulation data.
- Engineering sample-environment CAD, field maps and collision checking.
- Quantitative manuscript filter, guide and resolution curves from their underlying numeric sources; bundled PNG figures remain reference images. Archived tunnelling histograms have a separate run-specific fit workflow.
- Browser automation and cross-browser presentation QA on an unrestricted graphical host.

No expensive McStas job or notebook was executed. No archived output or manuscript file was changed.
