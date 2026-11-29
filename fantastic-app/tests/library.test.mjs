import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {parseMcCodeSim,parseMonitor,scanLibrary,scanDatasets,runGeometry,runMonitors,runDetectors,monitorData,replay,powderMap,resolutionProfile,compareRuns,security} from '../backend/library.mjs';
import {skewGaussianShape,fitSkewedGaussian} from '../backend/science/fits.mjs';
const archiveTest=process.env.FANTASTIC_ARCHIVE_TESTS==='1'?test:test.skip;

test('skewed Gaussian fitter recovers a synthetic asymmetric peak and numerical FWHM',()=>{
  const x=Array.from({length:161},(_,i)=>-1.6+i*.02),y=x.map(v=>1.7+12*skewGaussianShape(v,.18,.27,2.4)),error=x.map(()=>.15),fit=fitSkewedGaussian(x,y,error,{centerMeV:.2,halfWindowMeV:1.3});
  assert.ok(Math.abs(fit.locationMeV-.18)<.025);assert.ok(Math.abs(fit.sigmaMeV-.27)<.025);assert.ok(Math.abs(fit.shape-2.4)<.35);assert.ok(fit.fwhmMeV>.2&&fit.fwhmMeV<.8);assert.ok(fit.rSquared>.999);
});

archiveTest('McCode run metadata preserves per-run parameters and monitor registry',async()=>{
  const text=await readFile(resolve(security.DATA_ROOT,'full_instrument/SQW2/mccode.sim'),'utf8');
  const run=parseMcCodeSim(text);
  assert.equal(run.parameters.lambda_f,4);
  assert.equal(run.parameters.d_sample_analyser,.858);
  assert.equal(run.monitors.length,60);
  assert.equal(run.monitors[0].type,'array_2d(2, 1000)');
});

archiveTest('strict Monitor_nD parser reads three blocks and 25 microsecond centres',async()=>{
  const path=resolve(security.DATA_ROOT,'full_instrument/SQW2/tube1_det0.dat');
  const m=parseMonitor(await readFile(path,'utf8'),path);
  assert.deepEqual(m.shape,{ny:2,nt:1000});
  assert.ok(Math.abs(m.axes.dt-25e-6)<1e-14);
  assert.ok(Math.abs(m.axes.tof[0]-.0200125)<1e-12);
  assert.equal(m.intensity.length,1000);
  assert.ok(m.error.every(x=>x>=0));
  assert.ok(m.events.every(x=>x>=0));
});

archiveTest('archive index finds complete 60-tube runs',async()=>{
  const runs=await scanLibrary(true);
  const run=runs.find(x=>x.relativePath==='fantastic-app/data/full_instrument/SQW2');
  assert.ok(run);
  assert.equal(run.tubeMonitorCount,60);
  assert.equal(run.channels,30);
  assert.equal(run.completeTubeBank,true);
  assert.equal(run.readOnly,true);
  assert.ok(run.sourceFiles.notebooks.includes('fantastic-app/data/full_instrument/full_instrument.ipynb'));assert.ok(run.sourceFiles.instruments.includes('fantastic-app/data/full_instrument/SQW2/full_instrument.instr'));
});

archiveTest('histogram replay exactly integrates complete stored bins',async()=>{
  const runs=await scanLibrary();
  const run=runs.find(x=>x.relativePath==='fantastic-app/data/full_instrument/SQW2');
  const one=await monitorData(run.id,'tube1_det0');
  const result=await replay(run.id,one.axes.tmin,one.axes.tmax);
  assert.equal(result.detectors.length,60);
  assert.equal(result.totals.selectedBins,60000);
  assert.ok(result.totals.intensity>=0);
  assert.ok(result.totals.error>=0);
  assert.ok(result.totals.events>=0);
});

test('archive path guard rejects paths outside the app-local data folder',async()=>{
  await assert.rejects(()=>security.canonicalAllowed('/tmp'),/outside approved/);
});

archiveTest('archive powder map uses the school broken path and reports excluded bins',async()=>{
  const runs=await scanLibrary(),run=runs.find(x=>x.relativePath==='fantastic-app/data/full_instrument/SQW2');
  const map=await powderMap(run.id,{nq:24,ne:24});
  assert.ok(Math.abs(map.geometry.Li-37)<1e-12);
  assert.ok(Math.abs(map.geometry.Lf-1.38047071)<1e-7);
  assert.equal(map.intensity.length,24*24);
  assert.equal(map.error.length,24*24);
  assert.equal(map.intensityPerMeV.length,24*24);assert.equal(map.errorPerMeV.length,24*24);assert.ok(map.intensityPerMeV.every(x=>Number.isFinite(x)&&x>=0));assert.match(map.densityMethod,/TOF bin edges/);
  assert.equal(map.summary.inputBins,map.summary.retainedBins+map.summary.excludedBins);
  assert.ok(map.summary.excludedBins>0);
  assert.match(map.method,/raw McStas intensity preserved/);
});

