import {V,add,sub,scale,norm,unit,dot,clamp,inverseRotateY} from './geometry.js';
import {waveNumber,energy} from './neutron.js';
export function momentumTransfer(lambdaI,lambdaF,sampleToAnalyser){
  const ki=V(0,0,waveNumber(lambdaI)),kf=scale(unit(sampleToAnalyser),waveNumber(lambdaF)),q=sub(ki,kf);
  return {ki,kf,q,magnitude:norm(q),gamma:Math.acos(clamp(dot(unit(ki),unit(kf)),-1,1)),deltaE:energy(lambdaI)-energy(lambdaF)};
}
export const crystalQ=(qLab,A3Rad)=>inverseRotateY(qLab,A3Rad);
export function hklFromUB(qLab,UB){if(!UB)return null;const a=UB.map(row=>row.slice()),b=[qLab.x,qLab.y,qLab.z];for(let i=0;i<3;i++){let pivot=i;for(let j=i+1;j<3;j++)if(Math.abs(a[j][i])>Math.abs(a[pivot][i]))pivot=j;if(Math.abs(a[pivot][i])<1e-12)throw Error('Singular UB matrix');[a[i],a[pivot]]=[a[pivot],a[i]];[b[i],b[pivot]]=[b[pivot],b[i]];const p=a[i][i];for(let k=i;k<3;k++)a[i][k]/=p;b[i]/=p;for(let j=0;j<3;j++)if(j!==i){const f=a[j][i];for(let k=i;k<3;k++)a[j][k]-=f*a[i][k];b[j]-=f*b[i]}}return {h:b[0],k:b[1],l:b[2]}}
