import {profiles,teachingChoppers,nominalL1,emissionCenterS,sourcePosition,guideBounds} from './config/fantasticGeometry.js';
import {V,add,sub,scale,lerp,distance,measurement,analyserPosition,detectorGeometry,filterPosition,channelAngle,degrees,radians,scatteringDirection,ellipticGuideAperture} from './physics/geometry.js';
import {speed,energy,processType,wavelengthColor} from './physics/neutron.js';
import {braggAngle} from './physics/bragg.js';
import {momentumTransfer} from './physics/scattering.js';
import {reconstruct} from './physics/tof.js';
import {makeEvent,createModeEvents,eventAt} from './physics/eventEngine.js';
import {WebGLScene} from './scene/webgl.js';
import {NeutronLayer} from './scene/neutronLayer.js';
import {Camera,presetCamera} from './scene/camera.js';
import {createJourney,sampleJourney,journeyElapsedAtTime,journeyCamera} from './scene/journey.js';
import {createBankJourney,bankCamera,speedFromSlider,sliderFromSpeed,formatSpeed,MIN_ANIMATION_SPEED,MAX_ANIMATION_SPEED} from './scene/bankPlayback.js';
import {drawQE,drawTriangle,drawHistogram,drawTransmission} from './ui/plots.js';
import {modeInfo,stateNames,lossReason,lossSummary,overriddenSettings,incidentForProcess} from './ui/explain.js';
import {placeLabels,labelWidth} from './ui/labels.js';
import {importEvents} from './data/import.js';
import {initVirtualLab} from './data/virtualLab.js';
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const chapters=[
  {title:'Introducing FANTASTIC',short:'The instrument',view:'bank',mode:'bank',body:'Neutrons scattered by the sample pass the harmonic filters, undergo Bragg reflection at the analysers and are recorded in the paired detector tubes. The channels are shown in groups so that individual trajectories can be distinguished. Individual channels and flight stages can be replayed at reduced speed, down to 0.001×. The Pulse journey view shows the transport through the neutron guide.',formula:'Indirect geometry: broad λᵢ → sample → selected λ𝒻 → time-resolved detector'},
  {title:'Neutron transport',short:'Guide to sample',view:'full',mode:'multi',body:'The uninterrupted 35 m elliptic gravity guide transports the beam. The source-to-sample nominal axial path is 0.5 + 35 + 1.5 = 37 m. Reflected guide trajectories may be longer than that axial distance.',formula:'L₁,nominal = source gap + guide length + sample gap'},
  {title:'Time structure',short:'Chopper cascade',view:'full',mode:'multi',body:'The paper design contains PSC, AOC and BC stations at their configured distances. The school full-bank profile is chopperless; when that profile is active, any discs in this chapter are explicitly a teaching overlay.',formula:'An open gate transmits arrival times within a phase-dependent window.'},
  {title:'Filter assembly',short:'Harmonic filters',view:'secondary',mode:'pulse',body:'The paper-design filter bank is placed at its configured 0.534 m radius. In the chopperless school full-bank profile it becomes a labelled teaching overlay because no explicit filter component exists in that simulation.',formula:'A transmitted neutron continues; a rejected neutron stops at the filter.'},
  {title:'HOPG energy analysis',short:'Rotating HOPG selection',view:'analyser',mode:'analyser-scan',body:'Every flat 30 × 70 mm HOPG(002) analyser rotates to its Bragg angle. Channels cycle through 3.8, 4.2 and 5.0 Å to show independent final-energy selection; reflected rays and detector intercepts are recalculated for each plate orientation.',formula:'λ𝒻 = 2d sin A5   ·   analyser deflection = 2A5   ·   fixed curvature is optimal near 4.2 Å'},
  {title:'Vertical focusing',short:'Segmented crystal',view:'analyser',mode:'focus',body:'The selected analyser displays its McStas segment counts. Rays from upper, middle and lower segments use segment-specific reflection normals toward the active tube region. Flat mode keeps one common plane normal for comparison.',formula:'Reflection: uout = uin − 2(uin · n)n'},
  {title:'Detection',short:'Paired tube monitors',view:'detector',mode:'single',body:'Each channel has two position-sensitive tube monitors. In the checked-in geometry, their axes run radially in the horizontal plane below the analyser. The 0.5 m setting is vertical arm separation; the reflected flight path is longer.',formula:'L₂ = |sample→analyser| + |analyser→tube hit|'},
  {title:'Reconstructing momentum',short:'The scattering triangle',view:'top',mode:'single',body:'Q is formed from the incident wavevector and the direction immediately after sample scattering. The later analyser reflection must not change the reconstructed sample Q.',formula:'Q = kᵢ − k𝒻   ·   |k| = 2π/λ   ·   Q² = kᵢ² + k𝒻² − 2kᵢk𝒻 cosγ'},
  {title:'Complete experiment',short:'Pulse to detector',view:'secondary',mode:'train',body:'Follow three synthetic neutron pulses, separated by the configured source period, through the complete instrument. Events carry physical positions and timestamps, and detected events accumulate on the Q–E and TOF displays.',formula:'source → guide → sample → [filter] → HOPG analyser → detector'}
];
const state={g:structuredClone(profiles.research),profile:'research',archiveRun:null,modified:false,chapter:0,selectedChannel:15,selectedTube:1,selectedItem:null,hovered:null,lambdaI:3,lambdaF:4.2,A3Rad:0,phiRad:0,freeAlphaRad:radians(-60),mode:'bank',bankBatchSize:6,activeEventIds:[],lastBankWave:null,focused:false,qeBandA:[1,6],unit:'m',playing:true,speed:.25,histMode:'tof',preset:'bank',ballSize:25,journeyPlayback:true,journey:null,journeyElapsed:0,timeS:0,windowStart:0,windowEnd:.045,events:[],selectedEventIndex:0,accumulated:[],measure:false,measurePoints:[],imported:false,hiddenIds:new Set(),opacities:{},toggles:{axes:true,dimensions:true,paths:true,scatteringVectors:false,analysers:true,filters:true,detectors:true,choppers:true,collimators:true,supports:true,tofLabels:true,bragg:true,horizontalAngles:true,trails:true}};
state.detectorIntensities=new Map();
const layerLabels={axes:'Coordinate axes',dimensions:'Labels and dimensions',paths:'Neutron trajectories',analysers:'Analyser crystals (HOPG)',filters:'Filters',detectors:'Detector tubes',choppers:'Disc choppers',collimators:'Radial collimator',supports:'Support structure and magnet'};
const presetNames={bank:['All channels','Scattered neutrons in all analyser channels'],journey:['Pulse journey','Trajectory from the source to the detector'],full:['Full beamline','Complete instrument, 37 m from source to sample'],top:['Top','Plan view'],side:['Side','Side elevation'],front:['Front','View along the beam axis'],secondary:['Sample area','Sample, filters, analysers and detectors'],analyser:['Analyser','Selected analyser crystal'],follow:['Follow neutron','Camera follows the selected neutron'],detector:['Detector','Selected detector pair']};
const presets=['bank','journey','full','top','side','front','secondary','analyser','follow','detector'];
const camera=new Camera();let scene;try{scene=new WebGLScene($('scene'))}catch(e){$('canvasWrap').innerHTML=`<div class="webglError">WebGL2 could not start: ${e.message}. Enable GPU acceleration in Firefox or Chromium.</div>`;throw e}
const neutrons=new NeutronLayer($('canvasWrap'));
function geometry(){if(state.chapter===6&&!state.g.filters)return{...state.g,filters:structuredClone(profiles.reference.filters)};return state.g}
function profileLabel(){return state.modified?'MODIFIED PARAMETERS':state.archiveRun?'STORED RUN':state.profile==='research'?'RESEARCH DESIGN':state.profile==='current'?'SCHOOL MODEL':'EARLIER DESIGN'}
function profileNote(){return state.modified?'Parameters differ from the research design. “Reset to defaults” restores them.':state.archiveRun?`Stored run: ${state.archiveRun.relativePath}.`:state.profile==='research'?'Dimensions and positions follow the FANTASTIC research design. The neutron trajectories are calculated, not measured.':state.profile==='current'?'Dimensions and positions follow the McStas school model.':'Values from an earlier design, kept for comparison.'}
function formatLength(x){const factors={m:1,cm:100,mm:1000};return`${(x*factors[state.unit]).toFixed(state.unit==='m'?3:1)} ${state.unit}`}
function fmt(x,n=2){return Number.isFinite(x)?x.toFixed(n):'—'}
function currentEvent(){return state.events[state.selectedEventIndex]||state.events.find(e=>e.channel===state.selectedChannel)||state.events[0]}
function positionFor(item,g=geometry()){
  if(!item)return V();
  if(item.kind==='source')return sourcePosition(g);
  if(item.kind==='guide'){const b=guideBounds(g);return V(0,0,(b.entranceZ+b.exitZ)/2)}
  if(item.kind==='sample')return V();
  if(item.kind==='chopper'){const ch=teachingChoppers.find(x=>x.id===item.id);return ch?V(0,0,sourcePosition(g).z+ch.sourceDistanceM):item.p}
  const k=Number(item.id?.match(/-(\d+)/)?.[1]);
  if(!Number.isInteger(k))return item.p||V();
  if(item.kind==='analyser')return analyserPosition(g,k);
  if(item.kind==='filter')return filterPosition(g,k)||item.p;
  if(item.kind==='detector'){
    const tube=Number(item.id.split('-').at(-1))-1;
    const selectedLambda=state.events.find(event=>event.channel===k)?.lambdaF??state.lambdaF;
    return detectorGeometry(g,k,braggAngle(selectedLambda,g.analyser.dSpacingA)).tubeCenters[tube];
  }
  if(item.kind==='collimator')return add(analyserPosition(g,k),V(0,-g.detector.armVerticalSeparationM/2,0));
  return item.p||V();
}
function regenerate(){const g=geometry(),settings={lambdaI:state.lambdaI,lambdaF:state.lambdaF,channel:state.selectedChannel,tube:state.selectedTube,A3Rad:state.A3Rad,phiRad:state.phiRad,freeAlphaRad:state.freeAlphaRad,focused:state.focused,bankBatchSize:state.bankBatchSize,filterEnabled:!!g.filters};if(!state.imported){state.events=createModeEvents(g,state.mode,settings);const suitable=e=>e.channel===state.selectedChannel&&(!state.journeyPlayback||e.detected),exact=state.events.findIndex(e=>suitable(e)&&e.tube===state.selectedTube),preferred=exact>=0?exact:state.events.findIndex(suitable);state.selectedEventIndex=preferred>=0?preferred:Math.max(0,state.events.findIndex(e=>e.channel===state.selectedChannel));setText('importStatus',importHelp)}state.accumulated=[];const e=currentEvent(),sampleTime=e?.segments.find(s=>s.end.x===0&&s.end.y===0&&s.end.z===0)?.endS||e?.segments[2]?.endS||.03;if(!state.journeyPlayback&&state.chapter>=4&&state.chapter!==13){state.windowStart=Math.max(0,sampleTime-.0003);state.windowEnd=(e?.finalTimeS||sampleTime+.002)+.0007}else{state.windowStart=0;state.windowEnd=Math.max(.045,...state.events.map(e=>e.finalTimeS+.001))}state.timeS=state.windowStart;resetJourney();scene.invalidate();updateAll()}
function setProfile(id){state.profile=id;state.archiveRun=null;state.modified=false;state.g=structuredClone(profiles[id]);state.A3Rad=state.g.sample.rotationYRad;state.focused=false;state.qeBandA=[...state.g.source.bandA];state.selectedItem={id:'sample',name:'Sample',kind:'sample',status:state.g.status};state.hiddenIds.clear();state.opacities={};state.lambdaF=state.g.analyser.finalWavelengthA;state.lambdaI=Math.min(3,state.g.source.bandA[1]);state.selectedChannel=Math.min(state.selectedChannel,state.g.analyser.count-1);state.imported=false;state.toggles.choppers=id==='research';state.toggles.collimators=id==='research';state.toggles.supports=id==='research';$('profileSelect').value=id;$('profileStatus').textContent=profileLabel();$('profileNote').textContent=profileNote();regenerate();renderStaticUI()}
function goChapter(i){state.chapter=(i+chapters.length)%chapters.length;const ch=chapters[state.chapter];state.mode=ch.mode;state.preset=ch.view;state.journeyPlayback=['journey','bank'].includes(ch.view);state.imported=false;state.focused=state.chapter===8;state.toggles.choppers=state.profile==='research'||state.chapter===3;$('mode').value=ch.mode;const c=presetCamera(ch.view,geometry(),state.selectedChannel,currentEvent());if(ch.view==='journey')Object.assign(camera,c,{goal:null});else camera.move(c.target,c.distance,c.yaw,c.pitch);regenerate();renderStaticUI()}
function isBankPlayback(){return state.mode==='bank'&&!state.imported}
function resetJourney(timeS=null){
  state.journey=isBankPlayback()?createBankJourney(state.events):createJourney(currentEvent());
  const waveStart=isBankPlayback()?state.journey.stages.find(s=>s.wave===currentEvent()?.presentationWave)?.start||0:0;
  state.journeyElapsed=timeS===null?waveStart:journeyElapsedAtTime(state.journey,timeS);
  state.lastBankWave=null;
  if(state.journeyPlayback){applyPlayhead();if(['journey','bank'].includes(state.preset))updateJourneyCamera()}
}
function updatePlayButton(){const label=state.playing?'Pause animation':'Play animation';$('play').textContent=state.playing?'Ⅱ':'▶';$('play').setAttribute('aria-label',label);$('journeyPlay').textContent=state.playing?'Ⅱ Pause':'▶ Play';$('journeyPlay').setAttribute('aria-label',label)}
function setAnimationSpeed(value){
  if(!Number.isFinite(value))return;
  state.speed=Math.max(MIN_ANIMATION_SPEED,Math.min(MAX_ANIMATION_SPEED,value));
  $('speed').value=sliderFromSpeed(state.speed);$('speedOut').textContent=formatSpeed(state.speed);
  $('speed').setAttribute('aria-valuetext',formatSpeed(state.speed));$('speedExact').value=Number(state.speed.toFixed(3));
  try{localStorage.setItem('fantastic-animation-speed',String(state.speed))}catch{}
}
function applyPlayhead(){
  const point=sampleJourney(state.journey,state.journeyElapsed);if(!point)return;
  state.timeS=point.timeS;
  if(!isBankPlayback()){state.activeEventIds=[];return}
  state.activeEventIds=point.stage.eventIds;
  if(state.lastBankWave!==point.stage.wave){
    state.lastBankWave=point.stage.wave;
    if(!state.activeEventIds.includes(currentEvent()?.id))state.selectedEventIndex=state.events.findIndex(e=>e.id===state.activeEventIds[0]);
    const event=currentEvent();state.selectedChannel=event.channel;state.selectedTube=event.tube;
    scene.invalidate();updateAll();
  }
}
function startBankPlayback(){
  state.mode='bank';state.preset='bank';state.journeyPlayback=true;state.imported=false;state.playing=true;state.toggles.axes=false;state.toggles.horizontalAngles=false;state.toggles.bragg=false;
  $('mode').value='bank';regenerate();seekBankWave(0);renderStaticUI();updatePlayButton();
}
function setPreset(name){
  if(name==='bank'){startBankPlayback();return}
  if(name==='journey'&&isBankPlayback()){state.mode='multi';$('mode').value='multi';state.preset=name;state.journeyPlayback=true;regenerate()}
  state.preset=name;state.journeyPlayback=name==='journey'||isBankPlayback();
  if(name==='journey'){
    state.windowStart=Math.min(...state.events.map(e=>e.emissionS));state.windowEnd=Math.max(...state.events.map(e=>e.finalTimeS+.001));
    state.accumulated=[];resetJourney();
  }else{const p=presetCamera(name,geometry(),state.selectedChannel,currentEvent());camera.move(p.target,p.distance,p.yaw,p.pitch)}
  scene.invalidate();updateLive();
  document.querySelectorAll('[data-preset]').forEach(b=>b.classList.toggle('active',b.dataset.preset===name));
}
function seekBankWave(wave,channel=null){
  const target=(wave+state.journey.waves)%state.journey.waves;
  const stage=state.journey.stages.find(s=>s.wave===target);if(!stage)return;
  if(channel!==null){const index=state.events.findIndex(e=>e.channel===channel&&e.presentationWave===target);if(index>=0)state.selectedEventIndex=index}
  state.journeyElapsed=stage.start;state.lastBankWave=null;applyPlayhead();
  syncAccumulated();updateAll();
}
function syncAccumulated(){
  state.accumulated=state.events.filter(e=>e.detected&&e.finalTimeS<=state.timeS);
  renderHistogram();renderQE();
}
const importHelp='Event file, .json or .csv';
function currentLoss(){return lossSummary(state.events,{focused:state.focused})}
function renderHistogram(){
  const loss=currentLoss();
  drawHistogram($('tofPlot'),state.accumulated,state.histMode,geometry(),loss?.all?`${lossReason(state.events[0])}: no counts`:'No neutrons detected yet');
}
function renderQE(){drawQE($('qePlot'),geometry(),state.selectedChannel,state.accumulated,currentEvent()?.lambdaF??state.lambdaF,state.lambdaI,state.phiRad,currentEvent(),state.qeBandA)}
function renderLoss(){
  const loss=currentLoss(),box=$('lossNotice');box.hidden=!loss;
  const text=loss?[loss.title,...loss.reasons].join('\n'):'';
  if(box.dataset.text===text)return;
  box.dataset.text=text;box.replaceChildren();if(!loss)return;
  const title=document.createElement('strong');title.textContent=loss.title;box.append(title);
  for(const reason of loss.reasons){const line=document.createElement('span');line.textContent=reason;box.append(line)}
}
function jumpToStage(key){
  if(isBankPlayback()&&key==='guide')setPreset('journey');
  if(!isBankPlayback()&&(!state.journeyPlayback||state.preset!=='journey'))setPreset('journey');
  const wave=sampleJourney(state.journey,state.journeyElapsed)?.stage.wave;
  const stage=state.journey.stages.find(s=>(s.key===key||isBankPlayback()&&key==='sample')&&(!isBankPlayback()||s.wave===wave));if(!stage)return;
  state.journeyElapsed=stage.start;state.timeS=stage.fromS;state.playing=true;state.accumulated=[];
  applyPlayhead();if(['journey','bank'].includes(state.preset))updateJourneyCamera();syncAccumulated();updatePlayButton();updateAll();
}
function stepAnimation(direction){
  state.playing=false;updatePlayButton();
  if(state.journeyPlayback&&state.journey.duration){
    state.journeyElapsed=Math.max(0,Math.min(state.journey.duration,state.journeyElapsed+direction*.12));
    applyPlayhead();syncAccumulated();
    if(['journey','bank'].includes(state.preset))updateJourneyCamera();
  }else state.timeS=Math.max(state.windowStart,Math.min(state.windowEnd,state.timeS+direction*.00025));
  updateLive();
}
function leaveJourneyCamera(){if(!['journey','bank'].includes(state.preset))return;document.querySelector(`[data-preset="${state.preset}"]`)?.classList.remove('active');state.preset='custom'}
function renderStaticUI(){$('chapters').innerHTML=chapters.map((c,i)=>`<button class="chapter ${i===state.chapter?'active':''}" data-chapter="${i}"><span>${String(i+1).padStart(2,'0')}</span>${c.short}</button>`).join('');$('sceneOverline').textContent=`${String(state.chapter+1).padStart(2,'0')} / 14 · ${chapters[state.chapter].short.toUpperCase()}`;$('sceneHeading').textContent=chapters[state.chapter].title;$('chapterBody').textContent=chapters[state.chapter].body;$('chapterFormula').textContent=chapters[state.chapter].formula;$('layers').innerHTML=Object.entries(layerLabels).map(([k,label])=>{const absent=k==='collimators'&&!geometry().collimation;return `<label class="layer"><span>${label}<small data-layer-note="${k}">${absent?'Not part of this model':''}</small></span><input type="checkbox" data-layer="${k}" ${state.toggles[k]?'checked':''} ${absent?'disabled':''}></label>`}).join('');$('presets').innerHTML=presets.map(p=>`<button data-preset="${p}" title="${presetNames[p][1]}" class="${state.preset===p?'active':''}">${presetNames[p][0]}</button>`).join('');$('measureToggle').classList.toggle('active',state.measure);$('measureToggle').setAttribute('aria-pressed',String(state.measure))}
function updateAll(){
  const g=geometry(),e=currentEvent(),q=e?.q||momentumTransfer(state.lambdaI,state.lambdaF,scatteringDirection(channelAngle(g,state.selectedChannel),state.phiRad)),selectedFinal=e?.lambdaF??state.lambdaF;
  $('profileStatus').textContent=profileLabel();$('profileNote').textContent=profileNote();
  updateSettings(g);
  const band=[Math.min(g.source.bandA[0],state.lambdaF),Math.max(g.source.bandA[1],state.lambdaF)];
  $('bandMin').textContent=`${fmt(band[0],1)} Å`;$('bandMax').textContent=`${fmt(band[1],1)} Å`;
  for(const [selector,value] of [['.lambda38',3.8],['.lambda42',4.2],['.lambda50',5]]){const c=wavelengthColor(value,band);document.querySelector(selector).style.background=`rgb(${c.slice(0,3).map(x=>Math.round(x*255)).join(',')})`}
  $('analyserLegend').hidden=state.mode!=='analyser-scan';
  const detected=state.events.filter(event=>event.detected).length;
  setText('sceneRayCount',`${state.events.length} ${state.events.length===1?'neutron':'neutrons'} · ${detected} ${detected===1?'reaches':'reach'} a detector`);
  $('eventSelect').replaceChildren(...state.events.map((event,i)=>new Option(`${eventName(event,i)} · ${event.channel<0?'free direction':`channel ${event.channel+1}, tube ${event.tube||'?'}`} · ${fmt(event.lambdaI,2)} → ${fmt(event.lambdaF,2)} Å`,String(i))));
  $('eventSelect').value=String(state.selectedEventIndex);
  $('kpis').innerHTML=[['ΔE','energy transfer',`${fmt(q.deltaE,3)} meV`],['|Q|','momentum transfer',`${fmt(q.magnitude,3)} Å⁻¹`],['γ','scattering angle',`${fmt(degrees(q.gamma),2)}°`],['λf','final wavelength',`${fmt(selectedFinal,2)} Å`]].map(([symbol,name,value])=>`<span><small>${symbol} · ${name}</small><b>${value}</b></span>`).join('');
  renderQE();drawTriangle($('trianglePlot'),q);renderHistogram();drawTransmission($('filterPlot'),g.filters);renderLoss();updateInspector();updateLive();
}
function eventName(event,index){return state.imported?`Event ${event.id}`:`Neutron ${index+1}`}
const settingHints={
  channel:'One of 30 analyser crystals. The angle is the horizontal scattering angle relative to the incident beam.',
  tubeSelect:'Each channel has a pair of parallel position-sensitive tubes.',
  lambdaI:'λi before scattering. Velocity and energy follow v = h/(mλ) and E = h²/(2mλ²).',
  lambdaF:'λf selected by Bragg reflection, λf = 2d sin θ. Changing it rotates the analysers to the new Bragg angle.',
  process:'Sign of the energy transfer ΔE = Ei − Ef. The selection sets λi at constant λf.',
  focusMode:'The segments of a vertically focusing analyser are oriented to reflect neutrons to the detector pair.'
};
function updateSettings(g){
  const process=processType(state.lambdaI,state.lambdaF);
  $('channel').max=g.analyser.count-1;$('channel').value=state.selectedChannel;$('channelOut').textContent=`${state.selectedChannel+1} of ${g.analyser.count} · ${fmt(degrees(channelAngle(g,state.selectedChannel)),0)}°`;
  $('tubeSelect').value=state.selectedTube;
  $('lambdaI').min=g.source.bandA[0];$('lambdaI').max=g.source.bandA[1];$('lambdaI').value=state.lambdaI;$('lambdaIOut').textContent=`${fmt(state.lambdaI,2)} Å`;
  $('lambdaF').value=state.lambdaF;$('lambdaFOut').textContent=`${fmt(state.lambdaF,2)} Å`;
  $('process').value=process==='ELASTIC'?'elastic':process==='ENERGY LOSS'?'loss':'gain';
  $('focusMode').value=state.focused?'focused':'flat';$('unit').value=state.unit;
  $('freeAlpha').value=degrees(state.freeAlphaRad);$('freeAlphaOut').textContent=`${fmt(degrees(state.freeAlphaRad),0)}°`;
  $('sourceFrequency').value=g.source.frequencyHz;
  setText('sourceFrequencyHint',`Pulse period ${fmt(1000/g.source.frequencyHz,1)} ms. ${state.mode==='train'?'It separates the three displayed pulses.':'It is visible in the “Three pulses” mode.'}`);
  $('qeBandMin').value=state.qeBandA[0];$('qeBandMax').value=state.qeBandA[1];$('qeBandStatus').textContent=`Range ${fmt(state.qeBandA[0],1)}–${fmt(state.qeBandA[1],1)} Å`;$('qeBandStatus').classList.remove('invalid');
  for(const [id,reason] of Object.entries(overriddenSettings(state.imported?'imported':state.mode))){$(id).disabled=!!reason;setText(`${id}Hint`,reason||settingHints[id])}
}
/** Description and parameters for the part selected in the 3D view. */
function describePart(item,g){
  const index=['analyser','detector','filter','collimator'].includes(item?.kind)?Number(item.id.match(/-(\d+)/)?.[1]):state.selectedChannel;
  const e=state.events.find(event=>event.channel===index)||currentEvent(),final=e?.lambdaF??state.lambdaF,bragg=braggAngle(final,g.analyser.dSpacingA),det=detectorGeometry(g,index,bragg);
  const mm=(x,n=0)=>`${fmt(x*1000,n)} mm`;
  switch(item?.kind){
    case'source':return{text:'Pulsed neutron source with a polychromatic spectrum. The start of the pulse defines the zero of the time-of-flight scale.',facts:[['Wavelength band',`${g.source.bandA.join('–')} Å`],['Pulse frequency',`${g.source.frequencyHz} Hz`],['Pulse length',`${fmt(g.source.pulseLengthS*1e6,0)} μs`],['Mean emission time',`${fmt(emissionCenterS(g)*1e6,0)} μs`]]};
    case'guide':{const entrance=ellipticGuideAperture(g,0),exit=ellipticGuideAperture(g,g.guide.lengthM);return{text:'Elliptic supermirror guide. Neutrons at grazing incidence below the critical angle are totally or supermirror reflected, which transports and focuses the beam onto the sample.',facts:[['Length',formatLength(g.guide.lengthM)],['Entrance cross-section',`${fmt(entrance.widthM*1000,1)} × ${mm(entrance.heightM,1)}`],['Maximum cross-section',`${fmt(g.guide.midWidthM*1000,0)} × ${mm(g.guide.midHeightM)}`],['Exit cross-section',`${fmt(exit.widthM*1000,1)} × ${mm(exit.heightM,1)}`],['Focal distances, entrance (x, y)',`${fmt(g.guide.linxM,2)} and ${fmt(g.guide.linyM,2)} m`],['Focal distances, exit (x, y)',`${fmt(g.guide.loutxM,2)} and ${fmt(g.guide.loutyM,2)} m`],['Supermirror m-value',[g.guide.supermirrorM].flat().join('–')]]}}
    case'analyser':return{text:`Highly oriented pyrolytic graphite, HOPG(002). Bragg reflection selects the final wavelength λf = ${fmt(final,2)} Å according to λf = 2d sin θ.`,facts:[['Selected wavelength λf',`${fmt(final,2)} Å`],['Size, width × height',`${fmt(g.analyser.widthM*1000,0)} × ${mm(g.analyser.heightM)}`],['Geometry',state.focused?`Vertically focusing, ${g.analyser.columns*g.analyser.rows} segments`:'Flat plate'],['Horizontal scattering angle',`${fmt(degrees(channelAngle(g,index)),0)}°`],['Bragg angle θ',`${fmt(degrees(bragg),2)}°`],['Deflection angle 2θ',`${fmt(degrees(2*bragg),2)}°`],['Distance from sample',formatLength(g.analyser.radiusM)],['Mosaic spread',`${g.analyser.mosaicArcmin} arcmin`],...(e?.normal?[['Crystal normal (x, y, z)',`${fmt(e.normal.x,2)}, ${fmt(e.normal.y,2)}, ${fmt(e.normal.z,2)}`]]:[])]};
    case'detector':return{text:'Position-sensitive detector tube that records the arrival time and axial position of each neutron. The time of flight determines the incident energy.',facts:[['Final wavelength λf',`${fmt(final,2)} Å`],['Active length',formatLength(g.detector.activeLengthM)],['Vertical distance to the analyser',formatLength(det.armSeparation)],['Flight path from the analyser',formatLength(det.rayLength)],['Axial position of the central ray',`${formatLength(Math.abs(det.radialTravel))} from the centre`],['Tube axis (x, y, z)',`${fmt(det.axis.x,2)}, ${fmt(det.axis.y,2)}, ${fmt(det.axis.z,2)}`]]};
    case'filter':return{text:'Harmonic filter that suppresses the higher-order wavelengths λf/n, which also satisfy the Bragg condition of the analyser.',facts:[['Distance from sample',formatLength(g.filters.radiusM)],['Size, width × height',`${fmt(g.filters.widthM*1000,0)} × ${mm(g.filters.heightM)}`]]};
    case'chopper':{const ch=g.choppers?.find(x=>x.id===item.id)||teachingChoppers.find(x=>x.id===item.id),purpose={PSC:'The pulse-shaping chopper (PSC) defines the pulse length and therefore the time resolution.',AOC:'The anti-overlap chopper (AOC) suppresses frame overlap between successive pulses.',BC:'The bandwidth chopper (BC) selects the wavelength band.'}[item.id]||'';return{text:`Rotating absorbing disc with a transmission window. ${purpose} The displayed trajectories are not gated by the chopper.`,facts:ch?[['Distance from source',formatLength(ch.sourceDistanceM)],['Rotation frequency',`${ch.frequencyHz} Hz`],['Phase',`${ch.phaseDeg}°`],['Opening time',`${fmt(ch.openingDeg/(360*ch.frequencyHz)*1000,2)} ms per revolution`]]:[]}}
    case'collimator':return{text:'Radial collimator with absorbing blades that suppresses background neutrons not originating from the sample.',facts:g.collimation?[['Inner radius',formatLength(g.collimation.innerRadiusM)],['Outer radius',formatLength(g.collimation.outerRadiusM)],['Channel width',`${formatLength(g.collimation.innerOpeningM)} to ${formatLength(g.collimation.outerOpeningM)}`],['Blade coating',g.collimation.coating]]:[]};
    case'sampleEnvironment':{const m=g.sampleEnvironment?.magnet;return{text:'Split-pair magnet for measurements in high magnetic fields. Conceptual representation of proposed equipment.',facts:m?[['Magnetic flux density',`${m.fieldT} T`],['Bore diameter',mm(m.boreM)],['Angular acceptance, horizontal × vertical',`${m.horizontalAcceptanceDeg}° × ${m.verticalAcceptanceDeg}°`]]:[]}}
    default:{const q=e?.q?.magnitude,shape={cylinder:'vertical cylinder',sphere:'sphere',cuboid:'cuboid',crystal:'single crystal'}[g.sample.shape];
      return{text:`The scattering sample, represented as a ${shape}. The energy and momentum transferred in the scattering process provide information on its structure and dynamics.`,facts:[['Diameter',formatLength(2*g.sample.radiusM)],['Height',formatLength(g.sample.heightM)],...(Number.isFinite(q)?[['Momentum transfer |Q|',`${fmt(q,2)} Å⁻¹`,'Q = ki − kf is the wavevector transfer. It probes correlations on a length scale of about 2π/|Q|.']]:[])]}}
  }
}
function updateInspector(){
  const g=geometry(),item=state.selectedItem,{text,facts}=describePart(item,g),id=item?.id||'sample';
  $('inspectorTitle').textContent=item?.name||'Sample';$('inspectorText').textContent=text;
  $('selectedVisible').checked=!state.hiddenIds.has(id);$('selectedOpacity').value=state.opacities[id]??1;
  setText('partHint',!item||item.kind==='sample'?'The sample diameter is only 2 cm. Use the Analyser view and zoom in to see the effect of these two controls.':'Visibility and opacity of the selected component.');
  const rows=facts.slice();
  if(item&&item.kind!=='sample'){const p=positionFor(item,g);rows.push(['Position from sample (x, y, z)',`${formatLength(p.x)}, ${formatLength(p.y)}, ${formatLength(p.z)}`,'','wide'])}
  $('coordinates').innerHTML=rows.map(([name,value,note,kind])=>`<div${note||kind?' class="wide"':''}>${name}<br><b>${value}</b>${note?`<small>${note}</small>`:''}</div>`).join('');
  updateMeasure();
}
function updateMeasure(){
  const g=geometry(),[a,b]=state.measurePoints,box=$('measureResult'),hint=$('measureHint');
  box.hidden=!b;hint.hidden=!state.measure;
  if(state.measure)hint.textContent=!a?'Distance measurement: select the first component':!b?`From ${a.name}: select the second component`:`${a.name} → ${b.name}: ${formatLength(distance(positionFor(a,g),positionFor(b,g)))}`;
  if(!b)return;
  const m=measurement(positionFor(a,g),positionFor(b,g));
  box.innerHTML=`${a.name} → ${b.name}<br><strong>Distance ${formatLength(m.distance)}</strong><br>Δx ${formatLength(m.dx)} · Δy ${formatLength(m.dy)} · Δz ${formatLength(m.dz)}`;
}
function updateLive(){const e=currentEvent();if(!e)return;const n=eventAt(e,state.timeS),g=geometry(),bragg=braggAngle(e.lambdaF,g.analyser.dSpacingA),arrival=e.sourceTofS??e.finalTimeS,pulseReference=e.emissionS+g.tof.pulseReferenceOffsetS,effectiveL1=g.tof.effectiveL1M??e.L1;let rec=null;if(e.detected&&effectiveL1>0&&e.secondarySA>0&&e.secondaryAD>0)try{rec=reconstruct(arrival,pulseReference,effectiveL1,e.secondarySA,e.secondaryAD,e.lambdaF)}catch{}const speedNow=Math.hypot(n.velocity.x,n.velocity.y,n.velocity.z),next=e.history?.find(h=>h.timeS>state.timeS+1e-10),finished=state.timeS>=e.finalTimeS;
  const rows=[['Neutron',eventName(e,state.events.indexOf(e))],['State',finished?(e.detected?stateNames.DETECTED:lossReason(e)):state.timeS<e.emissionS?'Before emission':stateNames[n.state]||'In flight'],
    ['Position x, y, z',`${fmt(n.position.x,2)}, ${fmt(n.position.y,2)}, ${fmt(n.position.z,2)} m`],['Velocity',`${fmt(speedNow,0)} m/s`],
    ['Wavelength λi → λf',`${fmt(e.lambdaI,2)} → ${fmt(e.lambdaF,2)} Å`],['Energy Ei → Ef',`${fmt(e.energyI,2)} → ${fmt(e.energyF,2)} meV`],
    ['Energy transfer ΔE',`${fmt(e.deltaE,2)} meV`]];
  if(e.q)rows.push(['Momentum transfer |Q|',`${fmt(e.q.magnitude,2)} Å⁻¹`]);
  rows.push(['Channel, tube',e.channel<0?'Free direction':`${e.channel+1}, tube ${e.tube}`],['Arrival time (TOF)',`${fmt(e.finalTimeS*1e3,3)} ms`]);
  if(e.sourceTofS!==undefined)rows.push(['TOF in imported file',`${fmt(e.sourceTofS*1e3,2)} ms`]);
  if(rec)rows.push(['λi reconstructed from TOF',`${fmt(rec.lambdaI,2)} Å`]);
  if(e.weight!==undefined)rows.push([state.imported?'Imported counts':'Statistical weight',state.imported?fmt(e.weight,0):fmt(e.weight,0)]);
  rows.push(['Result',e.detected?'Detected':lossReason(e)],['Next interaction',next?`${stateNames[next.state]||next.state} at ${fmt(next.timeS*1000,2)} ms`:'None']);
  updateReadingRows(rows);setText('clockReadout',`${fmt(state.timeS*1000,3)} ms`);setText('eventReadout',`${state.imported?'Imported events':'Calculated neutrons'} · ${state.accumulated.length} detected`);$('timeRange').value=Math.round(1000*(state.journeyPlayback&&state.journey?.duration?state.journeyElapsed/state.journey.duration:(state.timeS-state.windowStart)/(state.windowEnd-state.windowStart)));updateJourneyUI();updateLayerNotes();const active=$('activeQEEvent'),sampleArrival=e.sample?e.segments.find(s=>distance(s.end,e.sample)<1e-6)?.endS:null;if(active)active.setAttribute('visibility',sampleArrival!==null&&sampleArrival!==undefined&&state.timeS>=sampleArrival&&state.timeS<=e.finalTimeS+.001?'visible':'hidden');if(state.chapter===10){if(rec){const tfSA=e.secondarySA/speed(e.lambdaF),tfAD=e.secondaryAD/speed(e.lambdaF);$('chapterFormula').textContent=`L₁ ${fmt(effectiveL1,3)} m · t₀ ${fmt(pulseReference*1e6,0)} μs + tᵢ ${fmt(rec.incidentTimeS*1e3,3)} ms + tSA ${fmt(tfSA*1e3,3)} ms + tAD ${fmt(tfAD*1e3,3)} ms = tdet ${fmt(arrival*1e3,3)} ms · reconstructed λᵢ ${fmt(rec.lambdaI,3)} Å`}else $('chapterFormula').textContent='A source-to-sample path and analyser-to-detector path are required for TOF reconstruction.'}else if(state.chapter===7){$('chapterFormula').textContent=`Channel ${e.channel+1} selects λ𝒻 ${fmt(e.lambdaF,2)} Å · A5 ${fmt(degrees(bragg),2)}° · deflection 2A5 ${fmt(degrees(2*bragg),2)}°`}}
