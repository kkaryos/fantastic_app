import test from 'node:test';import assert from 'node:assert/strict';
import {profiles} from '../src/config/fantasticGeometry.js';
import {V,add,sub,scale,dot,norm,distance,degrees,unit,tangential,analyserPosition,detectorGeometry} from '../src/physics/geometry.js';
import {braggAngle,reflect,normalForPath,planeBraggAngle} from '../src/physics/bragg.js';
import {analyserPlate,analyserSegments,SEGMENT_GAP_FRACTION} from '../src/physics/analyserShape.js';
import {createModeEvents} from '../src/physics/eventEngine.js';
import {lossSummary} from '../src/ui/explain.js';
import {WebGLScene} from '../src/scene/webgl.js';
const g=profiles.research,theta=braggAngle(4.2,g.analyser.dSpacingA);
const close=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const at=(list,row,column)=>list.find(s=>s.row===row&&s.column===column);
const edge=(s,axis,side,length=s.half[axis])=>add(s.center,scale(s.axes[axis],side*length));
const hitAlong=(from,direction,to)=>add(from,scale(direction,dot(sub(to,from),direction)));

test('curved analyser: 3 × 7 segments, 70 mm along the curve, with neighbours meeting',()=>{
  for(const lambda of [3.4,4.2,5.5])for(const k of [0,15,29]){
    const list=analyserSegments(g,k,braggAngle(lambda,g.analyser.dSpacingA));assert.equal(list.length,21);
    const cellW=g.analyser.widthM/3,cellH=g.analyser.heightM/7;let length=0;
    for(const s of list){close(s.half[0]*2,cellW*(1-SEGMENT_GAP_FRACTION));close(s.half[1]*2,cellH*(1-SEGMENT_GAP_FRACTION))}
    for(let row=0;row<7;row++){length+=distance(edge(at(list,row,1),1,-1,cellH/2),edge(at(list,row,1),1,1,cellH/2));
      for(let column=0;column<3;column++){
        if(row<6){const a=at(list,row,column),b=at(list,row+1,column);assert.ok(distance(edge(a,1,1,cellH/2),edge(b,1,-1,cellH/2))<1e-6);assert.ok(distance(edge(a,1,1),edge(b,1,-1))<=cellH*SEGMENT_GAP_FRACTION+1e-6)}
        if(column<2)assert.ok(distance(edge(at(list,row,column),0,1),edge(at(list,row,column+1),0,-1))<=cellW*SEGMENT_GAP_FRACTION+1e-6);
      }}
    close(length,.07);
  }
});
test('curved analyser: the centre segment matches the flat plate and the curve is gentle',()=>{
  close(degrees(theta),38.75,.01);
  const plate=analyserPlate(g,15,theta),list=analyserSegments(g,15,theta),middle=at(list,3,1),[,,normal]=plate.axes;
  close(distance(middle.center,plate.center),0);middle.axes.forEach((axis,i)=>close(distance(axis,plate.axes[i]),0));
  for(const [row,side] of [[0,-1],[6,1]]){
    const s=at(list,row,1),end=edge(s,1,side,.005);
    close(Math.abs(dot(sub(end,plate.center),normal))*1000,.6,.03);        // mm off the flat plate
    const tilt=degrees(Math.acos(dot(s.axes[2],normal)));assert.ok(tilt>1.6&&tilt<2,`${tilt}`);
  }
});
test('curved analyser: every row reflects its central ray to the middle of the detector pair',()=>{
  for(const k of [0,15,29]){const target=detectorGeometry(g,k,theta).centralRayHit;
    for(let row=0;row<7;row++){const s=at(analyserSegments(g,k,theta),row,1),out=reflect(unit(s.center),s.axes[2]);assert.ok(distance(hitAlong(s.center,out,target),target)<1e-9)}
  }
});
test('curved analyser: the columns tilt sideways only when the preset focuses horizontally',()=>{
  const flat=analyserSegments(g,15,theta),t=tangential(g,15);
  for(const s of flat)close(dot(s.axes[2],t),0);
  const h=profiles.reference,list=analyserSegments(h,15,theta),target=detectorGeometry(h,15,theta).centralRayHit;
  assert.ok(Math.abs(dot(at(list,3,0).axes[2],t))>1e-3);
  for(const s of list)assert.ok(distance(hitAlong(s.center,reflect(unit(s.center),s.axes[2]),target),target)<1e-9);
  const c=profiles.current;assert.equal(analyserSegments(c,3,braggAngle(4,c.analyser.dSpacingA)).length,121);
  const even={...g,analyser:{...g.analyser,rows:6}},rows=analyserSegments(even,15,theta).filter(s=>s.column===1);
  assert.ok(distance(edge(rows[2],1,1,.07/12),edge(rows[3],1,-1,.07/12))<1e-6);
});
test('all 30 analysers share one shape, and selecting one never changes its geometry',()=>{
  const local=k=>{const p=analyserPlate(g,k,theta);return analyserSegments(g,k,theta).flatMap(s=>p.axes.map(axis=>dot(sub(s.center,p.center),axis)))};
  const first=local(0);for(let k=1;k<30;k++)local(k).forEach((x,i)=>close(x,first[i],1e-12));
  const toggles={analysers:true};
  const still=(selected,tube,view,curved)=>{const scene=Object.create(WebGLScene.prototype);scene.build(g,selected,toggles,view,new Set(),{},curved,tube,null,[],'single',true,null);const xyz=[];const v=scene.staticGeom.tri;for(let i=0;i<v.length;i+=7)xyz.push(v[i],v[i+1],v[i+2]);return xyz};
  for(const curved of [true,false]){const reference=still(15,1,'analyser',curved);
    for(const [selected,tube,view] of [[4,1,'analyser'],[15,2,'secondary'],[29,1,'full'],[15,1,'journey']])assert.deepEqual(still(selected,tube,view,curved),reference)}
});
const settings={lambdaI:3,channel:15,tube:1,A3Rad:0,phiRad:0,bankBatchSize:6,filterEnabled:true};
const run=(mode,lambdaF,focused)=>{const geometry=structuredClone(g);geometry.analyser.finalWavelengthA=lambdaF;return createModeEvents(geometry,mode,{...settings,lambdaF,focused})};
test('curved analyser: every ray hits the drawn surface',()=>{
  let offCentre=0;
  for(const mode of ['bank','pulse','analyser-scan','focus'])for(const lambdaF of [3.8,4.2,5])for(const e of run(mode,lambdaF,true)){
    const on=analyserSegments(g,e.channel,e.braggAngle).some(s=>{const d=sub(e.analyser,s.center);return Math.abs(dot(d,s.axes[2]))<1e-9&&Math.abs(dot(d,s.axes[0]))<=.005+1e-9&&Math.abs(dot(d,s.axes[1]))<=.005+1e-9});
    assert.ok(on,`${mode} ${lambdaF} channel ${e.channel}`);if(distance(e.analyser,analyserPosition(g,e.channel))>1e-6)offCentre++;
  }
  assert.ok(offCentre>100);
});
test('curved analyser focuses near 4.2 Å, while flat results stay as they were',()=>{
  const hits=(mode,lambdaF,focused)=>run(mode,lambdaF,focused).filter(e=>e.detected).length;
  assert.deepEqual([3.8,4.2,5].map(l=>hits('focus',l,true)),[3,3,2]);
  assert.deepEqual([3.8,4.2,5].map(l=>hits('focus',l,false)),[1,1,1]);
  for(let step=0;step<=30;step++)assert.equal(hits('focus',3.4+step*.05,true),3);
  assert.match(lossSummary(run('focus',5,true),{focused:true}).reasons.join(),/From 3\.40 to 4\.90 Å/);
  assert.equal(hits('pulse',4.2,true),34);assert.equal(hits('analyser-scan',4.2,true),60);
  const [e]=createModeEvents(g,'focus',{...settings,lambdaF:4.2,focused:false});close(e.analyser.y,-.0315);
});
