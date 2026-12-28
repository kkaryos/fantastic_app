import {profiles,nominalL1,emissionCenterS} from '../config/fantasticGeometry.js';
import {ENERGY_CONSTANT,speed,energy,flightTime,waveNumber,wavelengthColor} from '../physics/neutron.js';
import {braggAngle} from '../physics/bragg.js';
import {momentumTransfer} from '../physics/scattering.js';
import {nominalCoverage} from '../physics/coverage.js';
import {analyserPosition,channelAngle,detectorGeometry,degrees,scatteringDirection} from '../physics/geometry.js';

const CHANNEL=15,g=profiles.research;
/** One neutron with a chosen energy transfer, from the instrument's own distances.
 * Times count from the moment it leaves the source. */
export function tofExample(deltaE,geometry=g,channel=CHANNEL){
  const lambdaF=geometry.analyser.finalWavelengthA,Ef=energy(lambdaF),Ei=Ef+deltaE;
  if(!(Ei>0))throw Error('The initial energy must be positive');
  const lambdaI=Math.sqrt(ENERGY_CONSTANT/Ei),theta=braggAngle(lambdaF,geometry.analyser.dSpacingA);
  const L1=nominalL1(geometry),LA=geometry.analyser.radiusM,L2=LA+detectorGeometry(geometry,channel,theta).rayLength;
  const beforeS=flightTime(L1,lambdaI),afterS=flightTime(L2,lambdaF);
  const q=momentumTransfer(lambdaI,lambdaF,analyserPosition(geometry,channel));
  return {deltaE:q.deltaE,Ei,Ef,lambdaI,lambdaF,vi:speed(lambdaI),vf:speed(lambdaF),L1,LA,L2,beforeS,afterS,arrivalS:beforeS+afterS,theta,q:q.magnitude,gamma:q.gamma,ki:waveNumber(lambdaI),kf:waveNumber(lambdaF)};
}
/** From the slowest neutrons of the source band to a clear energy loss [meV]. */
export function energyRange(geometry=g){
  const Ef=energy(geometry.analyser.finalWavelengthA),[shortest,longest]=geometry.source.bandA;
  return {min:Math.ceil((energy(longest)-Ef)*10)/10,max:Math.min(10,Math.floor((energy(shortest)-Ef)*10)/10)};
}
/** Distance flown [m] after a time [s], along the whole path. */
export function distanceAt(e,timeS){return timeS<=e.beforeS?e.vi*timeS:Math.min(e.L1+e.L2,e.L1+e.vf*(timeS-e.beforeS))}

const n=(value,digits=2)=>value.toFixed(digits).replace('-','−');
const ms=seconds=>n(seconds*1000,2);
const color=lambda=>{const [r,gr,b]=wavelengthColor(lambda,g.source.bandA).map(x=>Math.round(x*255));return `rgb(${r} ${gr} ${b})`};
const svg=(w,h,label,body,cls='')=>`<svg class="howPicture ${cls}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`;
const text=(x,y,value,anchor='middle',cls='')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${value}</text>`;
const ball=(x,y,lambda,r=7)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color(lambda)}" class="howBall"/>`;
const arrow=(x1,y1,x2,y2,cls='before')=>{const a=Math.atan2(y2-y1,x2-x1),p=s=>`${(x2-10*Math.cos(a+s)).toFixed(1)},${(y2-10*Math.sin(a+s)).toFixed(1)}`;return `<g class="${cls}"><line x1="${x1}" y1="${y1}" x2="${(x2-7*Math.cos(a)).toFixed(1)}" y2="${(y2-7*Math.sin(a)).toFixed(1)}"/><polygon points="${x2},${y2} ${p(.42)} ${p(-.42)}"/></g>`};