let readingNodes=[],readingKeys='';
function updateReadingRows(rows){
  const keys=rows.map(row=>row[0]).join('|');
  if(keys!==readingKeys){
    readingKeys=keys;readingNodes=[];
    const fragment=document.createDocumentFragment();
    for(const [label] of rows){const row=document.createElement('div'),small=document.createElement('small'),value=document.createElement('b');small.textContent=label;row.append(small,value);fragment.append(row);readingNodes.push(value)}
    $('liveReadings').replaceChildren(fragment);
  }
  rows.forEach((row,i)=>{if(readingNodes[i].textContent!==row[1])readingNodes[i].textContent=row[1]});
}
function setText(id,value){const element=$(id);if(element.textContent!==value)element.textContent=value}
let regenerateFrame=0;
function queueRegenerate(){if(regenerateFrame)return;regenerateFrame=requestAnimationFrame(()=>{regenerateFrame=0;regenerate()})}
function svgEl(tag,attrs,text=''){const x=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));x.textContent=text;return x}
let bankAnnotations=null;
function annotateBank(){
  const svg=$('annotations'),w=scene.cssWidth,h=scene.cssHeight;
  const set=(node,attrs)=>{for(const [key,value] of Object.entries(attrs))if(node.getAttribute(key)!==String(value))node.setAttribute(key,String(value))};
  set(svg,{viewBox:`0 0 ${w} ${h}`});
  // Keep the same SVG nodes while balls move. Replacing every label on every
  // frame causes needless repainting and makes the numbers shimmer.
  if(!bankAnnotations||bankAnnotations.root.parentNode!==svg){
    const root=svgEl('g',{});svg.replaceChildren(root);bankAnnotations={root,labels:new Map()};
  }
  const {root,labels}=bankAnnotations;
  const events=state.events.filter(e=>state.activeEventIds.includes(e.id));
  const wanted=[];
  const label=(position,text,dx,dy)=>{
    let item=labels.get(text);
    if(!item){
      const group=svgEl('g',{}),line=svgEl('line',{stroke:'#456a79','stroke-width':1});
      const rect=svgEl('rect',{height:25,rx:5,fill:'#f6fbfc',stroke:'#7fa4b3'});
      const caption=svgEl('text',{'text-anchor':'middle',class:'bankFlightLabel'},text);
      group.append(line,rect,caption);root.append(group);item={group,line,rect,caption};labels.set(text,item);
    }
    const p=position&&camera.project(position,w,h),visible=p&&p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h;
    if(visible)wanted.push({item,p,x:p.x+dx,y:p.y+dy,w:text.length*7+18,h:25});else set(item.group,{visibility:'hidden'});
  };
  const names=state.toggles.dimensions,middle=events[Math.floor(events.length/2)];
  label(names&&V(),'Sample',-80,-45);
  label(names&&state.toggles.filters&&middle?.filter,'Filters',-45,-75);
  label(names&&state.toggles.analysers&&middle?.analyser,'Analysers',70,-45);
  label(names&&state.toggles.detectors&&middle?.detector,'Detectors',70,55);
  const places=placeLabels(wanted,{width:w,height:h,obstacles:labelObstacles(),gap:6});
  wanted.forEach(({item,p},n)=>{
    const at=places[n];set(item.group,{visibility:at?'visible':'hidden'});if(!at)return;
    set(item.line,{x1:p.x,y1:p.y,x2:at.x,y2:at.y});set(item.rect,{x:at.x-at.w/2,y:at.y-12.5,width:at.w});set(item.caption,{x:at.x,y:at.y+4});
  });
}
function annotateJourney(){
  const svg=$('annotations'),w=scene.cssWidth,h=scene.cssHeight,event=currentEvent();
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.replaceChildren();if(!event)return;
  const point=sampleJourney(state.journey,state.journeyElapsed),close=point?.cameraMix>.98;
  const wanted=[];
  const label=(position,text,dx,dy,active=false)=>{
    if(!position||!state.toggles.dimensions)return;const p=camera.project(position,w,h);
    if(!p||p.x<0||p.x>w||p.y<0||p.y>h)return;
    wanted.push({p,text,active,x:p.x+dx,y:p.y+dy,w:text.length*7+20,h:25});
  };
  if(close){
    label(event.sample,'2 · Sample',-65,-65,point.stage.key==='sample');
    if(state.toggles.filters)label(event.filter,'3 · Filter',-30,-115,point.stage.key==='filter');
    if(state.toggles.analysers)label(event.analyser,'4 · Analyser',70,-70,point.stage.key==='analyser');
    if(state.toggles.detectors&&event.detected)label(event.detector,'5 · Detector',75,65,point.stage.key==='detector');
  }else if(point?.cameraMix<.02){
    label(event.points[0],'Pulsed source',0,-65);
    const bounds=guideBounds(geometry());label(V(0,0,(bounds.entranceZ+bounds.exitZ)/2),`${fmt(geometry().guide.lengthM,0)} m neutron guide`,0,-65,true);
    label(V(0,0,bounds.exitZ),'To sample →',0,-65);
  }
  const places=placeLabels(wanted,{width:w,height:h,obstacles:labelObstacles(),gap:6});
  wanted.forEach(({p,text,active},n)=>{
    const at=places[n];if(!at)return;const {x,y}=at,length=Math.hypot(x-p.x,y-p.y)||1,pad=state.ballSize/2+10;
    if(length>pad+10)svg.append(svgEl('line',{x1:p.x+(x-p.x)*pad/length,y1:p.y+(y-p.y)*pad/length,x2:x,y2:y,stroke:active?'#007c89':'#628390','stroke-width':active?2:1}));
    svg.append(svgEl('rect',{x:x-at.w/2,y:y-12.5,width:at.w,height:25,rx:5,fill:active?'#d4f3f0':'#f5fafc',stroke:active?'#007c89':'#95b3bf','stroke-width':active?2:1}));
    svg.append(svgEl('text',{x,y:y+4,'text-anchor':'middle',class:'journeyLabel'},text));
  });
  const neutron=eventAt(event,state.timeS),p=camera.project(neutron.position,w,h);
  if(p&&p.x>20&&p.x<w-20&&p.y>0&&p.y<h){
    const x=Math.max(66,Math.min(w-66,p.x)),y=Math.min(h-24,p.y+state.ballSize/2+29);
    svg.append(svgEl('text',{x,y,'text-anchor':'middle',class:'journeyLabel'},`λ = ${fmt(neutron.lambdaA,2)} Å`));
  }
}
/** Fixed boxes over the 3D view that labels must not cover. */
let obstacleCache=null,obstacleTime=0;
function labelObstacles(){
  if(obstacleCache&&performance.now()-obstacleTime<250)return obstacleCache;
  obstacleTime=performance.now();
  const host=$('canvasWrap').getBoundingClientRect();
  return obstacleCache=[...$('canvasWrap').querySelectorAll('.wavelengthLegend,.sceneTruth,.analyserLegend,.axiswidget,.viewhint,.measureHint')].map(el=>el.getBoundingClientRect()).filter(r=>r.width).map(r=>({x:r.left-host.left+r.width/2,y:r.top-host.top+r.height/2,w:r.width,h:r.height}));
}
function drawMeasureLine(){
  if(state.measurePoints.length!==2)return;
  const g=geometry(),[a,b]=state.measurePoints.map(item=>camera.project(positionFor(item,g),scene.cssWidth,scene.cssHeight));
  if(a&&b)$('annotations').append(svgEl('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,class:'measureLine'}));
}
function annotate(){
  if(isBankPlayback())annotateBank();else if(state.journeyPlayback)annotateJourney();else annotateView();
  $('annotations').querySelector(':scope>.measureLine')?.remove();drawMeasureLine();
}
function annotateView(){const svg=$('annotations'),w=scene.cssWidth,h=scene.cssHeight;svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.replaceChildren();const defs=svgEl('defs',{}),marker=svgEl('marker',{id:'dimensionArrow',viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:6,markerHeight:6,orient:'auto-start-reverse'});marker.append(svgEl('path',{d:'M0 0 L8 4 L0 8 Z',fill:'#b1ced9'}));defs.append(marker);svg.append(defs);const g=geometry(),selected=state.selectedChannel,selectedFinal=state.events.find(e=>e.channel===selected)?.lambdaF??state.lambdaF,bragg=braggAngle(selectedFinal,g.analyser.dSpacingA),ana=analyserPosition(g,selected),det=detectorGeometry(g,selected,bragg),proj=p=>camera.project(p,w,h);const visible=p=>p&&p.x>=-70&&p.x<=w+70&&p.y>=-30&&p.y<=h+30;
  // Collect every label first, then place them so that none overlap.
  const labels=[],addLabel=(x,y,text,cls='dimText',attrs={})=>labels.push({x,y,w:labelWidth(text),h:16,text,cls,attrs});
  const dim=(a,b,text,offset=0)=>{const p=proj(a),q=proj(b);if(!visible(p)||!visible(q))return;const dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,ax=p.x+nx*offset,ay=p.y+ny*offset,bx=q.x+nx*offset,by=q.y+ny*offset;svg.append(svgEl('line',{x1:ax,y1:ay,x2:bx,y2:by,class:'dimLine','marker-start':'url(#dimensionArrow)','marker-end':'url(#dimensionArrow)'}));addLabel((ax+bx)/2,(ay+by)/2-9,text)};
  if(state.toggles.dimensions){if(state.preset==='full'){const bounds=guideBounds(g);dim(sourcePosition(g),V(),`Source to sample ${formatLength(nominalL1(g))}`,-18);dim(V(0,0,bounds.entranceZ),V(0,0,bounds.exitZ),`Neutron guide ${formatLength(g.guide.lengthM)}`,15)}else{dim(V(),ana,`Sample to analyser ${formatLength(distance(V(),ana))}`,-15);dim(ana,det.centralRayHit,`Analyser to detector ${formatLength(det.rayLength)}`,15);dim(ana,det.center,`Vertical separation ${formatLength(det.armSeparation)}`,-10);if(g.filters){const f=filterPosition(g,selected);dim(V(),f,`Sample to filter ${formatLength(g.filters.radiusM)}`,19);dim(f,ana,`Filter to analyser ${formatLength(distance(f,ana))}`,-22)}if(state.preset==='analyser'||state.preset==='detector'){const r=g.sample.radiusM,t=V(Math.cos(channelAngle(g,selected)),0,-Math.sin(channelAngle(g,selected))),tube=det.tubeCenters[state.selectedTube-1],axis=det.axis;dim(add(ana,scale(t,-g.analyser.widthM/2)),add(ana,scale(t,g.analyser.widthM/2)),`Crystal width ${formatLength(g.analyser.widthM)}`,15);dim(add(tube,scale(axis,-g.detector.activeLengthM/2)),add(tube,scale(axis,g.detector.activeLengthM/2)),`Active length ${formatLength(g.detector.activeLengthM)}`,-13);dim(V(-r,0,0),V(r,0,0),`Sample diameter ${formatLength(2*r)}`,13);dim(V(0,-g.sample.heightM/2,0),V(0,g.sample.heightM/2,0),`Sample height ${formatLength(g.sample.heightM)}`,-14)}}}
  if(state.toggles.horizontalAngles&&state.preset!=='full'){const a=channelAngle(g,selected),origin=proj(V()),p=proj(scale(V(Math.sin(a),0,Math.cos(a)),.24));if(visible(origin)&&visible(p))addLabel((origin.x+p.x)/2+8,(origin.y+p.y)/2-7,`Channel angle ${fmt(degrees(a),0)}°`)}
  if(state.toggles.bragg&&state.preset!=='full'){const p=proj(add(ana,V(0,.08,0)));if(visible(p)){addLabel(p.x,p.y-8,`Bragg angle ${fmt(degrees(bragg),1)}°`,'dimText braggText');addLabel(p.x,p.y+8,`Deflection 2θ ${fmt(degrees(2*bragg),1)}°`,'dimText deflectionText')}}
  if(state.toggles.tofLabels){const e=currentEvent();if(e){const p=proj(eventAt(e,state.timeS).position);if(visible(p))addLabel(p.x+34,p.y-22,`${fmt(state.timeS*1000,2)} ms`)}}
  if(state.toggles.axes)for(const [axis,col,label] of [[V(1,0,0),'#fb6f72','+X'],[V(0,1,0),'#69db80','+Y'],[V(0,0,1),'#75a8ff','+Z']])for(const side of [1,-1]){const p=proj(scale(axis,side*.14));if(visible(p))addLabel(p.x,p.y,side>0?label:`−${label.slice(1)}`,'axisText',{fill:col})}
  const places=placeLabels(labels,{width:w,height:h,obstacles:labelObstacles()});
  labels.forEach((label,i)=>{const at=places[i];if(!at)return;if(Math.hypot(at.x-label.x,at.y-label.y)>24)svg.append(svgEl('line',{x1:label.x,y1:label.y+9,x2:at.x,y2:at.y+(at.y<label.y?at.h/2:-at.h/2),class:'labelLeader'}));svg.append(svgEl('text',{x:at.x,y:at.y+4,'text-anchor':'middle',class:label.cls,...label.attrs},label.text))});
  if(state.hovered){const p=proj(positionFor(state.hovered,g));if(visible(p))svg.append(svgEl('circle',{cx:p.x,cy:p.y,r:13,fill:'none',stroke:'#94e7e4','stroke-width':1.5}))}
}
function widget(){const el=$('axisWidget'),m=el;el.replaceChildren();const eye=camera.eye(),c=camera.target,p=(v)=>camera.project(add(c,scale(v,camera.distance*.05)),100,100),o=p(V());if(!o)return;for(const [v,color,label] of [[V(1,0,0),'#f76f70','X'],[V(0,1,0),'#6bd985','Y'],[V(0,0,1),'#77a8ff','Z']]){const tip=p(v);if(!tip)continue;const dx=(tip.x-o.x)*2.6,dy=(tip.y-o.y)*2.6;el.append(svgEl('line',{x1:42,y1:42,x2:42+dx,y2:42+dy,stroke:color,'stroke-width':2.4,'data-axis':label}));el.append(svgEl('text',{x:42+dx*1.18,y:42+dy*1.18,fill:color,'font-size':12,'font-weight':700,'text-anchor':'middle','data-axis':label},label))}}
function selectItem(item){state.selectedItem=item;if(item?.id){const m=item.id.match(/-(\d+)/);if(m&&['analyser','detector','filter','collimator'].includes(item.kind)){state.selectedChannel=Number(m[1]);if(item.kind==='detector')state.selectedTube=Number(item.id.split('-').at(-1));regenerate()}}updateInspector()}
function applyArchivedRun(run,detectors=[]){const p=run.parameters||{},g=structuredClone(profiles.current),set=(obj,key,value)=>{if(Number.isFinite(value))obj[key]=value};state.archiveRun={id:run.id,name:run.name,relativePath:run.relativePath};state.profile='current';state.modified=false;g.status='archivedRun';g.source.status=g.guide.status=g.sample.status=g.analyser.status=g.detector.status='run metadata';
  set(g.source,'frequencyHz',p.source_frequency);set(g.source,'pulseLengthS',p.pulse_length);set(g.source,'moderatorTauS',p.moderator_tau);set(g.source,'moderatorN',p.moderator_n);if(Number.isFinite(p.lambda_min)&&Number.isFinite(p.lambda_max)&&p.lambda_max>p.lambda_min)g.source.bandA=[p.lambda_min,p.lambda_max];
  set(g.guide,'lengthM',p.guide_length);set(g.guide,'sourceGapM',p.d_source_guide);set(g.guide,'sampleGapM',p.d_guide_sample);set(g.guide,'midWidthM',p.guide_xwidth);set(g.guide,'midHeightM',p.guide_yheight);set(g.guide,'linxM',p.linx);set(g.guide,'linyM',p.liny);set(g.guide,'loutxM',p.loutx);set(g.guide,'loutyM',p.louty);set(g.sample,'radiusM',p.sample_radius);set(g.sample,'heightM',p.sample_height);
  set(g.analyser,'radiusM',p.d_sample_analyser);set(g.analyser,'finalWavelengthA',p.lambda_f);set(g.analyser,'dSpacingA',p.analyser_d);set(g.analyser,'mosaicArcmin',p.analyser_mosaic_h);set(g.analyser,'widthM',p.analyser_height);set(g.analyser,'heightM',p.analyser_width);set(g.analyser,'columns',p.analyser_NV);set(g.analyser,'rows',p.analyser_NH);if(Number.isFinite(p.offset))g.analyser.bankOffsetRad=radians(p.offset);
  set(g.detector,'armVerticalSeparationM',p.analyser_detector_distance);set(g.detector,'pairCombinedWidthM',p.detector_x);set(g.detector,'activeLengthM',p.detector_y);const centers=Array.from({length:g.analyser.count},()=>[]);for(const d of detectors)if(d.channel>=0&&d.channel<centers.length&&[1,2].includes(d.tube)){const v=d.sampleCenteredPositionM;centers[d.channel][d.tube-1]=V(v[0],v[1],v[2])}if(centers.some(x=>x.length===2&&x.every(Boolean)))g.detector.storedCenters=centers;
  g.choppers=[];g.filters=null;g.collimation=null;g.sampleEnvironment=null;state.g=g;state.lambdaF=g.analyser.finalWavelengthA;state.lambdaI=Math.max(g.source.bandA[0],Math.min(3,g.source.bandA[1]));state.A3Rad=Number.isFinite(p.A3)?radians(p.A3):0;g.sample.rotationYRad=state.A3Rad;state.focused=false;state.qeBandA=[...g.source.bandA];state.imported=false;state.toggles.choppers=false;state.toggles.collimators=false;state.toggles.supports=false;state.hiddenIds.clear();state.opacities={};state.selectedItem={id:'sample',name:`${run.name} · sample`,kind:'sample',status:'run metadata'};$('profileSelect').value='current';regenerate();renderStaticUI()}
/** Back to the research-design settings; the camera and playback stay as they are. */
function resetParameters(){
  state.unit='m';state.freeAlphaRad=radians(-60);state.selectedChannel=15;state.selectedTube=1;
  state.mode=chapters[state.chapter].mode;$('mode').value=state.mode;
  state.journeyPlayback=['journey','bank'].includes(state.preset)||state.mode==='bank';
  setProfile(state.profile);
}
function wire(){$('mode').replaceChildren(...Object.entries(modeInfo).map(([key,{name}])=>new Option(name,key)));renderStaticUI();setProfile('research');setPreset('bank');
  let savedSpeed=null;try{savedSpeed=localStorage.getItem('fantastic-animation-speed')}catch{}setAnimationSpeed(savedSpeed===null ? .25 : Number(savedSpeed));
  $('bankReplay').onclick=startBankPlayback;$('bankBatchSize').onchange=e=>{state.bankBatchSize=Number(e.target.value);startBankPlayback()};
  $('bankPrev').onclick=()=>seekBankWave((state.lastBankWave??0)-1);$('bankNext').onclick=()=>seekBankWave((state.lastBankWave??0)+1);
  $('bankChannels').onclick=e=>{const button=e.target.closest('[data-bank-channel]');if(!button)return;const channel=Number(button.dataset.bankChannel),event=state.events.find(x=>x.channel===channel&&x.tube===currentEvent()?.tube)||state.events.find(x=>x.channel===channel);if(event)seekBankWave(event.presentationWave,channel)};
  $('speedExact').onchange=e=>setAnimationSpeed(Number(e.target.value));$('speedPresets').onclick=e=>{const button=e.target.closest('[data-speed]');if(button)setAnimationSpeed(Number(button.dataset.speed))};$('chapters').addEventListener('click',e=>{const b=e.target.closest('[data-chapter]');if(b)goChapter(Number(b.dataset.chapter))});$('layers').addEventListener('change',e=>{const k=e.target.dataset.layer;if(k){state.toggles[k]=e.target.checked;scene.invalidate();updateAll()}});$('presets').addEventListener('click',e=>{const b=e.target.closest('[data-preset]');if(b)setPreset(b.dataset.preset)});$('prevChapter').onclick=()=>goChapter(state.chapter-1);$('nextChapter').onclick=()=>goChapter(state.chapter+1);$('resetView').onclick=()=>setPreset(chapters[state.chapter].view);$('measureToggle').onclick=()=>{state.measure=!state.measure;state.measurePoints=[];renderStaticUI();updateInspector();annotate()};$('resetParameters').onclick=resetParameters;$('selectedVisible').onchange=e=>{const id=state.selectedItem?.id||'sample';if(e.target.checked)state.hiddenIds.delete(id);else state.hiddenIds.add(id);scene.invalidate()};$('selectedOpacity').oninput=e=>{state.opacities[state.selectedItem?.id||'sample']=Number(e.target.value);scene.invalidate()};$('axisWidget').addEventListener('click',e=>{const axis=e.target.dataset.axis;if(axis)setPreset({X:'side',Y:'top',Z:'front'}[axis])});$('screenshot').onclick=()=>{const a=document.createElement('a');const canvas=document.createElement('canvas');canvas.width=$('scene').width;canvas.height=$('scene').height;const context=canvas.getContext('2d');context.drawImage($('scene'),0,0);neutrons.drawSnapshot(context,canvas.width/scene.cssWidth,canvas.height/scene.cssHeight);a.href=canvas.toDataURL('image/png');a.download='fantastic-3d-view.png';a.click()};$('themeButton').onclick=()=>{const light=document.body.classList.toggle('light');$('helpLink').href=light?'./help.html':'./help.html?theme=dark';scene.invalidate()};$('profileSelect').onchange=e=>setProfile(e.target.value);
  $('channel').oninput=e=>{state.selectedChannel=Number(e.target.value);state.selectedItem={id:`analyser-${state.selectedChannel}`,name:`Analyser ${state.selectedChannel+1}`,kind:'analyser',status:state.g.status};state.imported=false;queueRegenerate()};$('tubeSelect').onchange=e=>{state.selectedTube=Number(e.target.value);if(state.selectedItem?.kind==='detector')state.selectedItem={id:`tube-${state.selectedChannel}-${state.selectedTube}`,name:`Detector tube ${state.selectedTube}, channel ${state.selectedChannel+1}`,kind:'detector',status:state.g.status};state.imported=false;regenerate()};$('lambdaI').oninput=e=>{state.lambdaI=Number(e.target.value);state.imported=false;queueRegenerate()};$('lambdaF').oninput=e=>{state.lambdaF=Number(e.target.value);state.g.analyser.finalWavelengthA=state.lambdaF;state.modified=true;state.imported=false;queueRegenerate()};$('freeAlpha').oninput=e=>{state.freeAlphaRad=radians(Number(e.target.value));state.mode='free';$('mode').value='free';if(state.preset==='bank')state.preset='journey';state.imported=false;queueRegenerate();renderStaticUI()};$('unit').onchange=e=>{state.unit=e.target.value;updateInspector();if(!isBankPlayback())annotate()};$('focusMode').onchange=e=>{state.focused=e.target.value==='focused';state.imported=false;regenerate()};$('process').onchange=e=>{state.lambdaI=incidentForProcess(e.target.value,state.lambdaF,state.g.source.bandA);state.imported=false;regenerate()};
  $('mode').onchange=e=>{const wasBank=isBankPlayback();state.mode=e.target.value;state.imported=false;if(state.mode==='bank'){startBankPlayback();return}if(wasBank){state.preset='journey';state.journeyPlayback=true}regenerate();renderStaticUI()};$('eventSelect').onchange=e=>{state.selectedEventIndex=Number(e.target.value);const selected=currentEvent();if(selected?.channel>=0)state.selectedChannel=selected.channel;if([1,2].includes(selected?.tube))state.selectedTube=selected.tube;resetJourney();state.accumulated=[];scene.invalidate();updateAll()};$('sourceFrequency').onchange=e=>{const frequencyHz=Number(e.target.value);if(!(frequencyHz>0&&frequencyHz<=1000)){e.target.value=state.g.source.frequencyHz;return}state.g.source.frequencyHz=frequencyHz;state.modified=true;state.imported=false;regenerate()};for(const id of ['qeBandMin','qeBandMax'])$(id).onchange=()=>{const lo=Number($('qeBandMin').value),hi=Number($('qeBandMax').value);if(!(lo>0&&hi>lo)){ $('qeBandStatus').textContent='The minimum must be smaller than the maximum';$('qeBandStatus').classList.add('invalid');return}state.qeBandA=[lo,hi];$('qeBandStatus').classList.remove('invalid');updateAll()};$('ballSize').oninput=e=>{state.ballSize=Number(e.target.value);$('ballSizeOut').textContent=`${state.ballSize} px`};$('journeyStages').onclick=e=>{const button=e.target.closest('[data-stage]');if(button)jumpToStage(button.dataset.stage)};$('speed').oninput=e=>setAnimationSpeed(speedFromSlider(e.target.value));$('histMode').onchange=e=>{state.histMode=e.target.value;renderHistogram()};
  $('play').onclick=$('journeyPlay').onclick=()=>{state.playing=!state.playing;updatePlayButton()};
  $('restart').onclick=()=>{state.timeS=state.windowStart;resetJourney();if(isBankPlayback())seekBankWave(0);state.accumulated=[];updateAll()};
  $('stepBack').onclick=()=>stepAnimation(-1);$('stepForward').onclick=()=>stepAnimation(1);
  $('timeRange').oninput=e=>{
    state.playing=false;updatePlayButton();const fraction=Number(e.target.value)/1000;
    if(state.journeyPlayback&&state.journey.duration){state.journeyElapsed=state.journey.duration*fraction;applyPlayhead();syncAccumulated();if(['journey','bank'].includes(state.preset))updateJourneyCamera()}
    else state.timeS=state.windowStart+(state.windowEnd-state.windowStart)*fraction;
    updateLive();
  };$('eventImport').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const imported=importEvents(await f.text(),f.name,geometry());if(!imported.length)throw Error('it contains no valid events');state.events=imported;state.selectedEventIndex=0;state.imported=true;state.accumulated=[];state.windowStart=Math.min(...imported.map(x=>x.emissionS));state.windowEnd=Math.max(...imported.map(x=>x.finalTimeS))+.001;state.timeS=state.windowStart;resetJourney();$('importStatus').textContent=`${imported.length} ${imported.length===1?'event':'events'} from ${f.name}`;updateAll()}catch(err){$('importStatus').textContent=`The file could not be read: ${err.message}`}};
  const canvas=$('scene');let drag=null;canvas.addEventListener('pointerdown',e=>{leaveJourneyCamera();drag={x:e.clientX,y:e.clientY,moved:false,pan:e.shiftKey||e.button===2};canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>1)drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;if(drag.pan)camera.pan(dx,dy);else camera.orbit(dx,dy);return}state.hovered=scene.pick(x,y,camera);const tip=$('tooltip');if(state.hovered){tip.hidden=false;tip.textContent=state.hovered.name;tip.style.left=`${Math.min(x+15,r.width-210)}px`;tip.style.top=`${Math.min(y+12,r.height-35)}px`}else tip.hidden=true});canvas.addEventListener('pointerup',e=>{if(!drag)return;const moved=drag.moved;drag=null;if(moved)return;const r=canvas.getBoundingClientRect(),item=scene.pick(e.clientX-r.left,e.clientY-r.top,camera);if(item){if(state.measure){state.measurePoints.push(item);if(state.measurePoints.length>2)state.measurePoints=[item];updateInspector();annotate()}else selectItem(item)}});canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{e.preventDefault();leaveJourneyCamera();camera.zoom(e.deltaY)},{passive:false});document.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea,button,a,summary'))return;if(e.key===' '){e.preventDefault();$('play').click()}if(e.key==='ArrowRight')$('stepForward').click();if(e.key==='ArrowLeft')$('stepBack').click()})}
