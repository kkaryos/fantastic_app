// Scientific wording for students and visitors. This module holds no DOM
// access and changes no physics; it only describes events that already exist.

/** The nine neutron views offered in the bottom bar. */
export const modeInfo={
  bank:{name:'All channels, group by group',note:'Neutrons scattered into every analyser channel and both detector tubes, shown in groups of channels.'},
  single:{name:'Single neutron',note:'One neutron trajectory in the selected channel and detector tube.'},
  multi:{name:'Five incident wavelengths',note:'Five neutrons with different incident wavelengths. The velocity is inversely proportional to λ, so short wavelengths arrive first.'},
  pulse:{name:'One pulse (60 neutrons)',note:'One polychromatic source pulse, sampled with one neutron per detector tube.'},
  train:{name:'Three pulses (180 neutrons)',note:'Three consecutive source pulses, separated by the source period 1/f.'},
  channels:{name:'One neutron per channel',note:'Thirty simultaneously scattered neutrons, one per analyser channel.'},
  'analyser-scan':{name:'Analysers set to three final wavelengths',note:'Adjacent analysers are set to different Bragg angles and select λf = 3.8, 4.2 or 5.0 Å.'},
  focus:{name:'Vertical focusing on one analyser',note:'Three neutrons strike the lower, central and upper part of one analyser. Compare the flat and the vertically focusing geometry.'},
  free:{name:'Arbitrary scattering direction',note:'Neutrons scattered into directions that no analyser covers.'}
};

export const stateNames={SOURCE:'Emission from the source',GUIDE:'Transport in the neutron guide',INCIDENT:'Incident on the sample',SAMPLE:'Scattering in the sample',
  SCATTERED:'Scattered by the sample',FILTER:'Transmission through the filter',ANALYSER:'Bragg reflection at the analyser',REFLECTED:'Reflected towards the detector',
  DETECTED:'Detected',ABSORBED:'Not detected'};

const fixed=(x,n)=>Number(x).toFixed(n);

/** Short reason for one lost neutron. `event` is any event-engine history. */
export function lossReason(event){
  switch(event?.absorptionReason){
    case'illustrative filter rejection':return'Removed by the filter';
    case'missed active tube':return'Outside the detector active length';
    case'outside model mosaic acceptance':return'Outside the mosaic acceptance';
    case'missed analyser height':return'Outside the analyser height';
    case'no analyser on this direction':return'Outside the analyser coverage';
    case'provided as undetected':return'Flagged as undetected in the imported file';
    default:return'Not detected';
  }
}

const advice={
  'illustrative filter rejection':(n,event)=>`${n} removed by the filter, whose modelled transmission is about ${fixed(100*event.filterTransmission,event.filterTransmission<.1?1:0)}% at λf = ${fixed(event.lambdaF,2)} Å. The transmission increases with wavelength.`,
  'missed active tube':(n,event)=>`${n} outside the detector active length: at λf = ${fixed(event.lambdaF,2)} Å the reflected beam intersects the detector plane beyond the end of the tubes. Detection requires λf of 3.40 Å or more.`,
  'outside model mosaic acceptance':n=>`${n} outside the mosaic acceptance: near the edge of the curved analyser the local angle of incidence deviates too far from the Bragg angle. From 3.40 to 4.90 Å, all three heights satisfy the condition.`,
  'missed analyser height':n=>`${n} outside the analyser height.`,
  'no analyser on this direction':n=>`${n} scattered into directions outside the analyser coverage and cannot be detected.`,
  'provided as undetected':n=>`${n} flagged as undetected in the imported file.`
};

/** Null when every neutron reaches a detector; otherwise counts and reasons. */
export function lossSummary(events,{focused=false}={}){
  const lost=events.filter(e=>!e.detected);
  if(!lost.length)return null;
  const groups=new Map();
  for(const event of lost){const key=event.absorptionReason||'';groups.set(key,[...(groups.get(key)||[]),event])}
  const reasons=[...groups].map(([key,list])=>{
    if(key==='outside model mosaic acceptance'&&!focused)return `${list.length} outside the mosaic acceptance: on a flat crystal, the angle of incidence above and below the centre deviates from the Bragg angle. Only the central ray satisfies the Bragg condition.`;
    return advice[key]?.(list.length,list[0])??`${list.length} not detected.`;
  });
  return {lost:lost.length,total:events.length,all:lost.length===events.length,
    title:`${lost.length} of ${events.length} ${events.length===1?'neutron':'neutrons'} not detected`,reasons};
}

/** Settings that the chosen neutron view overrides. A non-empty string is the
 * reason shown to the visitor next to the disabled control. */
export function overriddenSettings(mode){
  const spread=['multi','pulse','train'].includes(mode)?'Not applicable in this mode: the incident beam is polychromatic.':'';
  const tuned=mode==='analyser-scan'?'Not applicable in this mode: the analysers are set to λf = 3.8, 4.2 and 5.0 Å.':'';
  const free=mode==='free'?'Not applicable in this mode: the scattered neutrons do not reach an analyser.':'';
  return {lambdaI:spread,lambdaF:tuned,process:spread||tuned,channel:free,tubeSelect:free,focusMode:free};
}

/** Incoming wavelength for each kind of scattering, at an unchanged final one. */
export function incidentForProcess(process,lambdaF,bandA){
  const wanted=process==='elastic'?lambdaF:process==='loss'?lambdaF-1:lambdaF+1;
  return Math.max(bandA[0],Math.min(bandA[1],wanted));
}
