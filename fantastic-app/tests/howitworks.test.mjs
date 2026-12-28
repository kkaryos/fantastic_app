import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {profiles} from '../src/config/fantasticGeometry.js';
import {degrees} from '../src/physics/geometry.js';
import {reconstruct} from '../src/physics/tof.js';
import {makeEvent} from '../src/physics/eventEngine.js';
import {tofExample,energyRange,distanceAt,describe} from '../src/ui/howItWorks.js';
const g=profiles.research,close=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);

test('How it works: the fixed final values match λf = 4.2 Å and d = 3.355 Å',()=>{
  const e=tofExample(0);assert.equal(e.lambdaF,4.2);assert.equal(g.analyser.dSpacingA,3.355);
  close(e.Ef,4.64,.005);close(e.vf,942,.5);close(degrees(e.theta),38.75,.05);close(e.lambdaI,4.2);close(e.vi,e.vf);
});
test('How it works: energy transfer changes only the flight before the sample',()=>{
  const {min,max}=energyRange(),elastic=tofExample(0);assert.ok(min<0&&max>0);assert.ok(tofExample(min).lambdaI<=g.source.bandA[1]&&tofExample(max).lambdaI>=g.source.bandA[0]);
  let last=Infinity;
  for(let deltaE=min;deltaE<=max+1e-9;deltaE+=.1){
    const e=tofExample(deltaE);close(e.deltaE,e.Ei-e.Ef);close(e.deltaE,deltaE);assert.ok(e.arrivalS<last);last=e.arrivalS;
    close(e.vf,elastic.vf);close(e.afterS,elastic.afterS,1e-15);
    close(e.arrivalS,e.L1/e.vi+e.L2/e.vf);close(distanceAt(e,e.beforeS),e.L1);close(distanceAt(e,e.arrivalS),e.L1+e.L2);
    const back=reconstruct(e.arrivalS,0,e.L1,e.LA,e.L2-e.LA,e.lambdaF);close(back.deltaE,e.deltaE);close(back.energyI,e.Ei);
    close(e.q**2,e.ki**2+e.kf**2-2*e.ki*e.kf*Math.cos(e.gamma));
  }
  assert.match(describe(tofExample(4),elastic),/loss of 4\.0 meV.*higher.*earlier/);assert.match(describe(tofExample(-2),elastic),/gain of 2\.0 meV.*lower.*later/);assert.match(describe(elastic,elastic),/Elastic/);
});
test('How it works: agrees with the 3D view for the same neutron',()=>{
  const event=makeEvent(g,{lambdaI:3,lambdaF:4.2,channel:15,focused:false}),e=tofExample(event.deltaE);
  close(e.lambdaI,3);close(e.q,event.q.magnitude);close(e.arrivalS,event.finalTimeS-event.emissionS,1e-7);
});
/** Just enough of a page to press the tabs under Node. */
function fakePage(){
  const node=(dataset={})=>{const listeners={},children=new Map(),classes=new Set();return{dataset,listeners,children,attributes:{},hidden:true,value:'0',textContent:'',innerHTML:'',
    classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name),contains:name=>classes.has(name)},
    addEventListener:(name,run)=>{listeners[name]=run},setAttribute(name,value){this.attributes[name]=String(value)},focus(){page.focused=this},click(){return listeners.click()},
    querySelector(selector){if(!children.has(selector))children.set(selector,node());return children.get(selector)}}};
  const page={focused:null,ids:{workspaceOverlay:node(),workspaceContent:node()},tabs:['instrument','how','coverage','logo'].map(workspace=>node({workspace}))};
  page.tab=name=>page.tabs.find(tab=>tab.dataset.workspace===name);
  page.document={getElementById:id=>page.ids[id],querySelectorAll:()=>page.tabs,querySelector:selector=>page.tab(/"(\w+)"/.exec(selector)[1])};
  return page;
}
test('How it works: the tab opens, responds, stops its animation when left, and leads to the 3D view',async()=>{
  const page=fakePage(),frames=new Set(),opened=[];let id=0;
  const names=['document','requestAnimationFrame','cancelAnimationFrame','matchMedia'],before=names.map(name=>Object.getOwnPropertyDescriptor(globalThis,name));let reduced=false;
  Object.assign(globalThis,{document:page.document,requestAnimationFrame:()=>{frames.add(++id);return id},cancelAnimationFrame:x=>frames.delete(x),matchMedia:()=>({matches:reduced})});
  try{
    const {initVirtualLab}=await import('../src/data/virtualLab.js');await initVirtualLab({onWorkspace:name=>opened.push(name)});
    const overlay=page.ids.workspaceOverlay,content=page.ids.workspaceContent;
    await page.tab('how').click();assert.equal(overlay.hidden,false);assert.ok(page.tab('how').classList.contains('active'));assert.equal(frames.size,1);
    assert.equal(content.innerHTML.match(/<article class="howStep">/g).length,6);assert.equal(content.innerHTML.match(/Show equations/g).length,6);assert.equal(content.innerHTML.match(/type="range"/g).length,1);
    assert.match(content.innerHTML,/Illustration, not recorded data/);assert.ok(!/NaN|undefined/.test(content.innerHTML));
    const slider=content.querySelector('#howEnergy'),shown=name=>content.querySelector(`[data-out="${name}"]`).textContent;
    assert.equal(shown('Ef'),'4.64 meV');const elastic=shown('arrival');slider.value='4';slider.listeners.input();
    assert.equal(shown('Ei'),'8.64 meV');assert.equal(shown('Ef'),'4.64 meV');assert.equal(shown('deltaE'),'+4.0 meV');assert.notEqual(shown('arrival'),elastic);assert.match(slider.attributes['aria-valuetext'],/energy loss/);assert.equal(frames.size,1);
    reduced=true;slider.listeners.input();assert.equal(frames.size,0,'no animation with reduced motion');reduced=false;slider.listeners.input();assert.equal(frames.size,1);
    await page.tab('logo').click();assert.equal(frames.size,0,'animation stops when leaving');assert.ok(!page.tab('how').classList.contains('active'));
    await page.tab('how').click();content.querySelector('[data-open-instrument]').listeners.click();
    assert.equal(overlay.hidden,true);assert.equal(frames.size,0);assert.equal(page.focused,page.tab('instrument'));assert.deepEqual(opened,['how','logo','how','instrument']);
  }finally{names.forEach((name,i)=>before[i]?Object.defineProperty(globalThis,name,before[i]):delete globalThis[name])}
  assert.match(await readFile(new URL('../index.html',import.meta.url),'utf8'),/data-workspace="how">How it works</);
});