archiveTest('archived tunnelling profile reports a scoped numerical fit',async()=>{
  const run=(await scanLibrary()).find(x=>x.relativePath==='fantastic-app/data/full_instrument/E2_5'),result=await resolutionProfile(run.id,{bins:160});
  assert.equal(result.targetEnergyMeV,2.5);assert.equal(result.profile.energyMeV.length,160);assert.ok(result.fit.fwhmMeV>0&&Number.isFinite(result.fit.reducedChi2));assert.match(result.fit.method,/numerical half-maximum/);assert.match(result.limitations.join(' '),/stored run/);
});

archiveTest('Q–energy ROI lists exact contributing detector and TOF bins',async()=>{
  const runs=await scanLibrary(),run=runs.find(x=>x.relativePath==='fantastic-app/data/full_instrument/SQW2'),base=await powderMap(run.id,{nq:18,ne:18});
  const q=7,e=8,roi={qMin:base.axes.qEdges[q],qMax:base.axes.qEdges[q+1],eMin:base.axes.energyEdges[e],eMax:base.axes.energyEdges[e+1]},selected=await powderMap(run.id,{nq:18,ne:18,roi});
  assert.deepEqual(selected.roi.bounds,roi);assert.equal(selected.roi.totalRecords,selected.roi.records.length);
  for(const row of selected.roi.records){assert.ok(row.channel>=0&&row.channel<30);assert.ok([1,2].includes(row.tube));assert.ok(row.qAinv>=roi.qMin&&row.qAinv<=roi.qMax);assert.ok(row.energyMeV>=roi.eMin&&row.energyMeV<=roi.eMax)}
  const sum=selected.roi.records.reduce((n,row)=>n+row.intensity,0);assert.ok(Math.abs(sum-selected.roi.totals.intensity)<1e-8);
});

archiveTest('run comparison reports stored parameter differences and independent TOF axes',async()=>{
  const runs=await scanLibrary(),a=runs.find(x=>x.relativePath==='fantastic-app/data/full_instrument/E2_5'),b=runs.find(x=>x.relativePath==='fantastic-app/data/full_instrument/E5'),comparison=await compareRuns([a.id,b.id]);
  assert.equal(comparison.runs.length,2);assert.ok(comparison.runs.every(r=>r.spectrum.intensity.length===1000));
  const energy=comparison.parameterDifferences.find(x=>x.parameter==='sample_E_tun');assert.deepEqual(energy.values,[2.5,5]);
  assert.match(comparison.warning,/already normalized/);
});

archiveTest('archived geometry endpoints expose sample-centred stored detector positions',async()=>{
  const run=(await scanLibrary()).find(x=>x.completeTubeBank);assert.ok(run);
  const geometry=await runGeometry(run.id),monitors=await runMonitors(run.id),detectors=await runDetectors(run.id);
  assert.deepEqual(geometry.sample,[0,0,0]);assert.deepEqual(geometry.source,[0,0,-37]);assert.equal(geometry.frame,'sample-centred McStas laboratory frame');
  assert.equal(detectors.validDetectorCount,60);assert.ok(monitors.monitors.length>=60);assert.equal(monitors.readOnly,true);assert.ok(monitors.monitors.filter(x=>/^tube/.test(x.component)).every(x=>x.file.available&&x.file.sizeBytes>0));
  const stored=monitors.monitors.find(x=>x.component==='tube1_det0');assert.equal(stored.file.header.type,'array_2d(2, 1000)');assert.deepEqual(stored.file.header.variables,['I','I_err','N']);assert.equal(stored.file.header.xlabel,'y [m]');assert.equal(stored.file.header.ylabel,'TOF [s]');
  assert.equal(detectors.detectors[0].channel,0);assert.equal(detectors.detectors[0].tube,1);
  const d=detectors.detectors[0];assert.ok(Math.abs(d.sampleCenteredPositionM[2]-(d.storedPositionM[2]-37))<1e-12);assert.match(d.positionStatus,/orientation unavailable/);
});

archiveTest('dataset inventory distinguishes derived tables from event data',async()=>{
  const datasets=await scanDatasets(true),crystals=datasets.filter(x=>x.extension==='.parquet');assert.equal(crystals.length,3);
  assert.ok(crystals.every(x=>x.classification==='DERIVED CRYSTAL TABLE'&&x.eventLevel===false&&x.readOnly));assert.ok(crystals.every(x=>['h','k','l','hw','Intensity'].every(field=>x.schema.includes(field))));
  const csv=datasets.find(x=>x.name==='powder_reduced.csv');assert.ok(csv);assert.equal(csv.classification,'DERIVED REDUCTION TABLE');assert.ok(csv.schema.includes('tof_s'));
  const npz=datasets.find(x=>x.name==='powder_reduced_map.npz');assert.equal(npz.classification,'DERIVED NUMPY ARCHIVE');
});
