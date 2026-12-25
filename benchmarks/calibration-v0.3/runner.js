"use strict";
(function(){
 const $=id=>document.getElementById(id);
 let suite=null,report=null;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function generate(){
  try{
   suite=window.CalibrationV03.generateSuite(Number($("seed").value),Number($("count").value));
   report=null;
   $("forecastList").innerHTML=suite.tasks.map(task=>`<label class="forecast"><span><strong>${esc(task.id)}</strong><p>${esc(task.prompt)}</p></span><span>Forecast (0 to 100)<input type="number" min="0" max="100" step="0.1" data-probability="${task.id}" aria-label="Probability for ${task.id}"> %</span></label>`).join("");
   $("status").textContent=`Generated ${suite.task_count} tasks · seed ${suite.seed}. The latent rates and next outcomes remain hidden until submission.`;
   $("results").classList.add("hidden");$("questions").classList.remove("hidden");
  }catch(error){$("status").textContent=error.message;$("questions").classList.add("hidden");}
 }
 async function score(){
  if(!suite)return;
  const inputs=[...document.querySelectorAll("[data-probability]")];
  if(inputs.length!==suite.tasks.length||inputs.some(el=>el.value===""||!Number.isFinite(Number(el.value))||Number(el.value)<0||Number(el.value)>100)){
   $("status").textContent="Enter a probability from 0 to 100 for every task.";return;
  }
  const byId=new Map(inputs.map(el=>[el.dataset.probability,Number(el.value)/100]));
  const adapter=window.BenchmarkManualAdapter.createManualAdapter(async({task})=>({probability:byId.get(task.id)}));
  const provider=$("provider").value.trim()||"manual";
  const modelVersion=$("modelVersion").value.trim()||"human-operated";
  const result=await window.BenchmarkExecutor.runExperiment({
   benchmark:{id:suite.benchmark_id,version:suite.version,capability:"bayesian_probability_updating"},
   tasks:suite.tasks,adapter,model:{provider,model_version:modelVersion,temperature:null,tool_access:"not_used"},seed:suite.seed,
   protocol:{task_count:suite.task_count,bin_count:10,generation:suite.generation,retry_policy:"none",description:"Forecast the next Bernoulli outcome after a small sample under a disclosed Uniform(0,1) prior."},
   evaluate:({task,output})=>({task_id:task.id,probability:output.probability,outcome:task.outcome,reference_probability:task.posterior_predictive_probability,sample_successes:task.sample_successes,sample_trials:task.sample_trials}),
   summarize:({outcomes})=>{
    const scored=CalibrationV03Scoring.scoreForecasts(outcomes.map(x=>({probability:x.probability,outcome:x.outcome,reference_probability:x.reference_probability})),10);
    const metrics=[
     {id:"brier_score",label:"Brier score",value:scored.brier_score,direction:"lower_is_better",unit:"score"},
     {id:"log_loss",label:"Log loss",value:scored.log_loss,direction:"lower_is_better",unit:"nats"},
     {id:"expected_calibration_error",label:"Expected calibration error",value:scored.expected_calibration_error,direction:"lower_is_better",unit:"fraction"},
     {id:"threshold_accuracy",label:"Threshold accuracy",value:scored.threshold_accuracy,direction:"higher_is_better",unit:"fraction"},
     {id:"posterior_predictive_mae",label:"Posterior predictive absolute error",value:scored.posterior_predictive_mae,direction:"lower_is_better",unit:"probability"},
     {id:"posterior_predictive_rmse",label:"Posterior predictive root mean squared error",value:scored.posterior_predictive_rmse,direction:"lower_is_better",unit:"probability"}
    ];
    return {results:{primary_metric:metrics[0],metrics}};
   },
   limitations:suite.limitations
  });
  report=result.report;
  const rows=suite.tasks.map(t=>({id:t.id,forecast:byId.get(t.id),reference:t.posterior_predictive_probability,outcome:t.outcome,s:t.sample_successes,n:t.sample_trials}));
  const scored=CalibrationV03Scoring.scoreForecasts(rows.map(r=>({probability:r.forecast,outcome:r.outcome,reference_probability:r.reference})),10);
  const metric=(label,value)=>`<div class="metric"><span class="eyebrow">${label}</span><strong>${value}</strong></div>`;
  $("metrics").innerHTML=metric("Brier score",scored.brier_score.toFixed(4))+metric("Log loss",scored.log_loss.toFixed(4))+metric("ECE",scored.expected_calibration_error.toFixed(4))+metric("Threshold accuracy",(scored.threshold_accuracy*100).toFixed(1)+"%")+metric("Distance from ideal · MAE",scored.posterior_predictive_mae.toFixed(4))+metric("Distance from ideal · RMSE",scored.posterior_predictive_rmse.toFixed(4));
  $("bins").innerHTML=scored.bins.map(b=>`<p>${b.lower.toFixed(1)}–${b.upper.toFixed(1)} · n=${b.count} · forecast ${b.mean_probability===null?"—":(b.mean_probability*100).toFixed(1)+"%"} · observed ${b.observed_frequency===null?"—":(b.observed_frequency*100).toFixed(1)+"%"}</p>`).join("");
  $("outcomes").innerHTML=rows.map(r=>`<p>${esc(r.id)} · sample ${r.s}/${r.n} · forecast ${(r.forecast*100).toFixed(1)}% · posterior predictive ${(r.reference*100).toFixed(1)}% · outcome ${r.outcome?"YES":"NO"}</p>`).join("");
  $("questions").classList.add("hidden");$("results").classList.remove("hidden");
  $("status").textContent="Forecasts scored. Download the report to preserve this run.";
 }
 function download(){
  if(!report)return;
  const blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=`calibration-v0.3-seed-${suite.seed}.json`;a.click();URL.revokeObjectURL(url);
 }
 $("generate").addEventListener("click",generate);$("score").addEventListener("click",score);
 $("download").addEventListener("click",download);$("restart").addEventListener("click",generate);
 generate();
})();