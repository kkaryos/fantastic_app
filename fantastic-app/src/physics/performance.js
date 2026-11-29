import {radians} from './geometry.js';

export function chopperWindowUs(openingDeg,frequencyHz){
  if(!(openingDeg>0&&openingDeg<=360&&frequencyHz>0))throw Error('Chopper opening and frequency must be positive');
  return 1e6*openingDeg/(360*frequencyHz);
}
export function approximateRelativeWavelengthResolution(openingDeg,frequencyHz,flightPathM,wavelengthA){
  if(!(flightPathM>0&&wavelengthA>0))throw Error('Flight path and wavelength must be positive');
  return chopperWindowUs(openingDeg,frequencyHz)/(252.78*flightPathM*wavelengthA);
}
export function sourceArrivalMs(distanceM,wavelengthA,emissionMs=0){
  if(!(distanceM>=0&&wavelengthA>0&&emissionMs>=0))throw Error('Source-flight values must be physical');
  return emissionMs+1000*distanceM*wavelengthA/3956.0346;
}
export function pulseFrameAt(distanceM,wavelengthA,emissionMs,frequencyHz){
  if(!(frequencyHz>0))throw Error('Source frequency must be positive');
  const absoluteMs=sourceArrivalMs(distanceM,wavelengthA,emissionMs),periodMs=1000/frequencyHz,frame=Math.floor(absoluteMs/periodMs);
  return {absoluteMs,periodMs,frame,withinFrameMs:absoluteMs-frame*periodMs};
}
export function chopperOpenAt(arrivalMs,{frequencyHz,openingDeg,phaseDeg=0}){
  if(!(arrivalMs>=0&&frequencyHz>0&&openingDeg>=0&&openingDeg<=360&&Number.isFinite(phaseDeg)))throw Error('Chopper timing values must be physical');
  const periodMs=1000/frequencyHz,durationMs=periodMs*openingDeg/360,startMs=((phaseDeg%360)+360)%360/360*periodMs,relative=((arrivalMs-startMs)%periodMs+periodMs)%periodMs;
  return {open:relative<=durationMs+1e-12,periodMs,durationMs,startMs,relativeMs:relative};
}
export function slitOpeningM(sampleSizeM,slitToSampleM,divergenceDeg){
  if(!(sampleSizeM>0&&slitToSampleM>0&&divergenceDeg>=0))throw Error('Slit geometry values must be physical');
  return sampleSizeM+2*slitToSampleM*Math.tan(radians(divergenceDeg));
}
export function minimumDivergenceDeg(sampleSizeM,slitToSampleM){
  if(!(sampleSizeM>0&&slitToSampleM>0))throw Error('Sample size and slit distance must be positive');
  return Math.atan(sampleSizeM/(2*slitToSampleM))*180/Math.PI;
}
export function verticalFocusingRadiusM(Z1M,Z2M,A5Rad){
  if(!(Z1M>0&&Z2M>0&&A5Rad>0&&A5Rad<Math.PI/2))throw Error('Focusing distances and Bragg angle must be physical');
  return 2*Math.sin(A5Rad)/(1/Z1M+1/Z2M);
}
export const guideMisalignmentStudy={alignedMean:0.701,misalignedMean:0.684,limitMm:0.2,sections:14};
export const guideRelativeLoss=()=>100*(guideMisalignmentStudy.alignedMean-guideMisalignmentStudy.misalignedMean)/guideMisalignmentStudy.alignedMean;
export function seededGuideOffsets(sections=guideMisalignmentStudy.sections,limitM=guideMisalignmentStudy.limitMm/1000,seed=2026){
  if(!Number.isInteger(sections)||sections<1||!(limitM>=0)||!Number.isFinite(seed))throw Error('Guide perturbation settings must be finite and physical');
  let value=(Math.trunc(seed)>>>0)||1;
  const next=()=>((value=(Math.imul(1664525,value)+1013904223)>>>0)/4294967296*2-1)*limitM;
  return Array.from({length:sections},(_,index)=>({
    index,
    entrance:{xM:next(),yM:next()},
    exit:{xM:next(),yM:next()}
  }));
}
export function paperPscFluxReductionPercent(openingDeg,frequencyHz){
  if(openingDeg!==14)return null;
  return ({50:35,100:60,250:85})[frequencyHz]??null;
}
