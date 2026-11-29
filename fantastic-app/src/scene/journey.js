import {V,lerp} from '../physics/geometry.js';
import {sourcePosition} from '../config/fantasticGeometry.js';

// Presentation seconds are separate from physical event timestamps. Secondary
// flights use one continuous time scale through sample, filter and analyser.
export function createJourney(event){
  const stages=[];
  let elapsed=0,closeup=false;
  const sampleS=event?.history?.find(h=>h.state==='SAMPLE')?.timeS;
  const secondaryS=Number.isFinite(sampleS)?Math.max(1e-9,event.finalTimeS-sampleS):1;
  const add=(key,label,fromS,toS,duration,fromView,toView=fromView)=>{
    stages.push({key,label,fromS,toS,duration,start:elapsed,end:elapsed+duration,fromView,toView});
    elapsed+=duration;
  };
  for(const segment of event?.segments||[]){
    const {startS,endS,state}=segment;
    if(!closeup&&!['SOURCE','GUIDE'].includes(state)){
      closeup=true;
    }
    const view=closeup?1:0;
    const stage={
      SOURCE:['guide','Pulse entering the guide',.18],
      GUIDE:['guide','Neutrons travelling through the guide',2.4],
      INCIDENT:['sample','Approaching the sample',.8],
      SCATTERED:event.filter?['filter','Scattered neutron → filter',.8]:event.analyser?['analyser','Scattered neutron → analyser',.8]:['sample','Neutron scattering into open space',.8],
      FILTER:['analyser','Through the filter → analyser',.8],
      REFLECTED:['detector','Reflected neutron → detector',1]
    }[state]||['sample','Neutron in flight',.8];
    const duration=Number.isFinite(sampleS)&&startS>=sampleS?3.2*(endS-startS)/secondaryS:stage[2];
    add(...stage.slice(0,2),startS,endS,duration,state==='INCIDENT'?0:view,view);
    const arrival=event.history?.find(h=>Math.abs(h.timeS-endS)<1e-10);
    const hold={
      DETECTED:['detector','Detector hit · neutron recorded',.4],
      ABSORBED:[stage[0],event.absorptionReason||'Neutron absorbed',.4]
    }[arrival?.state];
    if(hold)add(hold[0],hold[1],endS,endS,hold[2],view);
  }
  return {stages,duration:elapsed};
}

export function sampleJourney(journey,elapsed){
  const stage=journey.stages.find(s=>elapsed<s.end)||journey.stages.at(-1);
  if(!stage)return null;
  const fraction=Math.max(0,Math.min(1,(elapsed-stage.start)/stage.duration));
  const eased=fraction*fraction*(3-2*fraction);
  return {stage,timeS:stage.fromS+(stage.toS-stage.fromS)*fraction,
    cameraMix:stage.fromView+(stage.toView-stage.fromView)*eased};
}

export function journeyElapsedAtTime(journey,timeS){
  const stage=journey.stages.find(s=>s.toS>s.fromS&&timeS<=s.toS);
  if(!stage)return journey.duration;
  return stage.start+stage.duration*Math.max(0,Math.min(1,(timeS-stage.fromS)/(stage.toS-stage.fromS)));
}

export function journeyCamera(g,event,mix,aspect=1){
  const source=sourcePosition(g);
  const wide={target:V(0,-.15,source.z/2),distance:Math.max(25,Math.abs(source.z)*1.2/(1.11*aspect)),yaw:-Math.PI/2,pitch:.22};
  const points=event?.segments.filter(s=>!['SOURCE','GUIDE'].includes(s.state)).flatMap(s=>[s.start,s.end])||[V()];
  const midpoint=axis=>(Math.min(...points.map(p=>p[axis]))+Math.max(...points.map(p=>p[axis])))/2;
  const close={target:V(midpoint('x'),midpoint('y'),midpoint('z')),distance:2.7*Math.max(1,1/aspect),yaw:-.65,pitch:.62};
  return {target:lerp(wide.target,close.target,mix),distance:wide.distance+(close.distance-wide.distance)*mix,
    yaw:wide.yaw+(close.yaw-wide.yaw)*mix,pitch:wide.pitch+(close.pitch-wide.pitch)*mix,goal:null};
}
