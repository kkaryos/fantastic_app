import {readdir,readFile,stat,realpath,open} from 'node:fs/promises';
import {resolve,relative,sep,basename,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {fitSkewedGaussian} from './science/fits.mjs';

const ROOT=resolve(new URL('../..',import.meta.url).pathname);
const ALLOWED=[
  resolve(ROOT,'solutions'),
  resolve(ROOT,'SQW'),
  resolve(ROOT,'reduction_crystal')
];
const MAX_TEXT=16*1024*1024;
const MAX_POINTS=200000;

const idFor=path=>createHash('sha256').update(path).digest('hex').slice(0,16);
const number=v=>{const n=Number(v);return Number.isFinite(n)?n:v};

async function canonicalAllowed(path){
  const candidate=await realpath(path);
  const ok=await Promise.all(ALLOWED.map(async root=>{try{const r=await realpath(root);return candidate===r||candidate.startsWith(r+sep)}catch{return false}}));
  if(!ok.some(Boolean))throw Object.assign(new Error('Path is outside approved SCHOOL data roots'),{status:403});
  return candidate;
}

export function parseMcCodeSim(text){
  const params={},monitors=[];
  for(const line of text.split(/\r?\n/)){
    let m=line.match(/^\s*Param:\s*([\w]+)\s*=\s*(.*)$/);if(m)params[m[1]]=number(m[2].trim());
  }
  const simulation={};
  for(const key of ['Date','Creator','Instrument','Ncount','Seed','Nodes','Directory']){
    const m=text.match(new RegExp(`^\\s*${key}:\\s*(.*)$`,'m'));if(m)simulation[key.toLowerCase()]=number(m[1].trim());
  }
  for(const block of text.matchAll(/begin data\n([\s\S]*?)\nend data/g)){
    const get=key=>block[1].match(new RegExp(`^\\s*${key}:\\s*(.*)$`,'m'))?.[1]?.trim()??null;
    const values=get('values')?.split(/\s+/).map(number)??[];
    const pos=get('position')?.split(/\s+/).map(Number)??[];
    monitors.push({component:get('component'),filename:get('filename'),type:get('type'),title:get('title'),position:pos,values:{intensity:values[0]??null,error:values[1]??null,events:values[2]??null},limits:get('xylimits')?.split(/\s+/).map(Number)??null});
  }
  return {parameters:params,simulation,monitors};
}

export function parseMonitor(text,path='<monitor>'){
  const header={};
  for(const line of text.split(/\r?\n/)){
    const m=line.match(/^#\s*([^:]+):\s*(.*)$/);if(m)header[m[1].trim().toLowerCase()]=m[2].trim();
  }
  const shape=header.type?.match(/^array_2d\((\d+),\s*(\d+)\)$/);
  if(!shape)throw new Error(`${path}: unsupported or missing array_2d shape`);
  const ny=Number(shape[1]),nt=Number(shape[2]);
  if(ny*nt>MAX_POINTS)throw new Error(`${path}: monitor exceeds ${MAX_POINTS} bins`);
  if(header.xlabel!=='y [m]'||header.ylabel!=='TOF [s]')throw new Error(`${path}: expected y [m] by TOF [s] axes`);
  const limits=(header.xylimits??'').split(/\s+/).map(Number);
  if(limits.length!==4||limits.some(x=>!Number.isFinite(x)))throw new Error(`${path}: invalid xylimits`);
  const rows=text.split(/\r?\n/).filter(line=>line.trim()&&!line.trimStart().startsWith('#')).map(line=>line.trim().split(/\s+/).map(Number));
  if(rows.length!==3*nt||rows.some(row=>row.length!==ny||row.some(x=>!Number.isFinite(x))))throw new Error(`${path}: expected three ${nt}×${ny} numeric blocks`);
  const [ymin,ymax,tmin,tmax]=limits,dt=(tmax-tmin)/nt;
  if(!(ymax>ymin&&tmax>tmin&&dt>0))throw new Error(`${path}: invalid axis range`);
  const intensity=[],error=[],events=[],height=[];
  for(let t=0;t<nt;t++){
    let i=0,v=0,n=0;const hs=[];
    for(let y=0;y<ny;y++){i+=rows[t][y];v+=rows[nt+t][y]**2;n+=rows[2*nt+t][y];hs.push({intensity:rows[t][y],error:rows[nt+t][y],events:rows[2*nt+t][y]})}
    intensity.push(i);error.push(Math.sqrt(v));events.push(n);height.push(hs);
  }
  return {header,shape:{ny,nt},axes:{ymin,ymax,tmin,tmax,dt,tof:Array.from({length:nt},(_,j)=>tmin+(j+.5)*dt)},intensity,error,events,height};
}

async function walkForRuns(root,out,depth=0){
  if(depth>8)return;
  let entries;try{entries=await readdir(root,{withFileTypes:true})}catch{return}
  if(entries.some(e=>e.isFile()&&e.name==='mccode.sim'))out.push(root);
  for(const e of entries)if(e.isDirectory()&&!e.name.startsWith('.')&&e.name!=='node_modules'&&e.name!=='dist')await walkForRuns(resolve(root,e.name),out,depth+1);
}

let cache=null;
export async function scanLibrary(force=false){
  if(cache&&!force)return cache;
  const dirs=[];for(const root of ALLOWED)await walkForRuns(root,dirs);
  const runs=[];
  for(const dir of [...new Set(dirs)]){
    try{
      const file=resolve(dir,'mccode.sim'),info=await stat(file);if(info.size>MAX_TEXT)throw new Error('mccode.sim too large');
      const parsed=parseMcCodeSim(await readFile(file,'utf8'));
      const files=await readdir(dir,{withFileTypes:true});
      const tubes=files.filter(f=>f.isFile()&&/^tube[12]_det\d+\.dat$/.test(f.name));
      const instruments=files.filter(f=>f.isFile()&&f.name.endsWith('.instr')).map(f=>relative(ROOT,resolve(dir,f.name)));
      let notebooks=[];for(const candidate of [dir,dirname(dir)]){try{notebooks.push(...(await readdir(candidate,{withFileTypes:true})).filter(f=>f.isFile()&&f.name.endsWith('.ipynb')).map(f=>relative(ROOT,resolve(candidate,f.name))))}catch{}}
      const size=(await Promise.all(files.filter(f=>f.isFile()).map(async f=>(await stat(resolve(dir,f.name))).size))).reduce((a,b)=>a+b,0);
      const p=parsed.parameters;
      runs.push({id:idFor(dir),name:basename(dir),relativePath:relative(ROOT,dir),path:dir,sizeBytes:size,modifiedMs:info.mtimeMs,classification:'ARCHIVED MCCODE RUN',readOnly:true,simulation:parsed.simulation,parameters:p,sourceFiles:{instruments,notebooks:[...new Set(notebooks)]},monitorCount:parsed.monitors.length,tubeMonitorCount:tubes.length,channels:new Set(tubes.map(f=>Number(f.name.match(/det(\d+)/)[1]))).size,tubes:[...new Set(tubes.map(f=>Number(f.name.match(/^tube(\d)/)[1])))].sort(),completeTubeBank:tubes.length===60,geometry:{sourceSampleM:['d_source_guide','guide_length','d_guide_sample'].every(k=>Number.isFinite(p[k]))?p.d_source_guide+p.guide_length+p.d_guide_sample:null,analyserRadiusM:p.d_sample_analyser??null,lambdaFA:p.lambda_f??null,dSpacingA:p.analyser_d??null,offsetDeg:p.offset??null},warnings:tubes.length&&tubes.length!==60?[`Found ${tubes.length}/60 expected tube monitors`]:[]});
    }catch(error){runs.push({id:idFor(dir),name:basename(dir),relativePath:relative(ROOT,dir),path:dir,classification:'ARCHIVED MCCODE RUN',error:error.message,readOnly:true})}
  }
  cache=runs.sort((a,b)=>a.relativePath.localeCompare(b.relativePath));return cache;
}

const DATA_EXTENSIONS=new Set(['.parquet','.nxs','.h5','.hdf5','.mcpl','.npz','.csv','.json']);
async function walkForDatasets(root,out,depth=0){if(depth>8)return;let entries;try{entries=await readdir(root,{withFileTypes:true})}catch{return}for(const entry of entries){if(entry.name.startsWith('.'))continue;const path=resolve(root,entry.name);if(entry.isDirectory())await walkForDatasets(path,out,depth+1);else if(DATA_EXTENSIONS.has(entry.name.slice(entry.name.lastIndexOf('.')).toLowerCase()))out.push(path)}}
async function readWindow(path,start,length){const handle=await open(path,'r');try{const buffer=Buffer.alloc(length),{bytesRead}=await handle.read(buffer,0,length,start);return buffer.subarray(0,bytesRead)}finally{await handle.close()}}
let datasetCache=null;
export async function scanDatasets(force=false){
  if(datasetCache&&!force)return datasetCache;const files=[];for(const root of ALLOWED)await walkForDatasets(root,files);const datasets=[];
  for(const path of files){const safe=await canonicalAllowed(path),info=await stat(safe),ext=safe.slice(safe.lastIndexOf('.')).toLowerCase(),relativePath=relative(ROOT,safe);let classification='DERIVED DATASET',schema=[],parserStatus='metadata only',eventLevel=false,unitsStatus='read source documentation';
    if(ext==='.parquet'){const tail=await readWindow(safe,Math.max(0,info.size-131072),Math.min(131072,info.size)),text=tail.toString('latin1');schema=['hw','Intensity','h','k','l','Rot_y','file_index'].filter(field=>text.includes(field));classification='DERIVED CRYSTAL TABLE';parserStatus='footer inventoried; no PyArrow, fastparquet, Polars or DuckDB reader installed';unitsStatus='column names preserved; h/k/l units are not assumed to be r.l.u.'}
    else if(ext==='.csv'){const head=(await readWindow(safe,0,8192)).toString('utf8').split(/\r?\n/)[0];schema=head.split(',').map(x=>x.trim()).filter(Boolean);classification='DERIVED REDUCTION TABLE';parserStatus='header indexed; loaded only on explicit import';unitsStatus='units follow column names and reduction provenance'}
    else if(ext==='.npz'){classification='DERIVED NUMPY ARCHIVE';parserStatus='metadata card only; NumPy archive reader not bundled'}
    else if(['.nxs','.h5','.hdf5'].includes(ext)){classification='HDF5 / NEXUS CANDIDATE';parserStatus='schema inspection required before event-level classification';eventLevel=null}
    else if(ext==='.mcpl'){classification='MCPL CANDIDATE';parserStatus='requires an installed MCPL parser before ray-history use';eventLevel=null}
    datasets.push({id:idFor(safe),name:basename(safe),relativePath,sizeBytes:info.size,modifiedMs:info.mtimeMs,extension:ext,classification,schema,parserStatus,eventLevel,unitsStatus,readOnly:true});
  }
  datasetCache=datasets.sort((a,b)=>a.relativePath.localeCompare(b.relativePath));return datasetCache;
}

async function findRun(id){const run=(await scanLibrary()).find(r=>r.id===id);if(!run)throw Object.assign(new Error('Unknown run'),{status:404});await canonicalAllowed(run.path);return run}
export async function runDetail(id){
  const run=await findRun(id),parsed=parseMcCodeSim(await readFile(resolve(run.path,'mccode.sim'),'utf8'));
  return {...run,monitors:parsed.monitors,rawHeader:(await readFile(resolve(run.path,'mccode.sim'),'utf8')).split(/\r?\n/).slice(0,75).join('\n')};
}
export async function runGeometry(id){
  const run=await findRun(id),Li=run.geometry?.sourceSampleM;
  if(!Number.isFinite(Li))throw Object.assign(new Error('Run does not store a complete source-to-sample geometry'),{status:422});
  return {runId:id,frame:'sample-centred McStas laboratory frame',units:'m',axes:{x:'horizontal transverse',y:'vertical',z:'incident beam; +Z downstream'},source:[0,0,-Li],sample:[0,0,0],translationFromStored:[0,0,-Li],parameters:run.geometry,provenance:'run metadata; detector centres are available separately from stored monitor positions',limitations:['mccode.sim does not store the complete component ROTATED hierarchy','monitor positions are points, not detector solid transforms']};
}
export async function runMonitors(id){
  const run=await findRun(id),runDir=await realpath(run.path),detail=await runDetail(id),monitors=[];
  for(const monitor of detail.monitors){
    const filename=monitor.filename;
    let file={available:false,sizeBytes:null,header:null,error:filename?'file unavailable':'no filename stored'};
    if(filename&&basename(filename)===filename){
      try{
        const path=await canonicalAllowed(resolve(run.path,filename));
        if(dirname(path)!==runDir)throw new Error('monitor file is outside its run directory');
        const info=await stat(path),head=(await readWindow(path,0,Math.min(info.size,65536))).toString('utf8'),header={};
        for(const line of head.split(/\r?\n/)){const match=line.match(/^#\s*([^:]+):\s*(.*)$/);if(match)header[match[1].trim().toLowerCase()]=match[2].trim();if(line.trim()&&!line.trimStart().startsWith('#'))break}
        file={available:true,sizeBytes:info.size,header:{type:header.type??null,xlabel:header.xlabel??null,ylabel:header.ylabel??null,xylimits:header.xylimits?.split(/\s+/).map(Number)??null,variables:header.variables?.split(/\s+/)??[]},error:null};
      }catch(error){file.error=error.message}
    }else if(filename)file.error='unsafe stored monitor filename';
    monitors.push({...monitor,file});
  }
  return {runId:id,classification:'RUN METADATA',readOnly:true,monitors};
}
export async function runDetectors(id){
  const detail=await runDetail(id),Li=detail.geometry?.sourceSampleM;
  if(!Number.isFinite(Li))throw Object.assign(new Error('Run does not store a complete source-to-sample geometry'),{status:422});
  const detectors=detail.monitors.filter(m=>/^tube[12]_det\d+$/.test(m.component||'')).map(m=>{const match=m.component.match(/^tube(\d)_det(\d+)$/),stored=m.position;return {id:m.component,tube:Number(match[1]),channel:Number(match[2]),storedPositionM:stored,sampleCenteredPositionM:[stored[0],stored[1],stored[2]-Li],values:m.values,monitorType:m.type,positionStatus:'exact stored monitor centre; orientation unavailable in mccode.sim'}}).sort((a,b)=>a.channel-b.channel||a.tube-b.tube);
  return {runId:id,classification:'ARCHIVED MCCODE RUN GEOMETRY',detectors,validDetectorCount:detectors.length,coordinateTransform:'sample-centred z = stored z - stored source-to-sample path'};
}
export async function monitorData(id,monitorId){
  const run=await findRun(id);
  if(!/^tube[12]_det(?:[0-9]|[12][0-9])$/.test(monitorId))throw Object.assign(new Error('Invalid monitor id'),{status:400});
  const path=await canonicalAllowed(resolve(run.path,`${monitorId}.dat`)),info=await stat(path);if(info.size>MAX_TEXT)throw new Error('Monitor file too large');
  return parseMonitor(await readFile(path,'utf8'),relative(ROOT,path));
}
export async function replay(id,start,end){
  const run=await findRun(id),files=(await readdir(run.path)).filter(f=>/^tube[12]_det\d+\.dat$/.test(f)).sort();
  const detectors=[];let totalIntensity=0,totalVariance=0,totalEvents=0,selectedBins=0;
  for(const file of files){
    const monitor=parseMonitor(await readFile(resolve(run.path,file),'utf8'),file);let intensity=0,variance=0,events=0,bins=0;
    monitor.axes.tof.forEach((t,j)=>{const left=t-monitor.axes.dt/2,right=t+monitor.axes.dt/2;if(left>=start-1e-12&&right<=end+1e-12){intensity+=monitor.intensity[j];variance+=monitor.error[j]**2;events+=monitor.events[j];bins++}});
    const m=file.match(/^tube(\d)_det(\d+)\.dat$/);detectors.push({monitor:file.slice(0,-4),tube:Number(m[1]),channel:Number(m[2]),intensity,error:Math.sqrt(variance),events,bins});
    totalIntensity+=intensity;totalVariance+=variance;totalEvents+=events;selectedBins+=bins;
  }
  return {runId:id,timeStartS:start,timeEndS:end,selection:'complete bins whose edges lie inside the requested interval',detectors,totals:{intensity:totalIntensity,error:Math.sqrt(totalVariance),events:totalEvents,selectedBins}};
}

export async function powderMap(id,{nq=72,ne=72,roi=null}={}){
  const run=await findRun(id),p=run.parameters;
  const required=['d_source_guide','guide_length','d_guide_sample','d_sample_analyser','analyser_detector_distance','analyser_d','lambda_f','pulse_length','moderator_tau','moderator_n','lambda_min','lambda_max','detector_x'];
  const missing=required.filter(k=>!Number.isFinite(p[k]));if(missing.length)throw Object.assign(new Error(`Missing reduction parameters: ${missing.join(', ')}`),{status:422});
  const Li=p.d_source_guide+p.guide_length+p.d_guide_sample,A5=Math.asin(p.lambda_f/(2*p.analyser_d));
  if(!(Li>0&&Number.isFinite(A5)))throw Object.assign(new Error('Invalid school reduction geometry'),{status:422});
  const Lf=p.d_sample_analyser+p.analyser_detector_distance/Math.sin(2*A5),t0=p.pulse_length/2+p.moderator_tau*(p.moderator_n+1)/p.moderator_n,delta=Math.atan((p.detector_x/4+.0001)/Lf),kf=2*Math.PI/p.lambda_f,Ef=81.8042/p.lambda_f**2;
  const points=[];let excluded=0,inputIntensity=0,retainedIntensity=0;
  for(let channel=0;channel<30;channel++)for(const tube of [1,2]){
    let m;try{m=await monitorData(id,`tube${tube}_det${channel}`)}catch{continue}
    const angle=(p.offset??0)*Math.PI/180+4*channel*Math.PI/180+(tube===1?delta:-delta);
    for(let j=0;j<m.shape.nt;j++){
      const I=m.intensity[j],err=m.error[j],N=m.events[j],tof=m.axes.tof[j],ti=tof-t0-Lf*p.lambda_f/3956.0346,lambdaI=3956.0346*ti/Li;inputIntensity+=I;
      if(!(ti-m.axes.dt/2>0&&lambdaI>=p.lambda_min&&lambdaI<=p.lambda_max)){excluded++;continue}
      const ki=2*Math.PI/lambdaI,q=Math.sqrt(ki**2+kf**2-2*ki*kf*Math.cos(angle)),hw=81.8042/lambdaI**2-Ef;
      const low=3956.0346*(ti-m.axes.dt/2)/Li,high=3956.0346*(ti+m.axes.dt/2)/Li,dE=81.8042*(1/low**2-1/high**2);
      points.push({channel,tube,bin:j,tof,q,hw,I,variance:err**2,N,dE,IperMeV:dE>0?I/dE:0});retainedIntensity+=I;
    }
  }
  if(!points.length)throw Object.assign(new Error('No physical source-band bins remain after TOF inversion'),{status:422});
  const qMin=Math.min(...points.map(x=>x.q)),qMax=Math.max(...points.map(x=>x.q)),eMin=Math.min(...points.map(x=>x.hw)),eMax=Math.max(...points.map(x=>x.hw));
  const I=Array(nq*ne).fill(0),variance=Array(nq*ne).fill(0),density=Array(nq*ne).fill(0),densityVariance=Array(nq*ne).fill(0),events=Array(nq*ne).fill(0),contributors=Array(nq*ne).fill(0);
  for(const x of points){const qi=Math.min(nq-1,Math.max(0,Math.floor((x.q-qMin)/(qMax-qMin||1)*nq))),ei=Math.min(ne-1,Math.max(0,Math.floor((x.hw-eMin)/(eMax-eMin||1)*ne))),k=ei*nq+qi;I[k]+=x.I;variance[k]+=x.variance;if(x.dE>0){density[k]+=x.I/x.dE;densityVariance[k]+=x.variance/x.dE**2}events[k]+=x.N;contributors[k]++}
  let roiResult=null;if(roi){const selected=points.filter(x=>x.q>=roi.qMin&&x.q<=roi.qMax&&x.hw>=roi.eMin&&x.hw<=roi.eMax),sum=selected.reduce((a,x)=>({intensity:a.intensity+x.I,variance:a.variance+x.variance,events:a.events+x.N}),{intensity:0,variance:0,events:0});roiResult={bounds:roi,records:selected.slice(0,5000).map(x=>({channel:x.channel,tube:x.tube,tofBin:x.bin,tofS:x.tof,qAinv:x.q,energyMeV:x.hw,intensity:x.I,error:Math.sqrt(x.variance),events:x.N,energyBinWidthMeV:x.dE})),truncated:selected.length>5000,totalRecords:selected.length,totals:{intensity:sum.intensity,error:Math.sqrt(sum.variance),events:sum.events}}}
  return {runId:id,classification:'REDUCED ARCHIVED HISTOGRAM',method:'school central-ray powder reduction; raw McStas intensity preserved',geometry:{Li,Lf,t0,A5,lambdaF:p.lambda_f,Ef,tubeAngularCorrectionRad:delta},axes:{qEdges:Array.from({length:nq+1},(_,i)=>qMin+i*(qMax-qMin)/nq),energyEdges:Array.from({length:ne+1},(_,i)=>eMin+i*(eMax-eMin)/ne)},shape:{nq,ne},intensity:I,error:variance.map(Math.sqrt),intensityPerMeV:density,errorPerMeV:densityVariance.map(Math.sqrt),densityMethod:'each source TOF bin divided by its energy width calculated from transformed TOF bin edges before aggregation',events,contributors,roi:roiResult,summary:{inputBins:points.length+excluded,retainedBins:points.length,excludedBins:excluded,inputIntensity,retainedIntensity,correctionsPerformed:['height-bin sum','uncertainty quadrature','nominal tube angular correction','TOF inversion','optional per-meV density from transformed TOF-bin edges'],correctionsNotPerformed:['background','detector efficiency','absorption','solid angle','absolute calibration']}};
}

export async function resolutionProfile(id,{bins=280}={}){
  if(!Number.isInteger(bins)||bins<80||bins>600)throw Object.assign(new Error('Resolution bins must be an integer from 80 to 600'),{status:400});
  const run=await findRun(id),map=await powderMap(id,{nq:40,ne:bins}),intensity=Array(bins).fill(0),variance=Array(bins).fill(0);
  for(let e=0;e<bins;e++)for(let q=0;q<map.shape.nq;q++){const k=e*map.shape.nq+q;intensity[e]+=map.intensity[k];variance[e]+=map.error[k]**2}
  const energyMeV=Array.from({length:bins},(_,i)=>(map.axes.energyEdges[i]+map.axes.energyEdges[i+1])/2),error=variance.map(Math.sqrt),target=Number.isFinite(run.parameters?.sample_E_tun)?run.parameters.sample_E_tun:null;
  const fit=fitSkewedGaussian(energyMeV,intensity,error,{centerMeV:target??undefined,halfWindowMeV:1.2});
  return {runId:id,classification:'ARCHIVED HISTOGRAM FIT',targetEnergyMeV:target,profile:{energyMeV,intensity,error},fit,provenance:'summed reduced McStas tube intensity; school central-ray TOF inversion',limitations:['skewed Gaussian is an empirical peak model','fit parameter covariance is not estimated','reported FWHM applies only to this stored run and reduction','no background, detector-efficiency or absolute-calibration correction']};
}

async function summedSpectrum(id){
  const run=await findRun(id),files=(await readdir(run.path)).filter(f=>/^tube[12]_det\d+\.dat$/.test(f)).sort();let axes=null,I=null,V=null,N=null;
  for(const file of files){const m=parseMonitor(await readFile(resolve(run.path,file),'utf8'),file);if(!axes){axes=m.axes;I=Array(m.shape.nt).fill(0);V=Array(m.shape.nt).fill(0);N=Array(m.shape.nt).fill(0)}if(m.shape.nt!==I.length||Math.abs(m.axes.tmin-axes.tmin)>1e-12||Math.abs(m.axes.tmax-axes.tmax)>1e-12)throw Object.assign(new Error('Monitor axes differ inside run'),{status:422});for(let j=0;j<I.length;j++){I[j]+=m.intensity[j];V[j]+=m.error[j]**2;N[j]+=m.events[j]}}
  return {tofS:axes?.tof??[],dtS:axes?.dt??null,intensity:I??[],error:(V??[]).map(Math.sqrt),events:N??[]};
}

export async function compareRuns(ids){
  if(!Array.isArray(ids)||ids.length<2||ids.length>4)throw Object.assign(new Error('Compare two to four runs'),{status:400});
  const details=await Promise.all(ids.map(findRun)),spectra=await Promise.all(ids.map(summedSpectrum));
  const keys=[...new Set(details.flatMap(r=>Object.keys(r.parameters||{})))].sort(),differences=keys.map(key=>({parameter:key,values:details.map(r=>r.parameters?.[key]??null)})).filter(row=>new Set(row.values.map(String)).size>1);
  return {classification:'ARCHIVED MCCODE RUN COMPARISON',runs:details.map((r,i)=>({id:r.id,name:r.name,relativePath:r.relativePath,ncount:r.simulation?.ncount??null,parameters:r.parameters,spectrum:spectra[i]})),parameterDifferences:differences,normalizations:['raw weighted intensity','per Ncount (explicit comparison only)'],warning:'McStas intensity is already normalized; raw mode does not divide by event count or Ncount.'};
}

export const security={ROOT,ALLOWED,canonicalAllowed};
