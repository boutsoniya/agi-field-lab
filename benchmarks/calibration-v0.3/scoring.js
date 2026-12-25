"use strict";
(function(root,factory){const api=factory();if(typeof module!=="undefined"&&module.exports)module.exports=api;if(root)root.CalibrationV03Scoring=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
  function validateForecasts(rows){
    if(!Array.isArray(rows)||rows.length===0)throw new TypeError("forecasts must be a non-empty array.");
    for(const [i,r] of rows.entries()){
      if(!r||typeof r!=="object"||typeof r.probability!=="number"||!Number.isFinite(r.probability)||r.probability<0||r.probability>1||![0,1].includes(r.outcome)||typeof r.reference_probability!=="number"||!Number.isFinite(r.reference_probability)||r.reference_probability<0||r.reference_probability>1)throw new TypeError("invalid forecast, outcome or reference probability at row "+i);
    }
  }
  function scoreForecasts(rows,binCount=10){
    validateForecasts(rows);
    if(!Number.isInteger(binCount)||binCount<2||binCount>20)throw new RangeError("binCount must be an integer from 2 to 20.");
    const n=rows.length,eps=1e-15;
    let brier=0,logLoss=0,correct=0,absoluteError=0,squaredError=0;
    const bins=Array.from({length:binCount},(_,i)=>({bin:i,lower:i/binCount,upper:(i+1)/binCount,count:0,mean_probability:0,observed_frequency:0}));
    for(const r of rows){
      const p=r.probability,y=r.outcome,d=p-r.reference_probability;
      brier+=(p-y)**2;
      logLoss-=y*Math.log(Math.max(eps,p))+(1-y)*Math.log(Math.max(eps,1-p));
      if((p>=0.5?1:0)===y)correct++;
      absoluteError+=Math.abs(d);squaredError+=d*d;
      const index=Math.min(binCount-1,Math.floor(p*binCount)),bin=bins[index];
      bin.count++;bin.mean_probability+=p;bin.observed_frequency+=y;
    }
    let ece=0;
    for(const b of bins){if(b.count){b.mean_probability/=b.count;b.observed_frequency/=b.count;ece+=(b.count/n)*Math.abs(b.mean_probability-b.observed_frequency);}else{b.mean_probability=null;b.observed_frequency=null;}}
    return {n,brier_score:brier/n,log_loss:logLoss/n,expected_calibration_error:ece,threshold_accuracy:correct/n,posterior_predictive_mae:absoluteError/n,posterior_predictive_rmse:Math.sqrt(squaredError/n),bin_count:binCount,bins};
  }
  return {scoreForecasts,validateForecasts};
});