function pictures(e){
  const short=2,middle=4,long=6,track=(y,lambda,label)=>{const x=56+speed(lambda)/speed(short)*165;return `<line x1="56" y1="${y}" x2="${x}" y2="${y}" class="faint"/>${ball(x,y,lambda,8)}${text(Math.min(x+13,270),y+5,label,'start')}`};
  const atoms=[[0,0],[-15,-11],[15,-11],[-15,12],[15,12]].map(([x,y])=>`<circle cx="${150+x}" cy="${72+y}" r="6" class="atom"/>`).join('');
  const tilt=degrees(e.theta),turn=2*e.theta,dx=Math.cos(turn)*78,dy=Math.sin(turn)*78;
  const outcomes=[[30,'energy loss, ΔE &gt; 0',2.6],[75,'elastic, ΔE = 0',4.2],[120,'energy gain, ΔE &lt; 0',5.6]];
  const total=e.arrivalS,split=24+252*e.beforeS/total;
  const cover=nominalCoverage(g,{offsetsDeg:[0],samples:41}),points=cover.settings[0].channels[CHANNEL].points.filter(p=>p.energyTransferMeV<=12),X=q=>46+q/3.2*236,Y=E=>118-(E+3)/15*100;
  return [
    svg(300,150,'A neutron is scattered by a sample',`${arrow(20,72,116,72)}${atoms}${arrow(182,62,268,24,'after')}${text(66,58,'incident, ki')}${text(150,118,'sample')}${text(236,72,'scattered, kf')}`),
    svg(300,150,'Fast neutrons with short wavelengths run ahead of slow ones',`<rect x="28" y="16" width="16" height="104" rx="4" class="block"/>${track(32,short,'short λ')}${track(68,middle,'medium λ')}${track(104,long,'long λ')}${text(36,140,'source')}${text(190,140,'positions at equal time')}`),
    svg(300,150,'At the sample a neutron can lose, keep or gain energy',`<circle cx="58" cy="75" r="17" class="atom"/>${text(58,112,'sample')}${outcomes.map(([y,label,lambda])=>`${arrow(80,75+(y-75)*.2,136,y,'after')}${ball(152,y,lambda,7)}${text(166,y+5,label,'start')}`).join('')}`),
    svg(300,150,'A tilted crystal reflects one wavelength down to a detector and lets the others pass',`${arrow(16,38,132,38)}<g transform="rotate(${n(tilt,1).replace('−','-')} 146 38)"><rect x="118" y="34" width="56" height="8" rx="2" class="crystal"/></g>${arrow(168,38,240,38,'faintArrow')}${arrow(146,46,146+dx*.95,46+dy*.95,'after')}<rect x="112" y="126" width="104" height="10" rx="5" class="block"/>${text(72,26,'λ band')}${text(222,28,'transmitted')}${text(100,78,'crystal')}${text(186,92,'λf','start')}${text(224,136,'detector','start')}`),
    svg(300,150,'The total time is the time before the sample plus the time after it',`<line x1="24" y1="58" x2="${split}" y2="58" class="before thick"/><line x1="${split}" y1="58" x2="276" y2="58" class="after thick"/><line x1="24" y1="42" x2="24" y2="74" class="axis"/><line x1="${split}" y1="42" x2="${split}" y2="74" class="axis"/><line x1="276" y1="42" x2="276" y2="74" class="axis"/>${text(136,47,'primary: L1 / vi')}${text(276,24,'secondary: L2 / vf','end')}${text(24,94,'emission','start')}${text(276,94,'detection','end')}${text(150,124,'total time of flight t')}`),
    svg(300,150,'One neutron is one point on a map of momentum transfer and energy transfer',`<line x1="46" y1="118" x2="284" y2="118" class="axis"/><line x1="46" y1="12" x2="46" y2="118" class="axis"/><line x1="46" y1="${Y(0)}" x2="284" y2="${Y(0)}" class="faint"/><polyline points="${points.map(p=>`${X(p.qAinv).toFixed(1)},${Y(p.energyTransferMeV).toFixed(1)}`).join(' ')}" class="before"/>${ball(X(e.q),Y(e.deltaE),e.lambdaF,7)}${text(165,142,'Q')}${text(22,66,'ΔE')}${text(X(e.q)-13,Y(e.deltaE)-4,'event','end')}${text(280,Y(0)-5,'ΔE = 0','end')}`)
  ];
}
function steps(e){
  const p=pictures(e),a=g.analyser;
  return [
    ['Inelastic scattering','Neutrons exchange energy and momentum with the sample. The measured transfers characterise its excitations, such as lattice vibrations (phonons) and spin waves (magnons).',`<p>Energy transfer: ΔE = Ei − Ef</p><p>Momentum transfer: Q = ki − kf, with k = 2π / λ</p><p>The indices i and f denote the initial and final state of the neutron. The momentum transfer is ħQ.</p>`],
    ['Pulsed polychromatic beam','The source emits short pulses that contain a broad band of wavelengths. The velocity is inversely proportional to the wavelength, so the pulse disperses along the flight path. The arrival time therefore determines the velocity.',`<p>v = h / (m λ), or v [m/s] = ${n(speed(1),1)} / λ [Å]</p><p>λ = 2 Å: ${n(speed(2),0)} m/s. λ = 6 Å: ${n(speed(6),0)} m/s.</p>`],
    ['Energy transfer','In the sample a neutron is scattered elastically (ΔE = 0) or inelastically. In inelastic scattering it creates an excitation and loses energy, or annihilates one and gains energy.',`<p>E = ½ m v², or E [meV] = ${ENERGY_CONSTANT} / λ² [Å]</p><p>ΔE &gt; 0: neutron energy loss. ΔE = 0: elastic scattering. ΔE &lt; 0: neutron energy gain.</p>`],
    ['Crystal analyser','Highly oriented pyrolytic graphite (HOPG) crystals reflect one selected final wavelength to the detectors, according to Bragg’s law. The final energy Ef is therefore known.',`<p>Bragg’s law: λf = 2 d sin θ</p><p>d = ${a.dSpacingA} Å and λf = ${a.finalWavelengthA} Å give θ = ${n(degrees(e.theta),1)}°</p><p>Ef = ${n(e.Ef)} meV, vf = ${n(e.vf,0)} m/s</p><p>Higher orders λf/n also satisfy Bragg’s law. A filter upstream of the analyser suppresses them.</p>`],
    ['Time-of-flight analysis','The total time of flight is measured; the flight paths L1 and L2 and the final velocity vf are known. The initial velocity vi follows, and with it the energy transfer.',`<p>t = L1 / vi + L2 / vf</p><p>vi = L1 / (t − L2 / vf), Ei = ½ m vi²</p><p>ΔE = Ei − Ef</p><p>L1 = ${n(e.L1,1)} m (source–sample), L2 = ${n(e.L2)} m (sample–analyser–detector)</p>`],
    ['(Q, ΔE) reconstruction','The energy transfer and the scattering angle define one point in (Q, ΔE) space. The intensity distribution of many events reveals the dispersion of the excitations.',`<p>Q² = ki² + kf² − 2 ki kf cos(2θs)</p><p>2θs is the sample scattering angle, called γ in the other tabs. It is distinct from the Bragg angle θ.</p><p>Point shown: 2θs = ${n(degrees(e.gamma),0)}°, ΔE = ${n(e.deltaE,1)} meV, Q = ${n(e.q)} Å⁻¹</p>`]
  ].map(([title,body,maths],i)=>`<article class="howStep"><h2><span>${i+1}</span>${title}</h2>${p[i]}<p>${body}</p><details><summary>Show equations</summary><div class="howMaths">${maths}</div></details></article>`).join('');
}

