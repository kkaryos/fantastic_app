# Geometry provenance

The application keeps three independent geometry truth sources.

## Research Design — ICONE/FANTASTIC

Source: FANTASTIC research-design values captured in the bundled profile and figures. The original manuscript is not a runtime input. Badge: **PAPER DESIGN**.

- ICONE HR station: 50 Hz, 400 μs accelerator pulse.
- Guide: starts 0.50 m from moderator, length 35 m, ends 1.50 m before sample; 37 m nominal axial distance. Its four walls use the McStas `dimensionsAt="mid"` ellipse with `linx=0.6114 m`, `liny=1.0463 m`, `loutx=1.6825 m`, `louty=1.9453 m` and 0.12×0.12 m maximum aperture.
- PSC/AOC/BC: 2.00/2.05/19.00 m from moderator, openings 14 or 140° / 40° / 120°.
- 30 analyser assemblies at nominal 4° separation and 0.868 m radius.
- HOPG(002): manuscript `d=3.355 Å` and 30 arcmin mosaic. The active Explore geometry uses the requested 30 mm horizontal × 70 mm vertical flat-plate orientation, matching the manuscript’s 30×70 mm plate and 10 mm vertical segmentation. The optional focus grid is 3×7.
- Filters: 0.534 m radius.
- Detector: two tubes per channel, 38 mm diameter, 560 mm active length; the support transformation is not available as CAD.
- The 120° mechanical arc, about 60° effective one-setting acceptance and +40° rail setting are distinct concepts.

Where the manuscript supplies dimensions but no engineering transforms, the display is a dimensionally constrained conceptual mesh. It is not presented as CAD. The vertical-focusing chapter can expose a 3×7 segment grid while the standard instrument remains a single flat plate.

## McStas School — full instrument

Source: the bundled McStas parameter snapshot. Optional archived run metadata can be placed under `fantastic-app/data/`. Badge: **SCHOOL MODEL** or **ARCHIVED MCCODE RUN**.

- Chopperless 35 m `Elliptic_guide_gravity`; source-to-sample nominal path 37 m.
- The imported school guide focal values are evaluated with the same analytic component convention rather than treating focal distances as openings.
- 30 analyser channels at `offset + 4°k`, normally 0–116°.
- Sample-to-analyser 0.858 m; `λf=4.0 Å`; HOPG `d=3.357 Å`.
- `Monochromator_curved` source parameters: width 70 mm, height 30 mm, 11×11 subdivisions and 0.5 mm gap. The app transposes the two aperture dimensions for its requested 30 mm horizontal × 70 mm vertical display; the source snapshot remains unchanged.
- Sixty cylindrical `Monitor_nD` detector surfaces, two per channel, combined x width 38.1 mm and active length 558.8 mm.
- The stored 0.500 m detector-arm separation gives the notebook central-ray path `0.500/sin(2A5)`, not a straight 0.500 m analyser-to-detector flight.
- No PSC, BC, AOC, Be filter or collimator component is present in this model.

Loaded-run parameters override these notebook defaults. The archive geometry endpoint explicitly translates stored monitor centres by the run's sample transform before the 3D view uses them. Stored detector centres therefore override nominal tube centres for that selected run.

## Elliptic guide and tolerance display

For either transverse dimension, the visual wall profile uses the corresponding McStas focal distances and the supplied mid-guide opening. If `L` is the guide length, `w_mid` the maximum opening and `l_in/l_out` the ellipse parameters, the major and minor semi-axes are derived as:

```text
a = sqrt((l_in + L + l_out)^2 / 4 + w_mid^2 / 4)
b = w_mid / 2
z0 = (L + l_in + l_out)/2 - l_in
w(z) = 2 b sqrt(1 - (z-z0)^2/a^2)
```

The 14-section alignment inspector uses a deterministic seed only to make its ±0.2 mm entrance/exit X/Y example reproducible. It is not the manuscript's unavailable random realization and is not used to invent a brilliance-transfer curve.

## Legacy brief reference

This preset preserves the earlier project brief for comparison: 20° start, 0.868 m analyser radius, 4.2 Å final wavelength, 0.534 m filter radius and a 400 mm illustrative detector length. It is labelled as a legacy reference and is not an archived run.

## Coordinates

All scene geometry is in metres. The sample-centred display frame has `S=(0,0,0)`, `+Z` along the incoming beam, `+Y` vertical and `+X` horizontal transverse. Run monitor positions are retained as recorded metadata; when a run is rendered in the sample-centred frame its original sample translation must be applied explicitly.
