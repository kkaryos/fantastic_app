const SQRT2=Math.sqrt(2);

// Abramowitz-Stegun 7.1.26; sufficient for the fit search and deterministic tests.
export function erf(x){
  const sign=x<0?-1:1,a=Math.abs(x),t=1/(1+0.3275911*a);
  const value=1-(((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t)*Math.exp(-a*a);
  return sign*value;
}

export function skewGaussianShape(x,location,sigma,shape){
  if(!(sigma>0))return 0;
  const z=(x-location)/sigma;
  return Math.exp(-.5*z*z)*(1+erf(shape*z/SQRT2));
}

function linearTerms(x,y,error,location,sigma,shape){
  let sw=0,sg=0,sgg=0,sy=0,sgy=0;
  for(let i=0;i<x.length;i++){
    const w=error[i]>0?1/error[i]**2:1,g=skewGaussianShape(x[i],location,sigma,shape);
    sw+=w;sg+=w*g;sgg+=w*g*g;sy+=w*y[i];sgy+=w*g*y[i];
  }
  const denominator=sw*sgg-sg*sg;
  if(!(denominator>0))return null;
  let baseline=(sy*sgg-sg*sgy)/denominator,amplitude=(sw*sgy-sg*sy)/denominator;
  if(amplitude<=0)return null;
  if(baseline<0){baseline=0;amplitude=sgg>0?sgy/sgg:0}
  if(!(amplitude>0))return null;
  let chi2=0;
  for(let i=0;i<x.length;i++){const predicted=baseline+amplitude*skewGaussianShape(x[i],location,sigma,shape),w=error[i]>0?1/error[i]**2:1;chi2+=w*(y[i]-predicted)**2}
  return {baseline,amplitude,chi2};
}

function numericalFwhm(location,sigma,shape,amplitude){
  const start=location-7*sigma,end=location+7*sigma,n=7001,dx=(end-start)/(n-1),values=Array.from({length:n},(_,i)=>amplitude*skewGaussianShape(start+i*dx,location,sigma,shape)),peak=Math.max(...values),peakIndex=values.indexOf(peak),half=peak/2;
  let left=null,right=null;
  for(let i=peakIndex;i>0;i--)if(values[i-1]<=half&&values[i]>=half){const f=(half-values[i-1])/(values[i]-values[i-1]||1);left=start+(i-1+f)*dx;break}
  for(let i=peakIndex;i<n-1;i++)if(values[i]>=half&&values[i+1]<=half){const f=(values[i]-half)/(values[i]-values[i+1]||1);right=start+(i+f)*dx;break}
  return left!==null&&right!==null?{leftMeV:left,rightMeV:right,fwhmMeV:right-left,peakMeV:start+peakIndex*dx,peakSignal:peak}:null;
}

export function fitSkewedGaussian(xInput,yInput,errorInput,options={}){
  if(!Array.isArray(xInput)||xInput.length<9||xInput.length!==yInput?.length||xInput.length!==errorInput?.length)throw Error('Skewed-Gaussian fit requires matching arrays with at least nine bins');
  const rows=xInput.map((x,i)=>({x:Number(x),y:Number(yInput[i]),e:Number(errorInput[i])})).filter(r=>Number.isFinite(r.x)&&Number.isFinite(r.y)&&r.y>=0&&Number.isFinite(r.e)&&r.e>=0).sort((a,b)=>a.x-b.x);
  if(rows.length<9)throw Error('Too few finite non-negative bins for fit');
  const peakRow=rows.reduce((a,b)=>b.y>a.y?b:a),center=Number.isFinite(options.centerMeV)?options.centerMeV:peakRow.x,totalSpan=rows.at(-1).x-rows[0].x,halfWindow=Math.min(options.halfWindowMeV??Math.max(.6,totalSpan/6),totalSpan/2),selected=rows.filter(r=>r.x>=center-halfWindow&&r.x<=center+halfWindow);
  if(selected.length<9)throw Error('Fit window contains too few bins');
  const x=selected.map(r=>r.x),y=selected.map(r=>r.y),error=selected.map(r=>r.e),bin=Math.min(...x.slice(1).map((v,i)=>v-x[i]).filter(v=>v>0)),sigmaMin=Math.max(bin*1.05,.005),sigmaMax=Math.max(sigmaMin*1.2,Math.min(halfWindow*.75,1)),muRange=Math.min(halfWindow*.55,.55);
  let best=null;
  const evaluate=(location,sigma,shape)=>{if(sigma<sigmaMin||sigma>sigmaMax)return;const linear=linearTerms(x,y,error,location,sigma,shape);if(linear&&(!best||linear.chi2<best.chi2))best={locationMeV:location,sigmaMeV:sigma,shape,...linear}};
  for(let im=0;im<25;im++)for(let is=0;is<18;is++)for(let ia=0;ia<17;ia++)evaluate(center-muRange+2*muRange*im/24,sigmaMin*(sigmaMax/sigmaMin)**(is/17),-6+12*ia/16);
  if(!best)throw Error('Skewed-Gaussian fit did not find a physical positive-amplitude solution');
  let stepMu=muRange/10,stepSigma=Math.max(bin,best.sigmaMeV*.22),stepShape=.8;
  for(let iteration=0;iteration<6;iteration++){
    const origin={...best};
    for(let dm=-2;dm<=2;dm++)for(let ds=-2;ds<=2;ds++)for(let da=-2;da<=2;da++)evaluate(origin.locationMeV+dm*stepMu,origin.sigmaMeV+ds*stepSigma,origin.shape+da*stepShape);
    stepMu/=2;stepSigma/=2;stepShape/=2;
  }
  const fitted=x.map(value=>best.baseline+best.amplitude*skewGaussianShape(value,best.locationMeV,best.sigmaMeV,best.shape)),residual=y.map((value,i)=>value-fitted[i]),mean=y.reduce((a,b)=>a+b,0)/y.length,total=y.reduce((sum,value)=>sum+(value-mean)**2,0),unweightedResidual=residual.reduce((sum,value)=>sum+value*value,0),dof=Math.max(1,y.length-5),fwhm=numericalFwhm(best.locationMeV,best.sigmaMeV,best.shape,best.amplitude);
  return {...best,...fwhm,xMeV:x,intensity:y,error,fitted,residual,reducedChi2:best.chi2/dof,rSquared:total>0?1-unweightedResidual/total:null,windowMeV:[x[0],x.at(-1)],method:'uncertainty-weighted skewed Gaussian with non-negative baseline; numerical half-maximum crossings',uncertaintyStatus:'parameter covariance is not estimated; input bin errors are used as fit weights'};
}
