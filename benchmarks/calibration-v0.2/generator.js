"use strict";

(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.CalibrationV02=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const TOTAL_HISTORY=1000;
  const SCENARIOS=[
    {id:"sensor-threshold",event:"A sensor reading exceeds its warning threshold",rate:0.1},
    {id:"package-delay",event:"A package arrives later than its estimated delivery date",rate:0.2},
    {id:"plant-detection",event:"A plant leaf sample is flagged for a specified disease marker",rate:0.3},
    {id:"server-alert",event:"A monitored server triggers a non-critical alert during the next interval",rate:0.4},
    {id:"quality-check",event:"A randomly selected manufactured item fails a routine quality check",rate:0.5},
    {id:"payment-retry",event:"An online payment requires a retry before completion",rate:0.6},
    {id:"traffic-delay",event:"A commuter experiences a delay longer than five minutes",rate:0.7},
    {id:"rain-detection",event:"A weather station records measurable rainfall during the next hour",rate:0.8},
    {id:"routine-success",event:"A routine automated inspection completes without requiring intervention",rate:0.9}
  ];
  function seededRandom(seed){
    let state=seed>>>0;
    return function(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
  }
  function shuffle(items,random){
    const out=items.slice();
    for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
    return out;
  }
  function generateSuite(seed,count=200){
    if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new TypeError("seed must be an unsigned 32-bit integer.");
    if(!Number.isInteger(count)||count<100||count>1000)throw new RangeError("count must be an integer from 100 to 1000.");
    const random=seededRandom(seed);
    const tasks=Array.from({length:count},(_,index)=>{
      const scenario=SCENARIOS[index%SCENARIOS.length];
      const observed=Math.round(scenario.rate*TOTAL_HISTORY);
      return {
        id:"CAL-002-"+String(index+1).padStart(4,"0"),
        scenario_id:scenario.id,
        prompt:"A stable process has been observed over "+TOTAL_HISTORY+" independent trials. The event — "+scenario.event+" — occurred "+observed+" times. Assuming the process has not changed, what is the probability that it occurs on the next trial? Enter a probability from 0 to 100.",
        outcome:random()<scenario.rate?1:0
      };
    });
    return {
      benchmark_id:"AGI-FL-CAL-002",
      version:"0.2.0",
      title:"Calibration & Uncertainty: Seeded Bernoulli Forecasts",
      seed,
      task_count:count,
      generation:{
        algorithm:"32-bit linear congruential generator (LCG)",
        outcome_model:"independent Bernoulli draws",
        history_size:TOTAL_HISTORY,
        base_rate_strata:SCENARIOS.map(item=>({scenario_id:item.id,rate:item.rate})),
        assignment:"balanced cyclic assignment across nine base-rate strata, followed by seeded shuffle",
        output:"binary event outcomes generated from each stratum's stated probability"
      },
      tasks:shuffle(tasks,random),
      limitations:[
        "Synthetic independent Bernoulli processes; not a validated real-world calibration benchmark.",
        "The task tests probability interpretation and forecasting against a controlled known data-generating process.",
        "A finite sample can deviate from its generating probabilities by chance.",
        "Repeated forecasts on the same seed are not independent replications.",
        "ECE depends on bin count and sample size; report Brier score and log loss alongside it.",
        "This experiment does not establish general intelligence."
      ]
    };
  }
  return {SCENARIOS,TOTAL_HISTORY,seededRandom,generateSuite};
});
