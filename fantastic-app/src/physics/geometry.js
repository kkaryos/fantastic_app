export const V=(x=0,y=0,z=0)=>({x,y,z});
export const add=(a,b)=>V(a.x+b.x,a.y+b.y,a.z+b.z);
export const sub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z);
export const scale=(a,s)=>V(a.x*s,a.y*s,a.z*s);
export const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
export const cross=(a,b)=>V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
export const norm=a=>Math.sqrt(dot(a,a));
export const unit=a=>{const n=norm(a);if(n===0)throw Error('Zero-length direction');return scale(a,1/n)};
export const distance=(a,b)=>norm(sub(a,b));
export const lerp=(a,b,t)=>add(scale(a,1-t),scale(b,t));
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const degrees=r=>r*180/Math.PI;
export const radians=d=>d*Math.PI/180;
export const scatteringDirection=(alpha,phi)=>unit(V(Math.cos(phi)*Math.sin(alpha),Math.sin(phi),Math.cos(phi)*Math.cos(alpha)));
export const rotateY=(p,a)=>V(Math.cos(a)*p.x+Math.sin(a)*p.z,p.y,-Math.sin(a)*p.x+Math.cos(a)*p.z);
export const inverseRotateY=(p,a)=>rotateY(p,-a);
export function analyserPosition(g,index,elevation=0){return scale(scatteringDirection(channelAngle(g,index),elevation),g.analyser.radiusM)}
export function channelAngle(g,index){return (g.analyser.channelAnglesRad?.[index]??g.analyser.startRad+index*g.analyser.stepRad)+g.analyser.bankOffsetRad}
export function radial(g,index){return scatteringDirection(channelAngle(g,index),0)}
export function tangential(g,index){const a=channelAngle(g,index);return V(Math.cos(a),0,-Math.sin(a))}
export function filterPosition(g,index){if(!g.filters)return null;return scale(radial(g,index),g.filters.radiusM)}
export function detectorGeometry(g,index,braggAngle){
  const a=analyserPosition(g,index),r=radial(g,index),t=tangential(g,index),h=g.detector.armVerticalSeparationM,stored=g.detector.storedCenters?.[index];
  const nominalCenter=add(a,V(0,-h,0)),storedPair=stored?.length===2?stored:null;
  const center=storedPair?scale(add(storedPair[0],storedPair[1]),.5):nominalCenter;
  const radialTravel=h/Math.tan(2*braggAngle);
  const centralRayHit=add(center,scale(r,radialTravel));
  const pairOffset=g.detector.pairCombinedWidthM/4+g.detector.pairGapM/2;
  const tubeCenters=storedPair??[add(center,scale(t,pairOffset)),add(center,scale(t,-pairOffset))];
  const hit=add(centralRayHit,scale(t,g.detector.pairGapM/2+g.detector.illustrativeTargetInsetM));
  return {center,centralRayHit,tubeCenters,hit,axis:r,radialTravel,
    rayLength:distance(a,centralRayHit),armSeparation:h,activeHalfLength:g.detector.activeLengthM/2};
}
export const measurement=(a,b)=>({dx:b.x-a.x,dy:b.y-a.y,dz:b.z-a.z,distance:distance(a,b)});
function ellipseWidthAt(z,length,midWidth,lin,lout){const major=Math.sqrt((lin+length+lout)**2/4+midWidth**2/4),minor=midWidth/2,offset=(length+lin+lout)/2-lin,inside=1-(z-offset)**2/major**2;return 2*minor*Math.sqrt(Math.max(0,inside))}
/** Exact aperture used by Elliptic_guide_gravity for option="ellipse",
 * dimensionsAt="mid". zLocal is measured from the guide entrance. */
export function ellipticGuideAperture(g,zLocal){const d=g.guide,L=d.lengthM,z=clamp(zLocal,0,L),required=[d.linxM,d.linyM,d.loutxM,d.loutyM];if(d.profile!=='ellipse'||d.dimensionsAt!=='mid'||required.some(x=>!Number.isFinite(x)))return {widthM:d.midWidthM,heightM:d.midHeightM,status:'constant schematic aperture'};return {widthM:ellipseWidthAt(z,L,d.midWidthM,d.linxM,d.loutxM),heightM:ellipseWidthAt(z,L,d.midHeightM,d.linyM,d.loutyM),status:'McStas Elliptic_guide_gravity analytic profile'}}
