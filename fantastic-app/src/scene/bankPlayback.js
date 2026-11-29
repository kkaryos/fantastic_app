import {createJourney} from './journey.js';
import {V,channelAngle} from '../physics/geometry.js';

// A complete sweep, including both detector tubes. Every wave retains its
// physical event clock; the presentation timeline slows the secondary flight.
export function createBankJourney(events){
  const waves=[...new Set(events.map(e=>e.presentationWave))].filter(Number.isInteger).sort((a,b)=>a-b);
  const stages=[];let elapsed=0;
  for(const wave of waves){
    const members=events.filter(e=>e.presentationWave===wave),representative=members[0];
    const sampleS=representative.history.find(h=>h.state==='SAMPLE').timeS;
    const finalS=Math.max(...members.map(e=>e.finalTimeS));
    const source=createJourney(representative).stages.filter(s=>s.fromS>=sampleS&&s.fromView===1);
    for(const stage of source){
      const last=stage===source.at(-1),toS=last?finalS:stage.toS;
      stages.push({...stage,fromS:last?Math.max(stage.fromS,finalS):stage.fromS,toS,
        start:elapsed,end:elapsed+stage.duration,wave,eventIds:members.map(e=>e.id),
        channels:members.map(e=>e.channel),tube:representative.tube});
      elapsed+=stage.duration;
    }
  }
  return {stages,duration:elapsed,waves:waves.length};
}

export function bankCamera(g,aspect=1){
  const radius=g.analyser.radiusM;
  return {target:V(radius*.45,-g.detector.armVerticalSeparationM*.35,radius*.25),
    distance:Math.max(radius*2.1,1.85)*Math.max(1,1/aspect),yaw:(channelAngle(g,0)+channelAngle(g,g.analyser.count-1))/2-Math.PI,pitch:.78,goal:null};
}

export const MIN_ANIMATION_SPEED=.001;
export const MAX_ANIMATION_SPEED=2;
export function speedFromSlider(value){return MIN_ANIMATION_SPEED*Math.pow(MAX_ANIMATION_SPEED/MIN_ANIMATION_SPEED,Number(value)/1000)}
export function sliderFromSpeed(value){return 1000*Math.log(value/MIN_ANIMATION_SPEED)/Math.log(MAX_ANIMATION_SPEED/MIN_ANIMATION_SPEED)}
export function formatSpeed(value){return `${Number(value.toFixed(3))}×`}
