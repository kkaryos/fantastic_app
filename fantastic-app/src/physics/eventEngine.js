import {sourcePosition,guideBounds,emissionCenterS,nominalL1} from '../config/fantasticGeometry.js';
import {V,add,scale,sub,unit,distance,lerp,scatteringDirection} from './geometry.js';
import {analyserPosition,radial,tangential,detectorGeometry,filterPosition} from './geometry.js';
import {braggAngle,normalForPath,planeBraggAngle,reflect} from './bragg.js';
import {curvedSurfacePoint} from './analyserShape.js';
import {timedSegments,positionAt} from './tof.js';
import {speed,energy,processType} from './neutron.js';
import {momentumTransfer,crystalQ,hklFromUB} from './scattering.js';
let nextId=1;
export function filterTransmission(lambdaA,filter){if(!filter)return 1;const t=filter.transmission;return t.max/(1+Math.exp((t.centerA-lambdaA)/t.softnessA))}
export function makeEvent(g,{lambdaI=3,lambdaF=g.analyser.finalWavelengthA,channel=15,tube=1,segmentY=0,focused=true,A3Rad=0,UB=null,emissionS=emissionCenterS(g),filterEnabled=!!g.filters,absorbAtFilter=false}={}){
  const id=nextId++,bragg=braggAngle(lambdaF,g.analyser.dSpacingA),origin=V(),src=sourcePosition(g),bounds=guideBounds(g),entrance=V(0,0,bounds.entranceZ),exit=V(0,0,bounds.exitZ);
  const base=analyserPosition(g,channel),analyser=focused&&segmentY?curvedSurfacePoint(g,channel,bragg,segmentY):add(base,V(0,segmentY,0));
  const geom=detectorGeometry(g,channel,bragg),filterBase=filterPosition(g,channel),filter=filterBase?lerp(origin,analyser,g.filters.radiusM/g.analyser.radiusM):null;
  const tan=tangential(g,channel),target=add(geom.centralRayHit,scale(tan,(tube===1?1:-1)*(g.detector.pairGapM/2+g.detector.illustrativeTargetInsetM)));
  const centralNormal=normalForPath(origin,base,target),normal=focused?normalForPath(origin,analyser,target):centralNormal;
  const incoming=unit(sub(analyser,origin)),outgoing=reflect(incoming,normal);
  let detectorHit=target;
  if(!focused&&Math.abs(outgoing.y)>1e-10){const s=(-g.detector.armVerticalSeparationM-analyser.y)/outgoing.y;if(s>0)detectorHit=add(analyser,scale(outgoing,s))}
  const radialHit=distance(geom.center,detectorHit);
  const relative=sub(detectorHit,geom.center),axial=relative.x*geom.axis.x+relative.y*geom.axis.y+relative.z*geom.axis.z;
  const tangentOffset=relative.x*tan.x+relative.y*tan.y+relative.z*tan.z;
  const tubeOffset=g.detector.pairCombinedWidthM/4+g.detector.pairGapM/2;
  const withinTube=Math.abs(axial)<=geom.activeHalfLength&&Math.abs(tangentOffset-(tube===1?tubeOffset:-tubeOffset))<=g.detector.pairCombinedWidthM/4&&Math.abs(detectorHit.y+g.detector.armVerticalSeparationM)<.002;
  const actualBragg=planeBraggAngle(incoming,normal),braggDeviation=actualBragg-bragg;
  const mosaicRad=g.analyser.mosaicArcmin*Math.PI/(180*60);
  const braggAccepted=Math.abs(braggDeviation)<=Math.max(mosaicRad*1.2,.009);
  const absorbFilter=Boolean(filterEnabled&&g.filters&&absorbAtFilter);
  const withinAnalyser=Math.abs(segmentY)<=g.analyser.heightM/2;
  const detected=!absorbFilter&&withinAnalyser&&withinTube&&braggAccepted;
  const points=[src,entrance,exit,origin];const states=['SOURCE','GUIDE','INCIDENT'];
  if(filterEnabled&&filter){points.push(filter);states.push('SCATTERED')}
  if(!absorbFilter){points.push(analyser);states.push(filterEnabled&&filter?'FILTER':'SCATTERED');if(detected){points.push(detectorHit);states.push('REFLECTED')}}
  const lambdas=points.slice(1).map((_,i)=>i<3?lambdaI:lambdaF);
  const segments=timedSegments(points,lambdas,emissionS).map((s,i)=>({...s,state:states[i]}));
  const finalTimeS=segments.at(-1).endS;
  const interaction=(index,state,reason='')=>({state,position:points[index],timeS:index?segments[index-1].endS:emissionS,reason});
  const history=[interaction(0,'SOURCE'),interaction(1,'GUIDE'),interaction(2,'INCIDENT'),interaction(3,'SAMPLE')];
  let pointIndex=4;
  if(filterEnabled&&filter)history.push(interaction(pointIndex++,absorbFilter?'ABSORBED':'FILTER',absorbFilter?'illustrative filter rejection':''));
  if(!absorbFilter){history.push(interaction(pointIndex++,detected?'ANALYSER':'ABSORBED',detected?'':!withinAnalyser?'missed analyser height':!braggAccepted?'outside model mosaic acceptance':'missed active tube'));if(detected)history.push(interaction(pointIndex,'DETECTED'))}
  const q=momentumTransfer(lambdaI,lambdaF,sub(analyser,origin));
  const qc=crystalQ(q.q,A3Rad),hkl=hklFromUB(qc,UB);
  return {id,provenance:'synthetic education',channel,tube,weight:1,lambdaI,lambdaF,initialVelocity:V(0,0,speed(lambdaI)),energyI:energy(lambdaI),energyF:energy(lambdaF),deltaE:q.deltaE,process:processType(lambdaI,lambdaF),emissionS,points,segments,history,finalTimeS,detected,absorbed:!detected,absorptionReason:absorbFilter?'illustrative filter rejection':!withinAnalyser?'missed analyser height':!braggAccepted?'outside model mosaic acceptance':!withinTube?'missed active tube':'',sample:origin,analyser,filter,detector:detectorHit,normal,braggAngle:bragg,actualBragg,braggDeviation,reflectedDirection:outgoing,scatteredDirection:incoming,secondarySA:distance(origin,analyser),secondaryAD:detected?distance(analyser,detectorHit):distance(analyser,target),q,qCrystal:qc,hkl,L1:nominalL1(g),filterTransmission:filterTransmission(lambdaF,g.filters)};
}
export function makeFreeScatterEvent(g,{lambdaI=3,lambdaF=g.analyser.finalWavelengthA,alphaRad=0,phiRad=0,A3Rad=0,UB=null,emissionS=emissionCenterS(g)}={}){
  const src=sourcePosition(g),bounds=guideBounds(g),direction=scatteringDirection(alphaRad,phiRad),endpoint=scale(direction,Math.max(1,g.analyser.radiusM*1.35));
  const points=[src,V(0,0,bounds.entranceZ),V(0,0,bounds.exitZ),V(),endpoint],segments=timedSegments(points,[lambdaI,lambdaI,lambdaI,lambdaF],emissionS).map((s,i)=>({...s,state:['SOURCE','GUIDE','INCIDENT','SCATTERED'][i]}));
  const q=momentumTransfer(lambdaI,lambdaF,direction),qc=crystalQ(q.q,A3Rad),hkl=hklFromUB(qc,UB);
  return{id:nextId++,provenance:'synthetic free-scattering ray',channel:-1,tube:0,weight:1,lambdaI,lambdaF,initialVelocity:V(0,0,speed(lambdaI)),energyI:energy(lambdaI),energyF:energy(lambdaF),deltaE:q.deltaE,emissionS,points,segments,history:[{state:'SOURCE',position:src,timeS:emissionS},{state:'SAMPLE',position:V(),timeS:segments[2].endS},{state:'ABSORBED',position:endpoint,timeS:segments.at(-1).endS,reason:'no analyser on this direction'}],finalTimeS:segments.at(-1).endS,detected:false,absorbed:true,absorptionReason:'no analyser on this direction',sample:V(),analyser:null,detector:null,scatteredDirection:direction,secondarySA:0,secondaryAD:0,q,qCrystal:qc,hkl,L1:nominalL1(g)}
}
export function eventAt(event,t){const s=event.segments.find(x=>t>=x.startS&&t<=x.endS);if(t<event.emissionS)return {position:event.points[0],state:'SOURCE',velocity:V(0,0,0),lambdaA:event.lambdaI,timeS:t};if(!s)return {position:event.points.at(-1),state:event.detected?'DETECTED':'ABSORBED',velocity:V(0,0,0),lambdaA:event.lambdaF,timeS:t};return{position:positionAt(event.segments,t),state:s.state,velocity:scale(unit(sub(s.end,s.start)),s.velocityMps??speed(s.lambdaA)),lambdaA:s.lambdaA,timeS:t}}
export function createModeEvents(g,mode,settings){
  const {lambdaI,lambdaF,channel,A3Rad,focused}=settings;
  const base={lambdaI,lambdaF,channel,tube:settings.tube||1,A3Rad,UB:settings.UB||null,focused,
    filterEnabled:settings.filterEnabled,segmentY:g.analyser.radiusM*Math.tan(settings.phiRad||0)};
  if(mode==='bank'){
    const waveCount=Math.ceil(g.analyser.count/(settings.bankBatchSize||6));
    // Separate neighbouring channels and the two tubes in time so each ball
    // has a readable path. These offsets are illustrative emission times.
    const prototype=makeEvent(g,base),sampleS=prototype.history.find(h=>h.state==='SAMPLE').timeS;
    const spacingS=prototype.finalTimeS-sampleS+.0005;
    return Array.from({length:g.analyser.count*2},(_,i)=>{
      const eventChannel=i%g.analyser.count,tube=Math.floor(i/g.analyser.count)+1;
      const wave=eventChannel%waveCount+(tube-1)*waveCount;
      return {...makeEvent(g,{...base,channel:eventChannel,tube,
        emissionS:emissionCenterS(g)+wave*spacingS,absorbAtFilter:false}),presentationWave:wave};
    });
  }
  if(mode==='single')return [makeEvent(g,base)];
  if(mode==='multi')return Array.from({length:5},(_,i)=>g.source.bandA[0]+(g.source.bandA[1]-g.source.bandA[0])*i/4)
    .map((li,i)=>makeEvent(g,{...base,lambdaI:li,channel:(channel+i)%g.analyser.count,emissionS:emissionCenterS(g)+i*.000025}));
  if(mode==='pulse'||mode==='train'){
    // One representative history for each tube in every analyser channel. The
    // histories retain physical segment lengths/times; their number is a visual
    // sampling choice and never implies a measured detector count.
    const perPulse=g.analyser.count*2,total=perPulse*(mode==='train'?3:1);
    return Array.from({length:total},(_,n)=>{
    const i=n%perPulse,pulse=Math.floor(n/perPulse),eventChannel=i%g.analyser.count,tube=Math.floor(i/g.analyser.count)+1;
    const li=g.source.bandA[0]+(i+.5)/perPulse*(g.source.bandA[1]-g.source.bandA[0]);
    const trans=filterTransmission(lambdaF,g.filters);
    return makeEvent(g,{...base,lambdaI:li,channel:eventChannel,tube,
      emissionS:emissionCenterS(g)+pulse/g.source.frequencyHz+(i%12)*.000018,segmentY:focused?((i%7)-3)*g.analyser.heightM/28:0,
      absorbAtFilter:Boolean(g.filters&&((i*17)%perPulse)/perPulse>trans)});
    });
  }
  if(mode==='analyser-scan'){
    const requested=[3.8,4.2,5.0],choices=requested.filter(value=>value<=2*g.analyser.dSpacingA);
    return Array.from({length:g.analyser.count*2},(_,i)=>{
      const eventChannel=i%g.analyser.count,tube=Math.floor(i/g.analyser.count)+1;
      return makeEvent(g,{...base,channel:eventChannel,tube,lambdaF:choices[eventChannel%choices.length],
        emissionS:emissionCenterS(g)+(i%10)*.000018,segmentY:focused?((eventChannel%5)-2)*g.analyser.heightM/24:0,
        absorbAtFilter:false});
    });
  }
  if(mode==='channels')return Array.from({length:g.analyser.count},(_,i)=>makeEvent(g,{...base,channel:i,emissionS:emissionCenterS(g)+i*.000003}));
  if(mode==='focus')return[-.45,0,.45].map((f,i)=>makeEvent(g,{...base,segmentY:f*g.analyser.heightM,emissionS:emissionCenterS(g)+i*.00002}));
  if(mode==='free'){
    const pairs=[[-110,0],[-55,0],[55,0],[130,0],[30,1],[-30,-1]];
    const custom=makeFreeScatterEvent(g,{lambdaI,lambdaF,alphaRad:settings.freeAlphaRad||0,phiRad:settings.phiRad||0,A3Rad,UB:settings.UB||null});
    return [custom,...pairs.map(([a,p],i)=>makeFreeScatterEvent(g,{lambdaI,lambdaF,alphaRad:a*Math.PI/180,
      phiRad:p*Math.PI/180,A3Rad,UB:settings.UB||null,emissionS:emissionCenterS(g)+i*.00002}))];
  }
  return [makeEvent(g,base)];
}