let last=performance.now(),lastUI=0,lastFrame=last,frames=0,lastAnnotation=0,instrumentVisible=true,activeWorkspace='instrument';
const visibilityObserver=new IntersectionObserver(entries=>{instrumentVisible=entries[0].isIntersecting;last=performance.now()});visibilityObserver.observe($('canvasWrap'));
document.addEventListener('visibilitychange',()=>{last=performance.now()});
/** Choppers sit in the long guide, so say when they are outside the picture. */
function updateLayerNotes(){
  const note=document.querySelector('[data-layer-note="choppers"]'),box=document.querySelector('[data-layer="choppers"]');if(!note)return;
  const seen=scene.choppersInFrame(geometry(),camera);
  if(box.disabled===seen){box.disabled=!seen;note.textContent=seen?'':'Outside the field of view. Select Full beamline.'}
}
function updateJourneyUI(){
  const point=state.journeyPlayback?sampleJourney(state.journey,state.journeyElapsed):null,bank=isBankPlayback();
  const status=point?(point.stage.label===currentEvent()?.absorptionReason?lossReason(currentEvent()):point.stage.label)+(bank?` · tube ${point.stage.tube}`:''):'Select a flight stage below';if($('journeyStatus').textContent!==status)$('journeyStatus').textContent=status;
  setText('journeyNote',state.imported?'Neutrons from the imported file.':modeInfo[state.mode].note);
  $('bankControls').hidden=!bank;$('bankChannels').hidden=!bank;$('bankReplay').classList.toggle('active',bank);
  if(bank){
    const hits=state.events.filter(e=>e.detected&&e.finalTimeS<=state.timeS);setText('bankProgress',`Group ${(point?.stage.wave??0)+1} of ${state.journey.waves} · ${hits.length} of ${state.events.length} neutrons detected`);
    setText('sceneRayCount',`${geometry().analyser.count} channels · ${hits.length} detected`);setText('sceneTruthNote','The number on a marker is its analyser channel. Calculated trajectories, not measured data.');
    if($('bankChannels').children.length!==geometry().analyser.count)$('bankChannels').innerHTML=Array.from({length:geometry().analyser.count},(_,channel)=>`<button data-bank-channel="${channel}" aria-label="Replay analyser channel ${channel+1}">${channel+1}</button>`).join('');
    for(const button of $('bankChannels').children){const channel=Number(button.dataset.bankChannel),count=hits.filter(e=>e.channel===channel).length;button.classList.toggle('active',point?.stage.channels.includes(channel));button.classList.toggle('complete',count===2);button.title=`Channel ${channel+1}: ${count} of 2 tubes detected`}
  }else setText('sceneTruthNote',state.imported?'Read from the imported file.':'Calculated trajectories and flight times, not measured data.');
  $('canvasWrap').classList.toggle('journeyActive',state.journeyPlayback);$('canvasWrap').classList.toggle('bankActive',bank);
  if($('timelineMarks').dataset.bank!==String(bank)){$('timelineMarks').dataset.bank=String(bank);$('timelineMarks').innerHTML=(bank?['START','TUBE 1, ALL CHANNELS','TUBE 2, ALL CHANNELS','END']:['SOURCE','SAMPLE','ANALYSER','DETECTOR']).map(label=>`<span>${label}</span>`).join('')}
  $('timeRange').setAttribute('aria-label',state.journeyPlayback?'Neutron journey progress':'Physical animation time');
  for(const button of document.querySelectorAll('[data-stage]')){
    button.classList.toggle('active',point?.stage.key===button.dataset.stage);
    button.setAttribute('aria-pressed',String(point?.stage.key===button.dataset.stage));
    button.disabled=!(bank&&['guide','sample'].includes(button.dataset.stage))&&!state.journey?.stages.some(stage=>stage.key===button.dataset.stage);
  }
}
function updateJourneyCamera(){
  const point=sampleJourney(state.journey,state.journeyElapsed);if(!point)return;
  const aspect=scene.cssWidth/scene.cssHeight;
  Object.assign(camera,isBankPlayback()?bankCamera(geometry(),aspect):journeyCamera(geometry(),currentEvent(),point.cameraMix,aspect));
}
function animate(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(document.hidden||!instrumentVisible||activeWorkspace!=='instrument'){lastFrame=now;frames=0;requestAnimationFrame(animate);return}
  if(state.playing){
    let loop=false;
    if(state.journeyPlayback&&state.journey?.duration){
      state.journeyElapsed+=dt*state.speed;
      if(state.journeyElapsed>state.journey.duration){state.journeyElapsed%=state.journey.duration;loop=true}
      applyPlayhead();
    }else{state.timeS+=dt*state.speed*(state.windowEnd-state.windowStart)/7.5;if(state.timeS>state.windowEnd){state.timeS=state.windowStart;loop=true}}
    if(loop){state.accumulated=[];updateAll()}
    const detected=state.events.filter(e=>e.detected&&e.finalTimeS<=state.timeS&&!state.accumulated.some(x=>x.id===e.id));
    if(detected.length){
      state.accumulated.push(...detected);
      renderHistogram();renderQE();
    }
  }
  camera.update(dt);
  if(['journey','bank'].includes(state.preset))updateJourneyCamera();
  else if(state.preset==='follow'){const ev=currentEvent();if(ev)camera.target=eventAt(ev,state.timeS).position}
  const sceneChanged=scene.render({g:geometry(),camera,selected:state.selectedChannel,toggles:state.toggles,events:state.events,timeS:state.timeS,focus:isBankPlayback()?'bank':state.journeyPlayback?'journey':state.preset,hiddenIds:state.hiddenIds,opacities:state.opacities,focused:state.focused,selectedTube:state.selectedTube,selectedEventId:currentEvent()?.id,animationMode:state.imported&&state.mode==='bank'?'single':state.mode,activeEventIds:isBankPlayback()?state.activeEventIds:null,externalParticles:true,ballSize:state.ballSize,light:document.body.classList.contains('light')});
  neutrons.render({events:state.events,timeS:state.timeS,camera,width:scene.cssWidth,height:scene.cssHeight,band:geometry().source.bandA,ballSize:state.ballSize,selectedEventId:currentEvent()?.id,activeEventIds:isBankPlayback()?state.activeEventIds:null,numbered:isBankPlayback(),trails:state.toggles.trails});
  if(sceneChanged||(!isBankPlayback()&&now-lastAnnotation>150)){annotate();widget();lastAnnotation=now}
  if(now-lastUI>200){updateLive();lastUI=now}
  frames++;if(now-lastFrame>1000){setText('fpsLabel',`${frames} frames/s`);frames=0;lastFrame=now}
  requestAnimationFrame(animate);

}