// Interactive drawing. The time axis is fixed so that arrivals can be compared.
const range=energyRange(),slowest=tofExample(range.min),AXIS_MS=Math.ceil(slowest.arrivalS*100)*10,PLAY_MS=4500;
const D={x:t=>58+t*1000/AXIS_MS*396,y:d=>282-d/40*252};
const Z={x:t=>58+(t*1000+3)/5.5*396,y:d=>112-d/2*88};
const K={x0:44,xs:262,xa:388,y:58};
function sketchPoint(e,timeS){
  const d=distanceAt(e,timeS),turn=2*e.theta,reach=96;
  if(d<=e.L1)return [K.x0+(K.xs-K.x0)*d/e.L1,K.y];
  if(d<=e.L1+e.LA)return [K.xs+(K.xa-K.xs)*(d-e.L1)/e.LA,K.y];
  const f=(d-e.L1-e.LA)/(e.L2-e.LA)*reach;return [K.xa+f*Math.cos(turn),K.y+f*Math.sin(turn)];
}
function sketch(e){
  const end=sketchPoint(e,e.arrivalS);
  return svg(480,210,'Instrument sketch: source, sample, analyser and detector',`<line x1="${K.x0}" y1="${K.y}" x2="${K.xs}" y2="${K.y}" class="before"/><polyline points="${K.xs},${K.y} ${K.xa},${K.y} ${end.join(',')}" class="after"/><rect x="26" y="38" width="18" height="40" rx="4" class="block"/><circle cx="${K.xs}" cy="${K.y}" r="13" class="atom"/><g transform="rotate(${degrees(e.theta)} ${K.xa} ${K.y})"><rect x="${K.xa-26}" y="${K.y-4}" width="52" height="8" rx="2" class="crystal"/></g><rect x="${end[0]-58}" y="${end[1]}" width="116" height="11" rx="5" class="block"/>${text(35,98,'Source')}${text(K.xs,98,'Sample')}${text(K.xa,28,'Analyser')}${text(end[0],end[1]+30,'Detector')}${text(150,46,`L1 = ${n(e.L1,1)} m`)}${text(330,120,`L2 = ${n(e.L2)} m`)}${text(26,190,'Not to scale','start','soft')}<circle r="8" class="howBall" data-dot="sketch"/>`);
}
function chart(e,elastic){
  const line=(v,cls)=>`<polyline points="${D.x(0)},${D.y(0)} ${D.x(v.beforeS)},${D.y(v.L1)}" class="${cls||'before'}"/><polyline points="${D.x(v.beforeS)},${D.y(v.L1)} ${D.x(v.arrivalS)},${D.y(v.L1+v.L2)}" class="${cls||'after'}"/>`;
  let grid='';for(let t=0;t<=AXIS_MS;t+=10)grid+=`<line x1="${D.x(t/1000)}" x2="${D.x(t/1000)}" y1="${D.y(0)}" y2="${D.y(40)}" class="grid"/>${text(D.x(t/1000),300,t)}`;
  const arrival=D.x(e.arrivalS);
  return `${grid}<line x1="58" x2="454" y1="${D.y(0)}" y2="${D.y(0)}" class="axis"/>${[[0,'source'],[e.L1,'sample']].map(([d,label])=>`<line x1="58" x2="454" y1="${D.y(d)}" y2="${D.y(d)}" class="faint"/>${text(53,D.y(d)+(d?14:4),label,'end')}`).join('')}<line x1="58" x2="454" y1="${D.y(e.L1+e.L2)}" y2="${D.y(e.L1+e.L2)}" class="faint"/>${text(53,D.y(e.L1+e.L2)-2,'detector','end')}${line(elastic,'ghost')}${line(e)}<line x1="${arrival}" x2="${arrival}" y1="${D.y(e.L1+e.L2)}" y2="${D.y(0)}" class="drop"/>${text(256,320,'time of flight [ms]')}<circle r="7" class="howBall" data-dot="chart"/>`;
}
function zoom(e,elastic){
  const before=v=>{const s=Math.min(.003,1.9/v.vi);return `${Z.x(-s)},${Z.y(-s*v.vi)} ${Z.x(0)},${Z.y(0)}`};
  return `${[-2,-1,0,1,2].map(t=>`<line x1="${Z.x(t/1000)}" x2="${Z.x(t/1000)}" y1="24" y2="200" class="grid"/>${text(Z.x(t/1000),217,t>0?`+${t}`:n(t,0))}`).join('')}<line x1="58" x2="454" y1="${Z.y(0)}" y2="${Z.y(0)}" class="faint"/>${text(53,Z.y(0)+4,'sample','end')}<line x1="58" x2="454" y1="${Z.y(e.L2)}" y2="${Z.y(e.L2)}" class="faint"/>${text(53,Z.y(e.L2)+4,'detector','end')}<polyline points="${before(elastic)}" class="ghost"/><polyline points="${before(e)}" class="before"/><line x1="${Z.x(0)}" y1="${Z.y(0)}" x2="${Z.x(e.afterS)}" y2="${Z.y(e.L2)}" class="after"/>${text(Z.x(.0008),Z.y(.32),'constant slope vf','start')}${text(256,236,'time relative to scattering [ms]')}`;
}
export function describe(e,elastic){
  if(Math.abs(e.deltaE)<.05)return `Elastic scattering: the initial and final velocities are equal, vi = vf = ${n(e.vi,0)} m/s.`;
  const early=(elastic.arrivalS-e.arrivalS)*1000,loss=e.deltaE>0;
  return `Neutron energy ${loss?'loss':'gain'} of ${n(Math.abs(e.deltaE),1)} meV: the initial velocity is ${loss?'higher':'lower'} than the final velocity, and the neutron arrives ${n(Math.abs(early),1)} ms ${loss?'earlier':'later'} than after elastic scattering.`;
}
const reducedMotion=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
let frame=0;
export function stopHowItWorks(){if(frame)cancelAnimationFrame(frame);frame=0}

