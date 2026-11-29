import {channelAngle,scatteringDirection} from '../physics/geometry.js';
import {momentumTransfer} from '../physics/scattering.js';
import {speed} from '../physics/neutron.js';
import {nominalL1,emissionCenterS} from '../config/fantasticGeometry.js';
import {braggAngle} from '../physics/bragg.js';
const ns='http://www.w3.org/2000/svg';
const svg=(tag,attrs={},text='')=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text)e.textContent=text;return e};
function clear(el){el.replaceChildren()}
function path(points){return points.map((p,i)=>`${i?'L':'M'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' ')}
export function drawQE(el,g,selected,events,lambdaF,lambdaI,verticalRad=0,activeEvent=null,incidentBandA=g.source.bandA){clear(el);const w=360,h=205,m={l:41,r:12,t:12,b:30},minL=Number(incidentBandA?.[0]),maxL=Number(incidentBandA?.[1]);if(!(minL>0&&maxL>minL))throw Error('Q–E incident wavelength band must be positive and increasing');let maxQ=0,maxE=-Infinity,minE=Infinity;const lines=[];for(let k=0;k<g.analyser.count;k++){const vals=[];for(let i=0;i<=45;i++){const li=minL+(maxL-minL)*i/45,dir=scatteringDirection(channelAngle(g,k),verticalRad),q=momentumTransfer(li,lambdaF,dir);vals.push([q.magnitude,q.deltaE]);maxQ=Math.max(maxQ,q.magnitude);maxE=Math.max(maxE,q.deltaE);minE=Math.min(minE,q.deltaE)}lines.push(vals)}for(const event of [...events,activeEvent].filter(Boolean)){if(Number.isFinite(event.q?.magnitude)&&Number.isFinite(event.deltaE)){maxQ=Math.max(maxQ,event.q.magnitude);minE=Math.min(minE,event.deltaE);maxE=Math.max(maxE,event.deltaE)}}maxQ=Math.ceil(maxQ*5)/5+.05;const pad=(maxE-minE)*.08||1;maxE+=pad;minE-=pad;const px=q=>m.l+q/maxQ*(w-m.l-m.r),py=e=>h-m.b-(e-minE)/(maxE-minE)*(h-m.t-m.b);
  el.setAttribute('viewBox',`0 0 ${w} ${h}`);for(let n=0;n<=4;n++){const y=m.t+(h-m.t-m.b)*n/4,val=maxE-(maxE-minE)*n/4;el.append(svg('line',{x1:m.l,y1:y,x2:w-m.r,y2:y,stroke:'var(--plot-grid)','stroke-width':1}));el.append(svg('text',{x:m.l-7,y:y+3,'text-anchor':'end',fill:'var(--plot-text)','font-size':10},val.toFixed(1)))}for(let n=0;n<=4;n++){const x=px(maxQ*n/4);el.append(svg('line',{x1:x,y1:m.t,x2:x,y2:h-m.b,stroke:'var(--plot-grid)','stroke-width':1}));el.append(svg('text',{x,y:h-14,'text-anchor':'middle',fill:'var(--plot-text)','font-size':10},(maxQ*n/4).toFixed(1)))}
  lines.forEach((pts,k)=>el.append(svg('path',{d:path(pts.map(([q,e])=>[px(q),py(e)])),fill:'none',stroke:k===selected?'var(--plot-selected)':'var(--plot-primary)','stroke-width':k===selected?2.7:1,opacity:k===selected?1:.42})));
  const selectedQ=momentumTransfer(lambdaI,lambdaF,scatteringDirection(channelAngle(g,selected),verticalRad));el.append(svg('circle',{cx:px(selectedQ.magnitude),cy:py(selectedQ.deltaE),r:5.5,fill:'var(--plot-accent)',stroke:'var(--plot-outline)','stroke-width':1.6}));
  if(activeEvent?.q&&Number.isFinite(activeEvent.q.magnitude))el.append(svg('circle',{id:'activeQEEvent',cx:px(activeEvent.q.magnitude),cy:py(activeEvent.deltaE),r:9,fill:'none',stroke:'var(--plot-outline)','stroke-width':2,visibility:'hidden'}));
  for(const e of events.filter(e=>e.detected)){if(e.q?.magnitude!==undefined)el.append(svg('circle',{cx:px(e.q.magnitude),cy:py(e.deltaE),r:Math.min(5.8,2.2+Math.log1p(e.weight??1)*.75),fill:'var(--plot-event)',opacity:.88}))}
  el.append(svg('text',{x:w/2,y:h-2,'text-anchor':'middle',fill:'var(--plot-text)','font-size':11},'|Q|  [Å⁻¹]'));el.append(svg('text',{x:10,y:11,fill:'var(--plot-text)','font-size':10},`ΔE [meV] · λᵢ ${minL.toFixed(1)}–${maxL.toFixed(1)} Å`));
}
export function drawTriangle(el,q){clear(el);el.setAttribute('viewBox','0 0 300 160');const {ki,kf,q:Q}=q,scale=20,o=[105,125],pos=v=>[o[0]+v.x*scale,o[1]-v.z*scale];const kI=pos(ki),kF=pos(kf),qEnd=[kF[0]+Q.x*scale,kF[1]-Q.z*scale];const arrow=(a,b,c,label)=>{el.append(svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:c,'stroke-width':3,'marker-end':'url(#arrow)'}));el.append(svg('text',{x:(a[0]+b[0])/2+6,y:(a[1]+b[1])/2-5,fill:c,'font-size':11,'font-weight':700},label))};const defs=svg('defs'),marker=svg('marker',{id:'arrow',viewBox:'0 0 10 10',refX:8,refY:5,markerWidth:5,markerHeight:5,orient:'auto-start-reverse'});marker.append(svg('path',{d:'M0 0L10 5L0 10Z',fill:'var(--plot-outline)'}));defs.append(marker);el.append(defs);arrow(o,kI,'var(--plot-blue)','kᵢ');arrow(o,kF,'var(--plot-selected)','k𝒻');arrow(kF,qEnd,'var(--plot-accent)','Q = kᵢ − k𝒻');el.append(svg('text',{x:8,y:15,fill:'var(--plot-text)','font-size':10},`γ = ${(q.gamma*180/Math.PI).toFixed(1)}° · 3D angle`))}
export function drawHistogram(el,events,mode='tof',g=null){
  clear(el);el.setAttribute('viewBox','0 0 360 110');
  const detected=events.filter(e=>e.detected),bins=mode==='channel'?(g?.analyser.count||30):24;
  const value=e=>mode==='channel'?e.channel:mode==='energy'?e.deltaE:(e.sourceTofS??e.finalTimeS)*1000;
  const values=detected.map(value).filter(Number.isFinite);
  let lo,hi;
  if(mode==='channel'){lo=0;hi=bins}
  else if(mode==='energy'){lo=Math.min(0,...values);hi=Math.max(1,...values);const pad=(hi-lo)*.08;lo-=pad;hi+=pad}
  else if(g){const theta=braggAngle(g.analyser.finalWavelengthA,g.analyser.dSpacingA),L2=g.analyser.radiusM+g.detector.armVerticalSeparationM/Math.sin(2*theta),t0=emissionCenterS(g);lo=(t0+nominalL1(g)/speed(g.source.bandA[0])+L2/speed(g.analyser.finalWavelengthA))*1000;hi=(t0+nominalL1(g)/speed(g.source.bandA[1])+L2/speed(g.analyser.finalWavelengthA))*1000;lo=Math.min(lo,...values);hi=Math.max(hi,...values);const pad=(hi-lo)*.05;lo-=pad;hi+=pad}
  else{lo=Math.min(0,...values);hi=Math.max(1,...values)}
  if(hi<=lo)hi=lo+1;
  const counts=Array(bins).fill(0);
  for(const e of detected){const v=value(e);if(!Number.isFinite(v))continue;const n=Math.min(bins-1,Math.max(0,Math.floor((v-lo)/(hi-lo)*bins)));counts[n]+=e.weight??1}
  const max=Math.max(1,...counts),bw=310/bins;
  counts.forEach((v,i)=>{const height=v/max*68;el.append(svg('rect',{x:39+i*bw,y:82-height,width:Math.max(1,bw-1.5),height,fill:'var(--plot-primary)',opacity:.84}))});
  el.append(svg('line',{x1:39,y1:82,x2:350,y2:82,stroke:'var(--plot-grid)'}));
  const suffix=mode==='tof'?' ms':mode==='energy'?' meV':'';
  el.append(svg('text',{x:39,y:100,fill:'var(--plot-text)','font-size':10},`${lo.toFixed(mode==='channel'?0:1)}${suffix}`));
  el.append(svg('text',{x:350,y:100,'text-anchor':'end',fill:'var(--plot-text)','font-size':10},`${hi.toFixed(mode==='channel'?0:1)}${suffix}`));
  el.append(svg('text',{x:39,y:14,fill:'var(--plot-text)','font-size':10},`Detected ${detected.some(e=>e.provenance?.startsWith('imported detector bin'))?'weighted bins':'events'} vs ${mode==='tof'?'TOF':mode==='energy'?'ΔE':'channel'}`));
}
export function drawTransmission(el,filter){clear(el);el.setAttribute('viewBox','0 0 360 100');if(!filter){el.append(svg('text',{x:12,y:47,fill:'var(--plot-text)','font-size':11},'No filter in the checked-in full-bank model'));return}const pts=[];for(let i=0;i<=60;i++){const l=1.5+i*4/60,t=filter.transmission.max/(1+Math.exp((filter.transmission.centerA-l)/filter.transmission.softnessA));pts.push([36+i*310/60,82-t*68])}el.append(svg('line',{x1:36,y1:82,x2:350,y2:82,stroke:'var(--plot-grid)'}));el.append(svg('path',{d:path(pts),fill:'none',stroke:'var(--plot-event)','stroke-width':2.5}));el.append(svg('text',{x:39,y:14,fill:'var(--plot-text)','font-size':10},'Illustrative transmission probability'));el.append(svg('text',{x:36,y:98,fill:'var(--plot-text)','font-size':10},'1.5 Å'));el.append(svg('text',{x:350,y:98,'text-anchor':'end',fill:'var(--plot-text)','font-size':10},'5.5 Å'))}
