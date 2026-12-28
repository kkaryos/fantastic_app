import {V,add,scale,unit,cross,dot,sub,analyserPosition,tangential,detectorGeometry} from './geometry.js';
import {normalForPath} from './bragg.js';
/** Share of each segment's pitch left open, so the mosaic stays readable. */
export const SEGMENT_GAP_FRACTION=.025;

/** The flat plate: centre and axes [across, along, normal]. It reflects the
 * central ray to the middle of the detector pair, whichever tube is selected. */
export function analyserPlate(g,index,braggRad){
  const center=analyserPosition(g,index),target=detectorGeometry(g,index,braggRad).centralRayHit;
  return {target,...frame(center,target,tangential(g,index))};
}
function frame(center,target,across){
  const normal=normalForPath(V(),center,target),u=unit(sub(across,scale(normal,dot(across,normal))));
  return {center,axes:[u,unit(cross(normal,u)),normal]};
}
/** Next segment along the surface: it starts at the shared edge and is itself
 * tangent to the curve, so its own direction is solved together with its centre. */
function neighbour(previous,axis,side,pitch,target,across){
  const edge=add(previous.center,scale(previous.axes[axis],side*pitch/2));
  let next=previous;
  for(let i=0;i<8;i++)next=frame(add(edge,scale(next.axes[axis],side*pitch/2)),target,across);
  return next;
}
function strip(middle,count,step){
  // Work outwards from the middle; an even count has its middle at an edge.
  const items=Array(count),half=(count-1)/2;
  if(Number.isInteger(half))items[half]=middle;
  for(const side of [-1,1]){
    let current=middle;
    for(let offset=Number.isInteger(half)?1:.5;offset<=half;offset++){
      current=step(current,side,offset===.5?.5:1);items[half+side*offset]=current;
    }
  }
  return items;
}
const stepper=(axis,pitch,curved,target,across)=>(previous,side,share)=>{
  if(!curved)return {center:add(previous.center,scale(previous.axes[axis],side*pitch*share)),axes:previous.axes};
  // For an even count, the first half-pitch starts from the plate centre.
  if(share===.5){let next=previous;for(let i=0;i<8;i++)next=frame(add(previous.center,scale(next.axes[axis],side*pitch/2)),target,across);return next}
  return neighbour(previous,axis,side,pitch,target,across);
};
/** Middle segment of every row, from the lower end of the curve to the upper. */
function analyserRows(g,index,braggRad){
  const {rows,heightM,focusVertical}=g.analyser,plate=analyserPlate(g,index,braggRad);
  return strip(plate,rows,stepper(1,heightM/rows,focusVertical,plate.target,tangential(g,index)));
}
/** Point on the drawn surface, a distance along the curve from its centre
 * (positive is up). Rays use it, so they always hit the crystal. */
export function curvedSurfacePoint(g,index,braggRad,alongM){
  const {rows,heightM}=g.analyser,pitch=heightM/rows,half=(rows-1)/2;
  const row=Math.max(0,Math.min(rows-1,Math.round(alongM/pitch+half))),segment=analyserRows(g,index,braggRad)[row];
  return add(segment.center,scale(segment.axes[1],alongM-(row-half)*pitch));
}
/** Every segment of one curved analyser. The length along the curve and the
 * width stay those of the flat plate. Selection plays no part in the shape. */
export function analyserSegments(g,index,braggRad){
  const {columns,rows,widthM,heightM,focusHorizontal}=g.analyser,cellW=widthM/columns,cellH=heightM/rows;
  const across=tangential(g,index),{target}=analyserPlate(g,index,braggRad);
  const half=[cellW,cellH].map(pitch=>pitch*(1-SEGMENT_GAP_FRACTION)/2);
  return analyserRows(g,index,braggRad).flatMap((middle,row)=>
    strip(middle,columns,stepper(0,cellW,focusHorizontal,target,across)).map(({center,axes},column)=>({row,column,center,axes,half})));
}