wire();state.selectedItem={id:'sample',name:'Sample',kind:'sample',p:V(),status:state.g.status};updateAll();
document.addEventListener('fantastic-run-select',event=>applyArchivedRun(event.detail.run,event.detail.detectors));
document.addEventListener('fantastic-detector-select',event=>{const {channel,tube}=event.detail;if(!Number.isInteger(channel)||![1,2].includes(tube))return;state.selectedChannel=channel;state.selectedTube=tube;state.selectedItem={id:`tube-${channel}-${tube}`,name:`Archived selection · detector ${channel+1}.${tube}`,kind:'detector',status:'saved histogram'};setPreset('detector');updateAll();scene.invalidate()});
document.addEventListener('fantastic-detector-intensity',event=>{state.detectorIntensities=new Map(event.detail.map(x=>[`tube-${x.channel}-${x.tube}`,x.level]));scene.detectorIntensities=state.detectorIntensities;scene.invalidate()});
const topbar=document.querySelector('.topbar');new ResizeObserver(()=>document.documentElement.style.setProperty('--topbar-height',`${topbar.offsetHeight}px`)).observe(topbar);
initVirtualLab({onWorkspace:name=>{activeWorkspace=name;document.body.classList.toggle('workspaceOpen',name!=='instrument');last=performance.now();if(name==='instrument')scene.invalidate()}});
requestAnimationFrame(animate);
