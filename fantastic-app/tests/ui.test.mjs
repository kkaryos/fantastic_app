import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {profiles} from '../src/config/fantasticGeometry.js';
import {createModeEvents} from '../src/physics/eventEngine.js';
import {modeInfo,lossReason,lossSummary,overriddenSettings,incidentForProcess} from '../src/ui/explain.js';
import {placeLabels} from '../src/ui/labels.js';
import {WebGLScene} from '../src/scene/webgl.js';
const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');
const g=profiles.research,defaults={lambdaI:3,lambdaF:4.2,channel:15,tube:1,A3Rad:0,phiRad:0,freeAlphaRad:-Math.PI/3,focused:false,bankBatchSize:6,filterEnabled:true};
const events=(mode,change={},geometry=g)=>createModeEvents(geometry,mode,{...defaults,...change});
const close=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);

test('default results are unchanged: detector hits, energy change and momentum transfer',()=>{
  // Recorded from the version before the usability clean-up.
  for(const [mode,hits,total] of [['bank',60,60],['single',1,1],['multi',5,5],['pulse',34,60],['train',102,180],['channels',30,30],['analyser-scan',60,60],['focus',1,3],['free',0,7]]){
    const list=events(mode);assert.equal(list.length,total,mode);assert.equal(list.filter(e=>e.detected).length,hits,mode);
  }
  const [e]=events('single');close(e.deltaE,4.451929252);close(e.q.magnitude,1.868499032);
});
test('removed controls are gone and every id used by the app exists on the page',async()=>{
  const [html,app]=await Promise.all([read('index.html'),read('src/app.js')]);
  for(const id of ['A3','phi','sampleShape','sampleEnvironment','sampleRadius','sampleHeight','bankOffset','analyserRadius','detectorArm','guideLength','sourceMin','sourceMax','effectiveL1','pulseOffset','ubMatrix','ubConvention'])assert.ok(!html.includes(`id="${id}"`)&&!app.includes(`$('${id}')`),id);
  assert.ok(!/paperDesign|Adjust geometry|UB unavailable|Rotate A3|crystalAxes|verticalAngles/.test(html+app));
  for(const [,id] of app.matchAll(/\$\('([A-Za-z]+)'\)/g))assert.ok(html.includes(`id="${id}"`)||id==='activeQEEvent',id);
  const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,'duplicate id');
});
test('every neutron view has a plain name, a note and a full explanation of losses',()=>{
  for(const mode of Object.keys(modeInfo)){
    assert.ok(modeInfo[mode].name&&modeInfo[mode].note,mode);
    const list=events(mode),loss=lossSummary(list),lost=list.filter(e=>!e.detected);
    assert.equal(loss?.lost??0,lost.length,mode);
    for(const e of lost)assert.notEqual(lossReason(e),'Did not reach a detector',e.absorptionReason);
    if(loss){assert.ok(loss.reasons.length);assert.ok(!loss.reasons.join().match(/illustrative|mosaic|undefined|NaN/))}
  }
});
test('the advice for a too-short final wavelength is correct',()=>{
  const at=lambdaF=>{const geometry=structuredClone(g);geometry.analyser.finalWavelengthA=lambdaF;return events('bank',{lambdaF},geometry)};
  const short=lossSummary(at(3.35));assert.ok(short.all);assert.match(short.reasons[0],/3\.40 Å or more/);assert.equal(lossSummary(at(3.4)),null);
});
test('energy gain, loss and elastic keep the final wavelength and still reach the detectors',()=>{
  for(const lambdaF of [3.4,4.2,5.5]){
    const [loss,elastic,gain]=['loss','elastic','gain'].map(p=>incidentForProcess(p,lambdaF,g.source.bandA));
    assert.ok(loss<lambdaF&&elastic===lambdaF&&gain>lambdaF);
  }
  const lambdaI=incidentForProcess('gain',4.2,g.source.bandA);close(lambdaI,5.2);assert.equal(lossSummary(events('bank',{lambdaI})),null);
});
test('settings a neutron view ignores are reported, and only those',()=>{
  const at=(mode,change)=>JSON.stringify(events(mode,change).map(e=>[e.lambdaI,e.lambdaF,e.channel,e.tube]));
  for(const mode of Object.keys(modeInfo)){const off=overriddenSettings(mode);
    assert.equal(!!off.lambdaI,at(mode,{lambdaI:3.5})===at(mode),`${mode} λi`);
    assert.equal(!!off.lambdaF,at(mode,{lambdaF:4.6})===at(mode),`${mode} λf`)}
});
test('3D labels never overlap each other or the information boxes',()=>{
  const box={x:80,y:60,w:160,h:120},items=Array.from({length:11},(_,i)=>({x:150+i*6,y:100+i*4,w:150,h:16}));
  const placed=placeLabels(items,{width:900,height:480,obstacles:[box]});assert.ok(placed.every(Boolean));
  const all=[box,...placed];
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const a=all[i],b=all[j];assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2,`${i} overlaps ${j}`)}
  for(const p of placed)assert.ok(p.x-p.w/2>=0&&p.x+p.w/2<=900&&p.y-p.h/2>=0&&p.y+p.h/2<=480);
  assert.deepEqual(placeLabels([{x:50,y:50,w:90,h:90}],{width:100,height:100,obstacles:[{x:50,y:50,w:100,h:100}]}),[null]);
});
test('hiding a chopper or a tilting analyser removes it from the scene',()=>{
  const scene=Object.create(WebGLScene.prototype),list=events('analyser-scan'),draw=hidden=>scene.dynamic(list,list[0].emissionS,{choppers:true,analysers:true},15,g,'analyser-scan',false,null,null,true,new Set(hidden)).tri.length;
  assert.ok(draw(['PSC'])<draw([]));assert.ok(draw(['analyser-3'])<draw([]));
});
