export const SPEED_CONSTANT=3956.0346; // m s^-1 Angstrom
export const ENERGY_CONSTANT=81.8042; // meV Angstrom^2
export const speed=lambdaA=>{if(lambdaA<=0)throw Error('Wavelength must be positive');return SPEED_CONSTANT/lambdaA};
export const energy=lambdaA=>{if(lambdaA<=0)throw Error('Wavelength must be positive');return ENERGY_CONSTANT/lambdaA**2};
export const wavelengthFromSpeed=v=>{if(v<=0)throw Error('Speed must be positive');return SPEED_CONSTANT/v};
export const flightTime=(lengthM,lambdaA)=>lengthM/speed(lambdaA);
export const waveNumber=lambdaA=>2*Math.PI/lambdaA;
// A continuous violet-to-red spectrum makes close wavelengths distinguishable.
// This is a visual encoding of neutron wavelength, not visible-light emission.
export const wavelengthColor=(lambdaA,bandA=[2,4])=>{
  const t=Math.max(0,Math.min(1,(lambdaA-bandA[0])/(bandA[1]-bandA[0]||1)));
  const h=(1-t)*.75,s=.9,v=1,c=v*s,x=c*(1-Math.abs((h*6)%2-1)),m=v-c;
  const sector=Math.min(5,Math.floor(h*6)),rgb=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][sector];
  return [rgb[0]+m,rgb[1]+m,rgb[2]+m,1];
};
export const processType=(li,lf)=>Math.abs(li-lf)<1e-8?'ELASTIC':li<lf?'ENERGY LOSS':'ENERGY GAIN';
