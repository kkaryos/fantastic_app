import {braggAngle} from './bragg.js';
import {energy} from './neutron.js';
import {momentumTransfer} from './scattering.js';
import {radians,scatteringDirection} from './geometry.js';

/** Nominal central-ray Q–energy loci. This deliberately does not model
 * analyser acceptance, shadowing, flux, resolution or recorded intensity. */
export function nominalCoverage(g,{lambdaMinA=g.source.bandA[0],lambdaMaxA=g.source.bandA[1],lambdaFinalA=g.analyser.finalWavelengthA,verticalDeg=0,offsetsDeg=[0,40],samples=81}={}){
  if(!(lambdaMinA>0&&lambdaMaxA>lambdaMinA))throw Error('Incident wavelength band must be positive and ordered');
  if(!Number.isInteger(samples)||samples<2)throw Error('Coverage needs at least two wavelength samples');
  const A5=braggAngle(lambdaFinalA,g.analyser.dSpacingA),ef=energy(lambdaFinalA),phi=radians(verticalDeg);
  const settings=offsetsDeg.map(offsetDeg=>({
    offsetDeg,
    channels:Array.from({length:g.analyser.count},(_,channel)=>{
      const nominal=(g.analyser.channelAnglesRad?.[channel]??g.analyser.startRad+channel*g.analyser.stepRad);
      const sampleAngleRad=nominal+radians(offsetDeg),direction=scatteringDirection(sampleAngleRad,phi);
      const points=Array.from({length:samples},(_,i)=>{
        const lambdaIncidentA=lambdaMinA+(lambdaMaxA-lambdaMinA)*i/(samples-1),q=momentumTransfer(lambdaIncidentA,lambdaFinalA,direction);
        return {lambdaIncidentA,qAinv:q.magnitude,energyTransferMeV:q.deltaE,gammaRad:q.gamma};
      });
      return {channel,sampleAngleRad,points};
    })
  }));
  const all=settings.flatMap(setting=>setting.channels.flatMap(channel=>channel.points));
  return {provenance:'nominal central-ray kinematics; not measured intensity or an acceptance simulation',settings,lambdaMinA,lambdaMaxA,lambdaFinalA,verticalDeg,A5Rad:A5,finalEnergyMeV:ef,
    ranges:{qMinAinv:Math.min(...all.map(p=>p.qAinv)),qMaxAinv:Math.max(...all.map(p=>p.qAinv)),energyMinMeV:Math.min(...all.map(p=>p.energyTransferMeV)),energyMaxMeV:Math.max(...all.map(p=>p.energyTransferMeV))},
    design:{mechanicalArcDeg:g.analyser.mechanicalArcDeg,effectiveCoverageDeg:g.analyser.effectiveCoverageDeg,maxRailOffsetDeg:g.analyser.maxRailOffsetDeg,positioningEnvelopeDeg:g.analyser.positioningEnvelopeDeg}};
}

export function coveragePoint(coverage,{offsetDeg=0,channel=0,lambdaIncidentA}){
  const setting=coverage.settings.find(x=>x.offsetDeg===offsetDeg);
  if(!setting)throw Error(`Coverage setting ${offsetDeg}° is not available`);
  const locus=setting.channels[channel];
  if(!locus)throw Error(`Channel ${channel+1} is not available`);
  const t=(lambdaIncidentA-coverage.lambdaMinA)/(coverage.lambdaMaxA-coverage.lambdaMinA),index=Math.max(0,Math.min(locus.points.length-1,Math.round(t*(locus.points.length-1))));
  return {...locus.points[index],channel,offsetDeg,sampleAngleRad:locus.sampleAngleRad};
}
