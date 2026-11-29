import {makeEvent} from '../physics/eventEngine.js';
import {nominalL1,emissionCenterS} from '../config/fantasticGeometry.js';
import {reconstruct} from '../physics/tof.js';
import {braggAngle,normalForPath,planeBraggAngle} from '../physics/bragg.js';
import {detectorGeometry,V,sub,scale,unit,distance} from '../physics/geometry.js';
import {energy} from '../physics/neutron.js';
import {momentumTransfer,crystalQ} from '../physics/scattering.js';

const finitePositive=x=>Number.isFinite(x)&&x>0;
const validIndex=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;

/** Explicit JSON points remain the authority for geometry and timing. */
function importTrajectory(item,index,g){
  if(!Array.isArray(item.points)||item.points.length<2)throw Error(`Event ${index+1} needs points`);
  const points=item.points.map(p=>({x:Number(p.x??p.position?.[0]),y:Number(p.y??p.position?.[1]),z:Number(p.z??p.position?.[2]),timeS:Number(p.timeS??p.time_s)}));
  if(points.some(p=>Object.values(p).some(v=>!Number.isFinite(v))))throw Error(`Event ${index+1} has invalid coordinates/time`);
  for(let j=1;j<points.length;j++)if(points[j].timeS<=points[j-1].timeS||distance(points[j],points[j-1])<=0)throw Error(`Event ${index+1} needs increasing times and distinct points`);
  const lambdaI=Number(item.lambdaI??item.lambda_i_A??item.lambdaA);
  const lambdaF=Number(item.lambdaF??item.lambda_f_A??g.analyser.finalWavelengthA);
  if(!finitePositive(lambdaI)||!finitePositive(lambdaF))throw Error(`Event ${index+1} needs positive incident and final wavelengths`);
  const candidate=points.slice(0,-1).map((p,i)=>({i,d:distance(p,V())})).sort((a,b)=>a.d-b.d)[0];
  const sampleIndex=validIndex(Number(item.sampleIndex),points.length-1)?Number(item.sampleIndex):candidate.d<=Math.max(.05,g.sample.radiusM*5)?candidate.i:-1;
  let analyserIndex=validIndex(Number(item.analyserIndex),points.length-1)?Number(item.analyserIndex):-1;
  if(analyserIndex<0&&Array.isArray(item.states))analyserIndex=item.states.findIndex(s=>s==='REFLECTED');
  if(analyserIndex<0&&points.length===4&&sampleIndex===1)analyserIndex=2;
  if(analyserIndex<=sampleIndex||analyserIndex>=points.length-1)analyserIndex=-1;
  const segments=points.slice(1).map((p,j)=>({start:points[j],end:p,startS:points[j].timeS,endS:p.timeS,
    lengthM:distance(points[j],p),velocityMps:distance(points[j],p)/(p.timeS-points[j].timeS),lambdaA:sampleIndex<0||j<sampleIndex?lambdaI:lambdaF,
    state:item.states?.[j]||(sampleIndex<0||j<sampleIndex?'INCIDENT':analyserIndex<0||j<analyserIndex?'SCATTERED':'REFLECTED')}));
  const sample=sampleIndex>=0?points[sampleIndex]:null;
  const analyser=analyserIndex>=0?points[analyserIndex]:null;
  const detector=points.at(-1);
  const q=sample?momentumTransfer(lambdaI,lambdaF,sub(points[sampleIndex+1],sample)):null;
  const qCrystal=q?crystalQ(q.q,g.sample.rotationYRad):null;
  const L1=sample?segments.slice(0,sampleIndex).reduce((sum,s)=>sum+s.lengthM,0):null;
  const secondarySA=analyser?segments.slice(sampleIndex,analyserIndex).reduce((sum,s)=>sum+s.lengthM,0):null;
  const secondaryAD=analyser?segments.slice(analyserIndex).reduce((sum,s)=>sum+s.lengthM,0):null;
  const normal=analyser?normalForPath(sample,analyser,detector):null;
  const weight=Number(item.weight??1);
  if(!Number.isFinite(weight)||weight<0)throw Error(`Event ${index+1} has invalid weight`);
  const detected=item.detected!==false;
  const history=points.map((p,j)=>({position:p,timeS:p.timeS,state:j===0?'SOURCE':j===points.length-1?(detected?'DETECTED':'ABSORBED'):j===sampleIndex?'SAMPLE':j===analyserIndex?'ANALYSER':j<sampleIndex?'INCIDENT':'SCATTERED'}));
  return{id:String(item.id??`import-${index}`),provenance:'imported trajectory',channel:Number(item.channel??-1),tube:Number(item.tube??0),
    lambdaI,lambdaF,initialVelocity:scale(unit(sub(points[1],points[0])),segments[0].velocityMps),energyI:energy(lambdaI),energyF:energy(lambdaF),deltaE:energy(lambdaI)-energy(lambdaF),weight,
    points,segments,history,emissionS:points[0].timeS,finalTimeS:points.at(-1).timeS,
    detected,absorbed:!detected,absorptionReason:detected?'':'provided as undetected',
    sample,analyser,detector,scatteredDirection:q?unit(sub(points[sampleIndex+1],sample)):null,
    normal,braggAngle:braggAngle(lambdaF,g.analyser.dSpacingA),actualBragg:normal?planeBraggAngle(sub(analyser,sample),normal):null,
    secondarySA,secondaryAD,L1,q,qCrystal,hkl:null};
}