export function renderHowItWorks(root,{onOpenInstrument}={}){
  stopHowItWorks();
  const example=tofExample(4),elastic=tofExample(0),zero=(0-range.min)/(range.max-range.min)*100;
  root.innerHTML=`<div class="howShell" aria-live="off"><header class="howIntro"><span class="overline">MEASUREMENT PRINCIPLE</span><h1>Principles of indirect-geometry time-of-flight spectroscopy</h1><p>Inelastic neutron scattering probes the structure and dynamics of matter through the energy and momentum exchanged with a sample. FANTASTIC fixes the final neutron energy and determines the initial energy from the time of flight (TOF).</p></header>
<section class="howSteps" aria-label="Six steps">${steps(example)}</section>
<section class="howTry" aria-labelledby="howTryTitle"><h2 id="howTryTitle">Interactive distance–time diagram</h2><p>Varying the energy transfer changes the initial velocity, and hence the slope of the primary flight path and the arrival time. The slope of the secondary flight path remains constant, because the analyser fixes the final velocity.</p>
<div class="howControl"><label for="howEnergy">Energy transfer ΔE = Ei − Ef <output for="howEnergy" data-out="slider"></output></label><input id="howEnergy" type="range" min="${range.min}" max="${range.max}" step="0.1" value="0"><div class="howScale" aria-hidden="true"><span>neutron<br>energy gain</span><span style="left:${zero}%">elastic</span><span>neutron<br>energy loss</span></div></div>
<p class="howSentence" data-out="sentence"></p>
<div class="howReadouts"><div><small>Initial energy Ei</small><b data-out="Ei"></b><span data-out="vi"></span></div><div><small>Final energy Ef</small><b data-out="Ef"></b><span data-out="vf"></span></div><div><small>Energy transfer ΔE</small><b data-out="deltaE"></b><span data-out="process"></span></div><div><small>Time of flight t</small><b data-out="arrival"></b><span data-out="parts"></span></div></div>
<div class="howDrawings"><div><h3>Instrument schematic</h3>${sketch(elastic)}<h3>Enlarged region around the sample</h3><svg class="howPicture" viewBox="0 0 480 244" role="img" aria-label="Close-up of the distance–time diagram around the sample" data-svg="zoom"></svg></div><div><h3>Distance–time diagram</h3><svg class="howPicture" viewBox="0 0 480 330" role="img" aria-label="Distance–time diagram from source to detector" data-svg="chart"></svg><ul class="howLegend"><li class="before">primary flight path (vi)</li><li class="after">secondary flight path (vf)</li><li class="ghost">elastic scattering, for reference</li></ul></div></div>
<p class="howNote"><strong>Illustration, not recorded data.</strong> Calculated trajectory for analyser channel ${CHANNEL+1}, slowed down by a factor of about ${Math.round(PLAY_MS/AXIS_MS)}. The slope is the neutron velocity. Sign convention: ΔE = Ei − Ef, positive for neutron energy loss. Times are relative to the emission of the neutron; the 3D view uses the start of the pulse and gives values about ${n(emissionCenterS(g)*1000,1)} ms larger.</p></section>
<section class="howCompare" aria-labelledby="howCompareTitle"><h2 id="howCompareTitle">Direct and indirect geometry</h2><div><article><h3>Direct geometry</h3><p><b>Fixed:</b> the initial energy Ei, selected before the sample.</p><p><b>Determined by TOF:</b> the final energy Ef.</p></article><article class="this"><h3>Indirect geometry <span>FANTASTIC</span></h3><p><b>Fixed:</b> the final energy Ef, selected after the sample.</p><p><b>Determined by TOF:</b> the initial energy Ei.</p></article></div></section>
<div class="howEnd"><button type="button" data-open-instrument>Open the 3D instrument</button></div></div>`;
  const find=selector=>root.querySelector(selector),out=(name,value)=>{find(`[data-out="${name}"]`).textContent=value},slider=find('#howEnergy');
  let current=elastic;
  const place=timeS=>{
    const time=Math.min(timeS,current.arrivalS),d=distanceAt(current,time),fill=color(time<current.beforeS?current.lambdaI:current.lambdaF),[x,y]=sketchPoint(current,time);
    for(const [name,cx,cy] of [['sketch',x,y],['chart',D.x(time),D.y(d)]]){const dot=find(`[data-dot="${name}"]`);dot.setAttribute('cx',cx);dot.setAttribute('cy',cy);dot.setAttribute('fill',fill)}
  };
  // One flight per change, then it rests at the detector: nothing loops.
  const play=()=>{
    stopHowItWorks();if(reducedMotion()){place(current.arrivalS);return}
    let start=null;const tick=now=>{start??=now;const time=(now-start)/PLAY_MS*AXIS_MS/1000;place(time);frame=time<current.arrivalS?requestAnimationFrame(tick):0};
    place(0);frame=requestAnimationFrame(tick);
  };
  const update=()=>{
    const e=current=tofExample(Number(slider.value)),kind=Math.abs(e.deltaE)<.05?'elastic scattering':e.deltaE>0?'neutron energy loss':'neutron energy gain',signed=`${e.deltaE>.05?'+':''}${Math.abs(e.deltaE)<.05?'0.0':n(e.deltaE,1)} meV`;
    find('[data-svg="chart"]').innerHTML=chart(e,elastic);find('[data-svg="zoom"]').innerHTML=zoom(e,elastic);
    out('slider',signed);out('sentence',describe(e,elastic));out('Ei',`${n(e.Ei)} meV`);out('vi',`${n(e.vi,0)} m/s`);out('Ef',`${n(e.Ef)} meV`);out('vf',`${n(e.vf,0)} m/s, fixed`);out('deltaE',signed);out('process',kind);out('arrival',`${ms(e.arrivalS)} ms`);out('parts',`${ms(Number(ms(e.arrivalS))/1000-Number(ms(e.afterS))/1000)} primary + ${ms(e.afterS)} secondary`);
    slider.setAttribute('aria-valuetext',`${signed}, ${kind}, arrives after ${ms(e.arrivalS)} milliseconds`);play();
  };
  slider.addEventListener('input',update);find('[data-open-instrument]').addEventListener('click',()=>onOpenInstrument?.());
  update();
}
