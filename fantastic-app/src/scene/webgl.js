import {V,add,sub,scale,unit,cross,dot,distance,lerp,radial,tangential,channelAngle,analyserPosition,filterPosition,detectorGeometry,rotateY,ellipticGuideAperture} from '../physics/geometry.js';
import {sourcePosition,guideBounds,teachingChoppers} from '../config/fantasticGeometry.js';
import {braggAngle,normalForPath,reflect} from '../physics/bragg.js';
import {eventAt} from '../physics/eventEngine.js';
import {wavelengthColor,speed} from '../physics/neutron.js';
const shaderVertex=`#version 300 es
in vec3 aPos;in vec4 aColor;uniform mat4 uMatrix;uniform float uPointSize;out vec4 vColor;
void main(){gl_Position=uMatrix*vec4(aPos,1.0);gl_PointSize=uPointSize;vColor=aColor;}`;
const shaderFragment=`#version 300 es
precision mediump float;in vec4 vColor;uniform int uPointMode;out vec4 outColor;
void main(){
  if(uPointMode!=0){
    float r=length(gl_PointCoord-vec2(.5));
    if(r>.5)discard;
    float edge=1.0-smoothstep(.47,.5,r);
    vec2 xy=(gl_PointCoord-vec2(.5))*2.0;
    float z=sqrt(max(0.0,1.0-dot(xy,xy)));
    float light=clamp(.64-.31*xy.x+.28*xy.y+.30*z,.30,1.20);
    float glint=pow(max(0.0,1.0-length(xy-vec2(-.36,.38))),12.0);
    vec3 ball=min(vec3(1.0),vColor.rgb*light+vec3(.30*glint));
    vec3 ink=vec3(.035,.075,.12);
    vec3 color=mix(ball,ink,smoothstep(.38,.44,r));
    if(uPointMode==3)color=mix(color,vec3(1.0),smoothstep(.33,.37,r)*(1.0-smoothstep(.39,.43,r)));
    outColor=vec4(color,vColor.a*edge);
  }else outColor=vColor;
}`;
function shader(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
function program(gl){const p=gl.createProgram();gl.attachShader(p,shader(gl,gl.VERTEX_SHADER,shaderVertex));gl.attachShader(p,shader(gl,gl.FRAGMENT_SHADER,shaderFragment));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
class Geometry{
  constructor(){this.tri=[];this.lines=[];this.motionLines=[];this.points=[];this.trails=[];this.selectedPoints=[];this.impacts=[]}
  vertex(store,p,c){store.push(p.x,p.y,p.z,...c)}
  triangle(a,b,c,col){this.vertex(this.tri,a,col);this.vertex(this.tri,b,col);this.vertex(this.tri,c,col)}
  quad(a,b,c,d,col){this.triangle(a,b,c,col);this.triangle(a,c,d,col)}
  line(a,b,col){this.vertex(this.lines,a,col);this.vertex(this.lines,b,col)}
  motionLine(a,b,col){this.vertex(this.motionLines,a,col);this.vertex(this.motionLines,b,col)}
  point(p,col,kind='main'){this.vertex(kind==='trail'?this.trails:kind==='selected'?this.selectedPoints:kind==='impact'?this.impacts:this.points,p,col)}
  box(c,axes,half,col){const [u,v,w]=axes,[hu,hv,hw]=half;const at=(a,b,d)=>add(c,add(scale(u,a*hu),add(scale(v,b*hv),scale(w,d*hw))));const f=[.66,.92,.76,1.06,.84,.72];const faces=[[-1,-1,-1,-1,1,-1,1,1,-1,1,-1,-1],[-1,-1,1,1,-1,1,1,1,1,-1,1,1],[-1,-1,-1,1,-1,-1,1,-1,1,-1,-1,1],[-1,1,-1,-1,1,1,1,1,1,1,1,-1],[-1,-1,-1,-1,-1,1,-1,1,1,-1,1,-1],[1,-1,-1,1,1,-1,1,1,1,1,-1,1]];for(let i=0;i<6;i++){const a=faces[i],pts=[0,3,6,9].map(j=>at(a[j],a[j+1],a[j+2]));this.quad(...pts,[col[0]*f[i],col[1]*f[i],col[2]*f[i],col[3]])}}
  cylinder(a,b,r,col,n=8){const axis=unit(sub(b,a)),ref=Math.abs(axis.y)<.9?V(0,1,0):V(1,0,0),u=unit(cross(axis,ref)),v=unit(cross(axis,u));for(let j=0;j<n;j++){const t=j*2*Math.PI/n,s=(j+1)*2*Math.PI/n,r0=add(a,add(scale(u,r*Math.cos(t)),scale(v,r*Math.sin(t)))),r1=add(a,add(scale(u,r*Math.cos(s)),scale(v,r*Math.sin(s)))),r2=add(b,add(scale(u,r*Math.cos(s)),scale(v,r*Math.sin(s)))),r3=add(b,add(scale(u,r*Math.cos(t)),scale(v,r*Math.sin(t))));const f=.75+.22*(j/n);this.quad(r0,r1,r2,r3,[col[0]*f,col[1]*f,col[2]*f,col[3]]);this.triangle(a,r1,r0,col);this.triangle(b,r3,r2,col)}}
  circle(center,r,normal,col,n=24){const u=unit(cross(normal,Math.abs(normal.y)<.9?V(0,1,0):V(1,0,0))),v=unit(cross(normal,u));for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;this.triangle(center,add(center,add(scale(u,r*Math.cos(a)),scale(v,r*Math.sin(a)))),add(center,add(scale(u,r*Math.cos(b)),scale(v,r*Math.sin(b)))),col)}}
  sphere(c,r,col,lat=8,lon=16){for(let j=0;j<lat;j++){const a=-Math.PI/2+j*Math.PI/lat,b=-Math.PI/2+(j+1)*Math.PI/lat;for(let i=0;i<lon;i++){const t=i*2*Math.PI/lon,s=(i+1)*2*Math.PI/lon,p=(h,k)=>add(c,V(r*Math.cos(h)*Math.cos(k),r*Math.sin(h),r*Math.cos(h)*Math.sin(k))),p0=p(a,t),p1=p(a,s),p2=p(b,s),p3=p(b,t);this.quad(p0,p1,p2,p3,[col[0]*(.7+.25*j/lat),col[1]*(.7+.25*j/lat),col[2]*(.7+.25*j/lat),col[3]])}}}
  arc(center,r,u,v,a0,a1,col,n=24){for(let i=0;i<n;i++){const f=i/n,h=(i+1)/n;this.line(add(center,add(scale(u,r*Math.cos(a0+(a1-a0)*f)),scale(v,r*Math.sin(a0+(a1-a0)*f)))),add(center,add(scale(u,r*Math.cos(a0+(a1-a0)*h)),scale(v,r*Math.sin(a0+(a1-a0)*h)))),col)}}
}
const rgba=(r,g,b,a=1)=>[r,g,b,a];const steel=rgba(.30,.45,.58,1),dark=rgba(.12,.22,.30,1),cyan=rgba(.30,.88,.87,1),gold=rgba(.96,.72,.37,1),pink=rgba(.95,.41,.64,1),dim=rgba(.25,.36,.47,1);
export class WebGLScene{
  constructor(canvas){this.canvas=canvas;this.gl=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true});if(!this.gl)throw Error('WebGL2 is required');const gl=this.gl;this.program=program(gl);this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);const pos=gl.getAttribLocation(this.program,'aPos'),color=gl.getAttribLocation(this.program,'aColor');this.positionAttribute=pos;this.colorAttribute=color;gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(color);gl.vertexAttribPointer(color,4,gl.FLOAT,false,28,12);this.uniform=gl.getUniformLocation(this.program,'uMatrix');this.pointUniform=gl.getUniformLocation(this.program,'uPointSize');this.modeUniform=gl.getUniformLocation(this.program,'uPointMode');gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);this.dirty=true;this.staticGeom=null;this.staticBuffers=null;this.staticBufferGeometry=null;this.pickables=[];this.bankTarget=null;this.bankVisualLambda=null;this.bankTransition=null;this.cssWidth=Math.max(1,canvas.clientWidth);this.cssHeight=Math.max(1,canvas.clientHeight);this.sizeObserver=new ResizeObserver(entries=>{const rect=entries[0].contentRect;this.cssWidth=Math.max(1,rect.width);this.cssHeight=Math.max(1,rect.height)});this.sizeObserver.observe(canvas)}
  resize(){const ratio=Math.min(devicePixelRatio||1,1.5),w=Math.floor(this.cssWidth*ratio),h=Math.floor(this.cssHeight*ratio);if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}}
  invalidate(){this.dirty=true}
  build(g,selected,toggles,focus,hiddenIds=new Set(),opacities={},focused=true,selectedTube=1,detectorIntensities=null,channelWavelengths=[],animationMode='single',light=true,activeChannels=null){detectorIntensities=detectorIntensities??this.detectorIntensities;const G=new Geometry(),src=sourcePosition(g),bounds=guideBounds(g),analyserScan=animationMode==='analyser-scan';this.pickables=[];
    const pick=(id,name,p,kind,status)=>this.pickables.push({id,name,p,kind,status});
    const show=id=>!hiddenIds.has(id),opacity=id=>(opacities[id]??1)*(focus==='journey'&&/^(filter|analyser|tube|slit)-/.test(id)&&Number(id.split('-')[1])!==selected ? .18 : focus==='bank'&&activeChannels&&/^(filter|analyser|tube|slit)-/.test(id)&&!activeChannels.has(Number(id.split('-')[1])) ? .3 : 1);
    const floor=light?rgba(.25,.38,.45,.32):rgba(.15,.22,.28,.45),graphite=light?rgba(.17,.24,.29,.92):rgba(.49,.55,.59,.75),tubeIdle=light?rgba(.22,.48,.78,.98):rgba(.16,.38,.68,.96);
    for(let x=-2;x<=2;x+=.5){G.line(V(x,g.visualization.backgroundFloorY,-38),V(x,g.visualization.backgroundFloorY,1.9),floor);G.line(V(-2,g.visualization.backgroundFloorY,x),V(2,g.visualization.backgroundFloorY,x),floor)}
    if(show('source')){G.box(src,[V(1,0,0),V(0,1,0),V(0,0,1)],[g.source.widthM/2,g.source.heightM/2,g.visualization.sourceDepthM/2],[...cyan.slice(0,3),opacity('source')]);pick('source','Moderated pulsed source',src,'source',g.source.status||g.status)}
    if(show('guide')){const segments=56,alpha=opacity('guide');for(let i=0;i<segments;i++){const z0=g.guide.lengthM*i/segments,z1=g.guide.lengthM*(i+1)/segments,a0=ellipticGuideAperture(g,z0),a1=ellipticGuideAperture(g,z1),w0=a0.widthM/2,h0=a0.heightM/2,w1=a1.widthM/2,h1=a1.heightM/2,Z0=bounds.entranceZ+z0,Z1=bounds.entranceZ+z1,c=rgba(.26,.62,.73,.16*alpha);G.quad(V(w0,-h0,Z0),V(w0,h0,Z0),V(w1,h1,Z1),V(w1,-h1,Z1),c);G.quad(V(-w0,h0,Z0),V(-w0,-h0,Z0),V(-w1,-h1,Z1),V(-w1,h1,Z1),c);G.quad(V(-w0,h0,Z0),V(w0,h0,Z0),V(w1,h1,Z1),V(-w1,h1,Z1),c);G.quad(V(w0,-h0,Z0),V(-w0,-h0,Z0),V(-w1,-h1,Z1),V(w1,-h1,Z1),c)}
    const sections=g.guide.sections||14;for(let i=0;i<=sections;i++){const z=g.guide.lengthM*i/sections,a=ellipticGuideAperture(g,z),w=a.widthM/2,h=a.heightM/2,Z=bounds.entranceZ+z,p=[V(-w,-h,Z),V(w,-h,Z),V(w,h,Z),V(-w,h,Z)];for(let j=0;j<4;j++)G.line(p[j],p[(j+1)%4],rgba(.31,.78,.84,((i===0||i===sections)?0.85:0.28)*alpha))}
    pick('guide','Elliptic gravity guide',V(0,0,(bounds.entranceZ+bounds.exitZ)/2),'guide',g.guide.status||g.status)}
    if(show('sample')){const sampleColor=[...gold.slice(0,3),opacity('sample')];if(g.sample.shape==='sphere')G.sphere(V(),g.sample.radiusM,sampleColor);
    else if(g.sample.shape==='cuboid'||g.sample.shape==='crystal')G.box(V(),[rotateY(V(1,0,0),g.sample.rotationYRad),V(0,1,0),rotateY(V(0,0,1),g.sample.rotationYRad)],[g.sample.radiusM,g.sample.heightM/2,g.sample.radiusM],sampleColor);
    else G.cylinder(V(0,-g.sample.heightM/2,0),V(0,g.sample.heightM/2,0),g.sample.radiusM,sampleColor,16);
    G.circle(V(0,0,0),g.visualization.sampleHaloRadiusM,V(0,1,0),rgba(.96,.70,.36,.22*opacity('sample')),24);pick('sample','Sample',V(),'sample',g.sample.status||g.status)}
    if(toggles.supports&&g.sampleEnvironment&&g.sampleEnvironment.selected!=='none'&&show('sample-environment')){
      const env=g.sampleEnvironment,alpha=.28*opacity('sample-environment');
      // Conceptual cutaway geometry: exact engineering CAD and field maps are unavailable.
      if(env.selected==='magnet')for(const y of [-.105,.105])for(let i=0;i<14;i++){const a=i*2*Math.PI/14,r=.064,p=V(r*Math.cos(a),y,r*Math.sin(a)),rad=V(Math.cos(a),0,Math.sin(a)),tan=V(-Math.sin(a),0,Math.cos(a));G.box(p,[tan,V(0,1,0),rad],[.014,.018,.012],rgba(.31,.47,.74,alpha+.18))}
      if(env.selected==='cryostat')G.cylinder(V(0,-.20,0),V(0,.20,0),.057,rgba(.55,.72,.80,alpha),18);
      if(env.selected==='furnace')G.cylinder(V(0,-.13,0),V(0,.13,0),.068,rgba(.73,.43,.25,alpha),18);
      for(let i=0;i<3;i++)G.box(V(0,-.045-i*.018,0),[V(1,0,0),V(0,1,0),V(0,0,1)],[.072-i*.008,.007,.052-i*.006],rgba(.31,.37,.43,.55));
      pick('sample-environment',`${env.selected[0].toUpperCase()+env.selected.slice(1)} sample environment`,V(0,.105,0),'sampleEnvironment',env.status)
    }
    if(toggles.crystalAxes){for(const [v,c] of [[V(1,0,0),rgba(1,.60,.40,1)],[V(0,1,0),rgba(.57,1,.56,1)],[V(0,0,1),rgba(.67,.65,1,1)]])G.line(V(),scale(rotateY(v,g.sample.rotationYRad),.11),c)}
    if(toggles.axes){const len=focus==='full'?1.5:.4;for(const [v,c] of [[V(1,0,0),rgba(1,.26,.33,1)],[V(0,1,0),rgba(.25,1,.47,1)],[V(0,0,1),rgba(.28,.51,1,1)]]){G.line(V(),scale(v,len),c);G.line(V(),scale(v,-len*.55),[...c.slice(0,3),.55]);G.cylinder(scale(v,len*.89),scale(v,len),len*.028,c,5);G.cylinder(scale(v,-len*.44),scale(v,-len*.55),len*.02,[...c.slice(0,3),.65],5)}}
    if(toggles.choppers){for(const ch of (g.choppers?.length?g.choppers:teachingChoppers)){const z=src.z+ch.sourceDistanceM;pick(ch.id,`${ch.id} ${ch.role||'teaching chopper'}`,V(0,0,z),'chopper',ch.status||g.status)}}
    for(let k=0;k<g.analyser.count;k++){
      const lambdaSelected=channelWavelengths[k]??g.analyser.finalWavelengthA,bragg=braggAngle(lambdaSelected,g.analyser.dSpacingA),a=analyserPosition(g,k),r=radial(g,k),t=tangential(g,k),det=detectorGeometry(g,k,bragg),highlight=k===selected;
      if(g.filters&&toggles.filters&&show(`filter-${k}`)){const f=filterPosition(g,k);G.box(f,[t,V(0,1,0),r],[g.filters.widthM/2,g.filters.heightM/2,.002],highlight?rgba(.18,.88,.32,.96*opacity(`filter-${k}`)):rgba(.10,.62,.22,.82*opacity(`filter-${k}`)));pick(`filter-${k}`,`Filter ${k+1}`,f,'filter',g.filters.status)}
      if(toggles.analysers&&show(`analyser-${k}`)){
        if(!analyserScan){
          const target=highlight?add(det.centralRayHit,scale(t,(selectedTube===1?1:-1)*(g.detector.pairGapM/2+g.detector.illustrativeTargetInsetM))):det.centralRayHit,normal=normalForPath(V(),a,target),ncol=g.analyser.columns,nrow=g.analyser.rows,cellW=g.analyser.widthM/ncol,cellH=g.analyser.heightM/nrow,segmentsVisible=highlight||(focus!=='full'&&ncol*nrow<=36),analyserRed=rgba(.9,.08,.1,1);
          if(!focused){const vertical=unit(cross(normal,t));G.box(a,[t,vertical,normal],[g.analyser.widthM/2,g.analyser.heightM/2,g.visualization.analyserPlateThicknessM],[...analyserRed.slice(0,3),opacity(`analyser-${k}`)])}
          else if(segmentsVisible)for(let i=0;i<ncol;i++)for(let j=0;j<nrow;j++){const center=add(a,add(scale(t,(i-(ncol-1)/2)*cellW),V(0,(j-(nrow-1)/2)*cellH,0))),segmentNormal=normalForPath(V(),center,target),segmentV=unit(cross(segmentNormal,t));G.box(center,[t,segmentV,segmentNormal],[cellW*.45,cellH*.45,g.visualization.segmentThicknessM],[...analyserRed.slice(0,3),opacity(`analyser-${k}`)])}
          else{const vertical=unit(cross(normal,t));G.box(a,[t,vertical,normal],[g.analyser.widthM/2,g.analyser.heightM/2,g.visualization.analyserPlateThicknessM],[...analyserRed.slice(0,3),opacity(`analyser-${k}`)])}
        }
        pick(`analyser-${k}`,`HOPG analyser ${k+1} · λf ${lambdaSelected.toFixed(1)} Å`,a,'analyser',g.status)
      }
      if(toggles.detectors){for(let tube=0;tube<2;tube++){const id=`tube-${k}-${tube+1}`;if(!show(id))continue;const level=detectorIntensities?.get(id)??0,c=level>0?rgba(.16+.27*level,.40+.38*level,.72+.24*level,.98*opacity(id)):highlight?rgba(.34,.62,.90,opacity(id)):[...tubeIdle.slice(0,3),opacity(id)],p=det.tubeCenters[tube],axis=det.axis,L=g.detector.activeLengthM/2;G.cylinder(add(p,scale(axis,-L)),add(p,scale(axis,L)),g.detector.pairCombinedWidthM/4,c,10);pick(id,`Detector tube ${tube+1}, channel ${k+1}`,p,'detector',g.status)}}
      if(g.collimation&&toggles.collimators&&show(`slit-${k}`)){const inner=g.collimation.innerRadiusM??g.analyser.radiusM*.65,p=scale(unit(a),inner),w=g.collimation.innerOpeningM??g.collimation.widthM??.025,h=g.collimation.heightM??.07;G.box(p,[t,r,V(0,1,0)],[w/2,h/2,g.visualization.collimatorThicknessM],rgba(.67,.72,.78,.32*opacity(`slit-${k}`)));pick(`slit-${k}`,`Radial collimator channel ${k+1}`,p,'collimator',g.collimation.status)}
    }
    if(toggles.supports){
      G.cylinder(V(0,-g.visualization.supportHeightM,0),V(0,-g.sample.heightM/2,0),g.visualization.supportRadiusM,rgba(.24,.32,.37,.84),12);
      // Schematic rail and mounting frames use the exact configured channel arc
      // and detector active span; detailed engineering CAD was not supplied.
      const a0=channelAngle(g,0),a1=channelAngle(g,g.analyser.count-1),railColor=light?rgba(.22,.30,.34,.68):rgba(.36,.46,.54,.68),u=V(0,0,1),v=V(1,0,0);
      for(const radius of [g.analyser.radiusM-.055,g.analyser.radiusM+.055])G.arc(V(0,-.065,0),radius,u,v,a0,a1,railColor,Math.max(72,g.analyser.count*4));
      for(const radius of [g.analyser.radiusM-g.detector.activeLengthM/2,g.analyser.radiusM+g.detector.activeLengthM/2])G.arc(V(0,-g.detector.armVerticalSeparationM-.028,0),radius,u,v,a0,a1,railColor,Math.max(72,g.analyser.count*4));
      for(let k=0;k<g.analyser.count;k+=5){const r=radial(g,k),bottom=add(scale(r,g.analyser.radiusM+.055),V(0,g.visualization.backgroundFloorY,0)),top=add(scale(r,g.analyser.radiusM+.055),V(0,-.065,0));G.cylinder(bottom,top,.006,railColor,7)}
    }
    this.staticGeom=G;this.dirty=false
  }
  dynamic(events,timeS,toggles,selected,g,animationMode='single',focused=true,selectedEventId=null,activeEventIds=null,externalParticles=false,hiddenIds=new Set(),opacities={}){const visibleEvents=activeEventIds?events.filter(e=>activeEventIds.includes(e.id)):events;const G=new Geometry(),allWavelengths=events.flatMap(e=>[e.lambdaI,e.lambdaF]).filter(Number.isFinite),colorBand=[Math.min(g.source.bandA[0],...allWavelengths),Math.max(g.source.bandA[1],...allWavelengths)];if(toggles.choppers){const src=sourcePosition(g);for(const ch of (g.choppers?.length?g.choppers:teachingChoppers)){const z=src.z+ch.sourceDistanceM,phase=2*Math.PI*ch.frequencyHz*timeS+ch.phaseDeg*Math.PI/180,opening=ch.openingDeg*Math.PI/180,n=36;for(let j=0;j<n;j++){const a=phase+opening/2+(2*Math.PI-opening)*j/n,b=phase+opening/2+(2*Math.PI-opening)*(j+1)/n;G.quad(V(.06*Math.cos(a),.06*Math.sin(a),z),V(ch.radiusM*Math.cos(a),ch.radiusM*Math.sin(a),z),V(ch.radiusM*Math.cos(b),ch.radiusM*Math.sin(b),z),V(.06*Math.cos(b),.06*Math.sin(b),z),rgba(.30,.43,.54,.82))}}}
    if(animationMode==='analyser-scan'&&toggles.analysers){
      const representative=new Map();for(const e of events)if(e.channel>=0&&!representative.has(e.channel))representative.set(e.channel,e);
      const first=events[0],sampleTime=first?.history?.find(h=>h.state==='SAMPLE')?.timeS??timeS,progress=Math.max(0,Math.min(1,(timeS-(sampleTime-.00028))/.00024)),ease=progress*progress*(3-2*progress);
      for(let k=0;k<g.analyser.count;k++){const e=representative.get(k),targetLambda=e?.lambdaF??g.analyser.finalWavelengthA,lambda=g.analyser.finalWavelengthA+(targetLambda-g.analyser.finalWavelengthA)*ease,bragg=braggAngle(lambda,g.analyser.dSpacingA),a=analyserPosition(g,k),t=tangential(g,k),det=detectorGeometry(g,k,bragg),target=det.centralRayHit,normal=normalForPath(V(),a,target),ncol=g.analyser.columns,nrow=g.analyser.rows,cellW=g.analyser.widthM/ncol,cellH=g.analyser.heightM/nrow,col=rgba(.9,.08,.1,1);if(!focused){const vertical=unit(cross(normal,t));G.box(a,[t,vertical,normal],[g.analyser.widthM/2,g.analyser.heightM/2,g.visualization.analyserPlateThicknessM],[col[0],col[1],col[2],k===selected?1:.86])}else for(let i=0;i<ncol;i++)for(let j=0;j<nrow;j++){const center=add(a,add(scale(t,(i-(ncol-1)/2)*cellW),V(0,(j-(nrow-1)/2)*cellH,0))),segmentNormal=normalForPath(V(),center,target),vertical=unit(cross(segmentNormal,t));G.box(center,[t,vertical,segmentNormal],[cellW*.45,cellH*.45,g.visualization.segmentThicknessM],[col[0],col[1],col[2],k===selected?1:.86])}}
    }
    if(toggles.paths){for(const e of visibleEvents){const alpha=e.channel===selected?1:.70;for(const s of e.segments){if(animationMode==='bank'&&['SOURCE','GUIDE','INCIDENT'].includes(s.state))continue;const col=wavelengthColor(s.lambdaA,colorBand);G.line(s.start,s.end,[col[0],col[1],col[2],alpha])}}}
    const e0=events.find(x=>x.channel===selected)||events[0];
    if(e0?.scatteredDirection&&toggles.scatteringVectors){G.line(V(),V(0,0,.24),rgba(.44,.67,1,1));G.line(V(),scale(e0.scatteredDirection,.24),rgba(.98,.75,.41,1))}
    if(e0?.scatteredDirection&&toggles.horizontalAngles){const dir=e0.scatteredDirection,alpha=Math.atan2(dir.x,dir.z);G.arc(V(),.20,V(0,0,1),V(1,0,0),0,alpha,rgba(.96,.71,.36,.86),22);if(g.analyser.count>1){const adjacent=selected<g.analyser.count-1?selected+1:selected-1,a0=channelAngle(g,selected),a1=channelAngle(g,adjacent);G.arc(V(),.31,V(0,0,1),V(1,0,0),a0,a1,rgba(.54,.79,.90,.84),8)}}
    if(e0?.scatteredDirection&&toggles.verticalAngles){const dir=e0.scatteredDirection,phi=Math.asin(dir.y),horizontal=V(dir.x,0,dir.z);if(Math.abs(phi)>1e-5&&distance(horizontal,V())>1e-7)G.arc(V(),.15,unit(horizontal),V(0,1,0),0,phi,rgba(.55,.9,.72,.9),14)}
    const highlightedChannels=new Set();
    for(const e of visibleEvents){
      if(timeS<e.emissionS||timeS>e.finalTimeS+.0012)continue;
      if(!externalParticles){
      const state=eventAt(e,timeS),sampleTime=e.history?.find(h=>h.state==='SAMPLE')?.timeS;
      // At the scattering boundary, use one consistent outgoing color for all
      // members of the wave. The ball stays fully opaque throughout its flight.
      const wavelength=Number.isFinite(sampleTime)&&timeS>=sampleTime?e.lambdaF:state.lambdaA??e.lambdaI;
      const col=wavelengthColor(wavelength,colorBand);
      G.point(state.position,[...col.slice(0,3),1],e.id===selectedEventId?'selected':'main');
      if(toggles.trails&&timeS<=e.finalTimeS&&(visibleEvents.length<=30||e.id===selectedEventId)){
        // A quiet continuous tail avoids overlapping dots and sudden changes
        // in trail length as the ball crosses a segment boundary.
        const trailStart=Math.max(e.emissionS,timeS-Math.min(.0012,.12/speed(wavelength)));
        for(const segment of e.segments){
          const from=Math.max(segment.startS,trailStart),to=Math.min(segment.endS,timeS);
          if(to<=from)continue;
          const color=wavelengthColor(segment.lambdaA,colorBand);
          G.motionLine(eventAt(e,from).position,eventAt(e,to).position,[...color.slice(0,3),.28]);
        }
      }
      }
      // Mark the impact position with a short steady band on both tubes.
      if(e.detected&&toggles.detectors&&e.channel>=0&&e.detector&&timeS>=e.finalTimeS&&!highlightedChannels.has(e.channel)){
        highlightedChannels.add(e.channel);
        const detector=detectorGeometry(g,e.channel,braggAngle(e.lambdaF,g.analyser.dSpacingA));
        const radius=g.detector.pairCombinedWidthM/4,axial=dot(sub(e.detector,detector.center),detector.axis);
        for(const [tube,center] of detector.tubeCenters.entries()){
          const id=`tube-${e.channel}-${tube+1}`;
          if(hiddenIds.has(id))continue;
          const impact=add(center,scale(detector.axis,axial));
          G.cylinder(add(impact,scale(detector.axis,-.028)),add(impact,scale(detector.axis,.028)),radius*1.18,rgba(1,.85,.08,opacities[id]??1),12);
        }
      }
    }
    if(toggles.bragg){
      const e=events.find(x=>x.channel===selected)||events[0];
      if(e?.analyser&&e.normal&&e.scatteredDirection){
        const a=e.analyser,inside=unit(e.scatteredDirection),n=unit(e.normal);
        const planePart=sub(inside,scale(n,dot(inside,n))),outside=reflect(inside,n);
        G.line(a,add(a,scale(n,.08)),rgba(1,.9,.30,1));
        if(distance(planePart,V())>1e-6){
          const plane=unit(planePart),angleB=Math.acos(Math.max(-1,Math.min(1,dot(inside,plane))));
          const angleD=Math.acos(Math.max(-1,Math.min(1,dot(inside,outside))));
          if(angleB>1e-6)G.arc(a,.043,inside,unit(sub(plane,scale(inside,dot(inside,plane)))),0,angleB,rgba(.31,.88,.90,1),12);
          if(angleD>1e-6)G.arc(a,.075,inside,unit(sub(outside,scale(inside,dot(inside,outside)))),0,angleD,rgba(1,.83,.31,1),20);
        }
      }
    }
    return G}
  uploadAndDraw(array,mode,count,matrix,pointSize,pointMode=1){if(!count)return;const gl=this.gl;gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(array),gl.DYNAMIC_DRAW);gl.uniformMatrix4fv(this.uniform,false,matrix);gl.uniform1f(this.pointUniform,pointSize);gl.uniform1i(this.modeUniform,mode===gl.POINTS?pointMode:0);gl.drawArrays(mode,0,count)}
  drawStatic(matrix){
    const gl=this.gl;
    if(this.staticBufferGeometry!==this.staticGeom){
      if(!this.staticBuffers)this.staticBuffers=[gl.createBuffer(),gl.createBuffer()];
      for(const [i,key] of ['tri','lines'].entries()){
        gl.bindBuffer(gl.ARRAY_BUFFER,this.staticBuffers[i]);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.staticGeom[key]),gl.STATIC_DRAW);
      }
      this.staticBufferGeometry=this.staticGeom;
    }
    const position=this.positionAttribute,color=this.colorAttribute;
    const bind=buffer=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.vertexAttribPointer(position,3,gl.FLOAT,false,28,0);
      gl.vertexAttribPointer(color,4,gl.FLOAT,false,28,12);
    };
    gl.uniformMatrix4fv(this.uniform,false,matrix);gl.uniform1i(this.modeUniform,0);
    for(const [i,key] of ['tri','lines'].entries()){
      bind(this.staticBuffers[i]);gl.drawArrays(i===0?gl.TRIANGLES:gl.LINES,0,this.staticGeom[key].length/7);
    }
    bind(this.buffer);
  }
  render({g,camera,selected,toggles,events,timeS,focus,hiddenIds,opacities,focused,selectedTube,selectedEventId,detectorIntensities,animationMode='single',light=true,ballSize=25,activeEventIds=null,externalParticles=false}){
    this.resize();
    const gl=this.gl,selectedEvent=events.find(e=>e.channel===selected&&Number.isFinite(e.lambdaF)),targetLambda=selectedEvent?.lambdaF??g.analyser.finalWavelengthA,keepRecordedPerChannel=animationMode==='analyser-scan'||events.some(e=>e.provenance?.startsWith('imported'));
    let bankLambda=targetLambda;
    if(!keepRecordedPerChannel){const now=performance.now();if(this.bankTarget===null){this.bankTarget=targetLambda;this.bankVisualLambda=targetLambda}else if(Math.abs(targetLambda-this.bankTarget)>1e-8){const t=this.bankTransition?Math.min(1,(now-this.bankTransition.start)/this.bankTransition.duration):1,eased=t*t*(3-2*t),current=this.bankTransition?this.bankTransition.from+(this.bankTransition.to-this.bankTransition.from)*eased:this.bankVisualLambda;this.bankTransition={from:current,to:targetLambda,start:now,duration:450};this.bankTarget=targetLambda}if(this.bankTransition){const t=Math.min(1,(now-this.bankTransition.start)/this.bankTransition.duration),eased=t*t*(3-2*t);bankLambda=this.bankTransition.from+(this.bankTransition.to-this.bankTransition.from)*eased;this.bankVisualLambda=bankLambda;if(t>=1)this.bankTransition=null;else this.dirty=true}else this.bankVisualLambda=targetLambda}
    const channelWavelengths=Array(g.analyser.count).fill(bankLambda);
    if(keepRecordedPerChannel)for(const e of events)if(e.channel>=0&&Number.isFinite(e.lambdaF))channelWavelengths[e.channel]=e.lambdaF;
    const m=camera.matrix(this.cssWidth/this.cssHeight);
    const source=sourcePosition(g),choppersVisible=toggles.choppers&&(g.choppers?.length?g.choppers:teachingChoppers).some(ch=>{
      const center=V(0,0,source.z+ch.sourceDistanceM),p=camera.project(center,this.cssWidth,this.cssHeight);
      if(!p)return false;
      const edge=camera.project(add(center,V(ch.radiusM,ch.radiusM,0)),this.cssWidth,this.cssHeight);
      const radius=edge?Math.hypot(edge.x-p.x,edge.y-p.y):0;
      return p.x+radius>=0&&p.y+radius>=0&&p.x-radius<=this.cssWidth&&p.y-radius<=this.cssHeight;
    });
    const movingHardware=animationMode==='analyser-scan'||choppersVisible;
    const hits=events.filter(e=>e.detected&&e.finalTimeS<=timeS&&timeS<=e.finalTimeS+.0012&&(!activeEventIds||activeEventIds.includes(e.id))).map(e=>e.id).join(',');
    const stamp=[this.canvas.width,this.canvas.height,light,focus,selected,selectedTube,selectedEventId,animationMode,activeEventIds?.join(','),hits,externalParticles,choppersVisible,ballSize,externalParticles?(movingHardware?timeS:0):timeS].join('|');
    // Keep the completed instrument frame on screen while compositor sprites
    // move above it. Repaint geometry only when something in that frame changes.
    if(!this.dirty&&!this.bankTransition&&this.lastCameraMatrix===m&&this.lastEvents===events&&this.lastFrameStamp===stamp)return false;
    this.lastCameraMatrix=m;this.lastEvents=events;this.lastFrameStamp=stamp;
    if(this.dirty)this.build(g,selected,toggles,focus,hiddenIds,opacities,focused,selectedTube,detectorIntensities,channelWavelengths,animationMode,light,activeEventIds?new Set(events.filter(e=>activeEventIds.includes(e.id)).map(e=>e.channel)):null);
    gl.viewport(0,0,this.canvas.width,this.canvas.height);if(light)gl.clearColor(.79,.86,.89,1);else gl.clearColor(.035,.057,.087,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    const dyn=this.dynamic(events,timeS,choppersVisible?toggles:{...toggles,choppers:false},selected,g,animationMode,focused,selectedEventId,activeEventIds,externalParticles,hiddenIds,opacities),ratio=Math.min(devicePixelRatio||1,2);
    this.drawStatic(m);this.uploadAndDraw(dyn.tri,gl.TRIANGLES,dyn.tri.length/7,m,5);this.uploadAndDraw(dyn.lines,gl.LINES,dyn.lines.length/7,m,5);
    // Moving markers stay legible through the translucent guide and crowded bank.
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    this.uploadAndDraw(dyn.motionLines,gl.LINES,dyn.motionLines.length/7,m,5);
    this.uploadAndDraw(dyn.points,gl.POINTS,dyn.points.length/7,m,ballSize*ratio,2);
    this.uploadAndDraw(dyn.selectedPoints,gl.POINTS,dyn.selectedPoints.length/7,m,ballSize*ratio,3);
    gl.depthMask(true);gl.enable(gl.DEPTH_TEST);return true
  }
  pick(x,y,camera){let best=null,dist=24;for(const item of this.pickables){const p=camera.project(item.p,this.canvas.clientWidth,this.canvas.clientHeight);if(!p)continue;const d=Math.hypot(p.x-x,p.y-y);if(d<dist){dist=d;best=item}}return best}
}