/** Reduced McStas rows are weighted detector bins; their unknown microscopic
 * trajectories are displayed as labelled nominal central rays. */
function importReducedCSV(text,g){
  const rows=text.trim().split(/\r?\n/).filter(x=>x&&!x.startsWith('#'));
  const header=rows.shift()?.split(',').map(s=>s.trim());
  if(!header?.includes('tof_s')||!header.includes('channel'))throw Error('CSV needs tof_s and channel columns');
  const col=name=>header.indexOf(name),count=Math.min(500,rows.length),events=[];
  for(let i=0;i<count;i++){
    const row=rows[count===1?0:Math.round(i*(rows.length-1)/(count-1))],fields=row.split(',');
    const channel=Number(fields[col('channel')]),tube=col('tube')>=0?Number(fields[col('tube')]):1,tof=Number(fields[col('tof_s')]);
    if(!validIndex(channel,g.analyser.count)||!finitePositive(tof)||![1,2].includes(tube))continue;
    const lambdaF=col('lambda_f_A')>=0?Number(fields[col('lambda_f_A')]):g.analyser.finalWavelengthA;
    if(!finitePositive(lambdaF))continue;
    const angle=braggAngle(lambdaF,g.analyser.dSpacingA),det=detectorGeometry(g,channel,angle),t0=emissionCenterS(g);
    let lambdaI=col('lambda_i_A')>=0?Number(fields[col('lambda_i_A')]):NaN;
    if(!finitePositive(lambdaI))try{lambdaI=reconstruct(tof,t0,nominalL1(g),g.analyser.radiusM,det.rayLength,lambdaF).lambdaI}catch{continue}
    if(!finitePositive(lambdaI))continue;
    const weight=col('events')>=0?Number(fields[col('events')]):1;
    if(!Number.isFinite(weight)||weight<0)continue;
    const e=makeEvent(g,{lambdaI,lambdaF,channel,tube,emissionS:t0});
    e.provenance='imported detector bin; nominal trajectory';
    e.sourceTofS=tof;
    e.weight=weight;
    e.detected=true;
    e.absorbed=false;
    events.push(e);
  }
  return events;
}

export function importEvents(text,filename,g){
  if(filename.toLowerCase().endsWith('.json')){
    const data=JSON.parse(text),list=Array.isArray(data)?data:data.events;
    if(!Array.isArray(list))throw Error('Expected an events array');
    return list.slice(0,500).map((item,i)=>importTrajectory(item,i,g));
  }
  return importReducedCSV(text,g);
}
