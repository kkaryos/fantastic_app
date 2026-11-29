import {V,add,sub,scale,unit,cross,dot,lerp,clamp,channelAngle} from '../physics/geometry.js';
import {sourcePosition} from '../config/fantasticGeometry.js';
const PI=Math.PI;
function multiply(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o}
function perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),a=new Float32Array(16);a[0]=f/aspect;a[5]=f;a[10]=(far+near)/(near-far);a[11]=-1;a[14]=2*far*near/(near-far);return a}
function lookAt(eye,target){const f=unit(sub(target,eye)),s=unit(cross(f,V(0,1,0))),u=cross(s,f);return new Float32Array([s.x,u.x,-f.x,0,s.y,u.y,-f.y,0,s.z,u.z,-f.z,0,-dot(s,eye),-dot(u,eye),dot(f,eye),1])}
export class Camera{
  constructor(){this.target=V(0,0,-18);this.yaw=.43;this.pitch=.31;this.distance=47;this.goal=null}
  eye(){const c=Math.cos(this.pitch);return add(this.target,V(this.distance*c*Math.sin(this.yaw),this.distance*Math.sin(this.pitch),this.distance*c*Math.cos(this.yaw)))}
  matrix(aspect){
    const values=[this.target.x,this.target.y,this.target.z,this.yaw,this.pitch,this.distance];
    if(!this.matrixValues||!values.every((value,i)=>value===this.matrixValues[i])){
      this.matrixValues=values;this.cachedMatrices=new Map();
    }
    if(!this.cachedMatrices.has(aspect))this.cachedMatrices.set(aspect,multiply(perspective(PI/3.1,aspect,.015,180),lookAt(this.eye(),this.target)));
    return this.cachedMatrices.get(aspect);
  }
  project(p,width,height){const m=this.matrix(width/height),x=p.x,y=p.y,z=p.z,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=0)return null;return{x:(m[0]*x+m[4]*y+m[8]*z+m[12])/w*width/2+width/2,y:height/2-(m[1]*x+m[5]*y+m[9]*z+m[13])/w*height/2,depth:w}}
  move(target,distance,yaw,pitch){this.goal={target,distance,yaw,pitch}}
  update(dt){if(!this.goal)return;const k=1-Math.exp(-dt*4.2),g=this.goal;this.target=lerp(this.target,g.target,k);this.distance+=(g.distance-this.distance)*k;this.yaw+=(g.yaw-this.yaw)*k;this.pitch+=(g.pitch-this.pitch)*k;if(Math.abs(this.distance-g.distance)<.002&&Math.hypot(...Object.values(sub(this.target,g.target)))<.002)this.goal=null}
  orbit(dx,dy){this.goal=null;this.yaw-=dx*.006;this.pitch=clamp(this.pitch+dy*.006,-1.48,1.48)}
  pan(dx,dy){this.goal=null;const right=V(Math.cos(this.yaw),0,-Math.sin(this.yaw)),up=V(-Math.sin(this.yaw)*Math.sin(this.pitch),Math.cos(this.pitch),-Math.cos(this.yaw)*Math.sin(this.pitch)),k=this.distance*.0012;this.target=add(this.target,add(scale(right,dx*k),scale(up,dy*k)))}
  zoom(delta){this.goal=null;this.distance=clamp(this.distance*Math.exp(delta*.001),.16,100)}
}
export function presetCamera(name,g,channel,event){const a=g.analyser,r=a.radiusM,angle=channelAngle(g,channel),A=V(r*Math.sin(angle),0,r*Math.cos(angle));switch(name){
  case'journey':return{target:V(0,-.15,sourcePosition(g).z/2),distance:47,yaw:-Math.PI/2,pitch:.22};
  case'full':return{target:V(0,0,-18),distance:47,yaw:.43,pitch:.31};
  case'top':return{target:V(.4,0,-.3),distance:3.15,yaw:0,pitch:1.47};
  case'side':return{target:V(0,0,-.6),distance:3.35,yaw:Math.PI/2,pitch:.01};
  case'front':return{target:V(0,0,0),distance:3.15,yaw:Math.PI,pitch:.05};
  case'secondary':return{target:V(.4,-.12,.2),distance:3.15,yaw:.6,pitch:.55};
  case'analyser':return{target:A,distance:.42,yaw:angle+.4,pitch:.25};
  case'detector':return{target:V(A.x,-.35,A.z),distance:.8,yaw:angle+.5,pitch:.35};
  case'follow':return{target:event?.sample||V(),distance:.85,yaw:.6,pitch:.22};
  default:return{target:V(),distance:3.2,yaw:.6,pitch:.5}
}}
