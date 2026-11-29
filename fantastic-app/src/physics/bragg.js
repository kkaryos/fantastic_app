import {sub,unit,dot,scale,add,clamp} from './geometry.js';
export function braggAngle(lambdaA,dA,order=1){const s=order*lambdaA/(2*dA);if(s<=0||s>=1)throw Error('Wavelength outside Bragg range');return Math.asin(s)}
export const braggWavelength=(angle,dA,order=1)=>2*dA*Math.sin(angle)/order;
export function reflect(incident,normal){const i=unit(incident),n=unit(normal);return unit(sub(i,scale(n,2*dot(i,n))))}
export function normalForPath(fromSample,analyser,toDetector){const incoming=unit(sub(analyser,fromSample)),outgoing=unit(sub(toDetector,analyser));return unit(sub(incoming,outgoing))}
export function planeBraggAngle(incident,normal){return Math.asin(clamp(Math.abs(dot(unit(incident),unit(normal))),0,1))}
export function deflectionAngle(incident,outgoing){return Math.acos(clamp(dot(unit(incident),unit(outgoing)),-1,1))}
