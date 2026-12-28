// Plain-language wording for students and visitors. This module holds no DOM
// access and changes no physics; it only describes events that already exist.

/** The nine neutron views offered in the bottom bar. */
export const modeInfo={
  bank:{name:'All channels, group by group',note:'Neutrons fly from the sample to every analyser channel and both detector tubes, a few channels at a time.'},
  single:{name:'One neutron',note:'One neutron travels to the channel and tube you chose.'},
  multi:{name:'Five incoming wavelengths',note:'Five neutrons with different incoming wavelengths. Shorter wavelengths fly faster and arrive first.'},
  pulse:{name:'One pulse (60 neutrons)',note:'One source pulse with a spread of incoming wavelengths, one neutron for each detector tube.'},
  train:{name:'Three pulses (180 neutrons)',note:'Three source pulses in a row. The source frequency sets the time between them.'},
  channels:{name:'One neutron per channel',note:'Thirty neutrons leave the sample together, one for each analyser channel.'},
  'analyser-scan':{name:'Analysers tuned to 3 wavelengths',note:'Neighbouring analysers are tilted differently, so they select 3.8, 4.2 or 5.0 Å.'},
  focus:{name:'Three heights on one analyser',note:'Three neutrons hit the bottom, middle and top of one analyser. Compare flat and curved crystals.'},
  free:{name:'Any direction',note:'Neutrons leave the sample in free directions, where there is no analyser to catch them.'}
};

export const stateNames={SOURCE:'Leaving the source',GUIDE:'In the neutron guide',INCIDENT:'Approaching the sample',SAMPLE:'At the sample',
  SCATTERED:'Scattered by the sample',FILTER:'Through the filter',ANALYSER:'At the analyser',REFLECTED:'Reflected to the detector',
  DETECTED:'Detected',ABSORBED:'Stopped before a detector'};

const fixed=(x,n)=>Number(x).toFixed(n);

/** Short reason for one lost neutron. `event` is any event-engine history. */
export function lossReason(event){
  switch(event?.absorptionReason){
    case'illustrative filter rejection':return'Stopped by the filter';
    case'missed active tube':return'Missed the detector tubes';
    case'outside model mosaic acceptance':return'Hit the crystal at the wrong angle';
    case'missed analyser height':return'Passed above or below the analyser';
    case'no analyser on this direction':return'No analyser in this direction';
    case'provided as undetected':return'Marked as not detected in your file';
    default:return'Did not reach a detector';
  }
}

const advice={
  'illustrative filter rejection':(n,event)=>`${n} stopped in the filter, which lets through about ${fixed(100*event.filterTransmission,event.filterTransmission<.1?1:0)}% of neutrons at λf = ${fixed(event.lambdaF,2)} Å. A longer final wavelength passes more easily.`,
  'missed active tube':(n,event)=>`${n} missed the detector tubes: at λf = ${fixed(event.lambdaF,2)} Å the crystal reflects them past the end of the tubes. Set the final wavelength to 3.40 Å or more.`,
  'outside model mosaic acceptance':n=>`${n} hit the outer edge of the curved analyser, where the angle still differs too much from the selected one. From 3.40 to 4.90 Å, all three heights are reflected.`,
  'missed analyser height':n=>`${n} passed above or below the analyser crystal.`,
  'no analyser on this direction':n=>`${n} left in a direction without an analyser, so nothing sends them to a detector. Choose another neutron view to see detections.`,
  'provided as undetected':n=>`${n} are marked as not detected in your file.`
};

/** Null when every neutron reaches a detector; otherwise counts and reasons. */
export function lossSummary(events,{focused=false}={}){
  const lost=events.filter(e=>!e.detected);
  if(!lost.length)return null;
  const groups=new Map();
  for(const event of lost){const key=event.absorptionReason||'';groups.set(key,[...(groups.get(key)||[]),event])}
  const reasons=[...groups].map(([key,list])=>{
    if(key==='outside model mosaic acceptance'&&!focused)return `${list.length} hit the flat analyser above or below its centre, where the angle is wrong for reflection. Only the central one is reflected towards the tubes.`;
    return advice[key]?.(list.length,list[0])??`${list.length} did not reach a detector.`;
  });
  return {lost:lost.length,total:events.length,all:lost.length===events.length,
    title:`${lost.length} of ${events.length} ${events.length===1?'neutron':'neutrons'} will not reach a detector`,reasons};
}

/** Settings that the chosen neutron view overrides. A non-empty string is the
 * reason shown to the visitor next to the disabled control. */
export function overriddenSettings(mode){
  const spread=['multi','pulse','train'].includes(mode)?'Not used in this neutron view: it sends a spread of incoming wavelengths.':'';
  const tuned=mode==='analyser-scan'?'Not used in this neutron view: the analysers are set to 3.8, 4.2 and 5.0 Å.':'';
  const free=mode==='free'?'Not used in this neutron view: the neutrons do not go to an analyser.':'';
  return {lambdaI:spread,lambdaF:tuned,process:spread||tuned,channel:free,tubeSelect:free,focusMode:free};
}

/** Incoming wavelength for each kind of scattering, at an unchanged final one. */
export function incidentForProcess(process,lambdaF,bandA){
  const wanted=process==='elastic'?lambdaF:process==='loss'?lambdaF-1:lambdaF+1;
  return Math.max(bandA[0],Math.min(bandA[1],wanted));
}
