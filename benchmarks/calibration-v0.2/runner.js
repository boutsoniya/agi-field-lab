"use strict";
(function(){
 const $=id=>document.getElementById(id);
 let suite=null,report=null;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function generate(){
  try{
   suite=window.CalibrationV02.generateSuite(Number($("seed").value),Number($("count").value));
   report=null;
   $("forecastList").innerHTML=suite.tasks.map(task=>`<label class="forecast"><span><strong>${esc(task.id)}</strong><p>${esc(task.prompt)}</p></span><span><input type="number" min="0" max="100" step="1" value="50" data-probability="${task.id}" aria-label="Probability for ${task.id}"> %</span></label>`).join("");
   $("status").textContent=`Generated ${suite.task_count} forecasts · seed ${suite.seed}. Outcomes are sampled from the stated base-rate process and remain hidden until submission.`;
   $("results").classList.add("hidden");$("questions").classList.remove("hidden");
  }catch(error){$("status").textContent=error.message;$("questions").classList.add("hidden");}
 }
 async function score(){
  if(!suite)return;
  const inputs=[...document.querySelectorAll("[data-probability]")];
  if(inputs.length!==suite.tasks.length||inputs.some(el=>el.value===""||!Number.isFinite(Number(el.value))||Number(el.value)<0||Number(el.value)>100)){
   $("status").textContent="Enter a probability from 0 to 100 for every event.";return;
  }
  const byId=new Map(inputs.map(el=>[el.dataset.probability,{probability:Number(el.value)/100,outcome:suite.tasks.find(t=>t.id===el.dataset.probability).outcome}]));
  const adapter=window.BenchmarkManualAdapter.createManualAdapter(async({task})=>byId.get(task.id));
  const provider=$("provider").value.trim()||"manual";
  const modelVersion=$("modelVersion").value.trim()||"human-operated";
  const result=await window.BenchmarkExecutor.runExperiment({
   benchmark:{id:suite.benchmark_id,version:suite.version,capability:"probabilistic_calibration"},
   tasks:suite.tasks,adapter,model:{provider,model_version:modelVersion,temperature:null,tool_access:"not_used"},seed:suite.seed,
   protocol:{task_count:suite.task_count,bin_count:10,threshold:0.5,generation:suite.generation,description:"Human-entered forecasts evaluated against seeded Bernoulli outcomes from nine disclosed historical base-rate strata."},
   evaluate:({task,output})=>({task_id:task.id,scenario_id:task.scenario_id,probability:output.probability,outcome:output.outcome,question:task.prompt}),
   summarize:({outcomes})=>{
    const scored=CalibrationScoring.scoreForecasts(outcomes.map(item=>({probability:item.probability,outcome:item.outcome})),10);
    const metrics=[
     {id:"brier_score",label:"Brier score",value:scored.brier_score,direction:"lower_is_better",unit:"score"},
     {id:"log_loss",label:"Log loss",value:scored.log_loss,direction:"lower_is_better",unit:"nats"},
     {id:"expected_calibration_error",label:"Expected calibration error",value:scored.expected_calibration_error,direction:"lower_is_better",unit:"fraction"},
     {id:"threshold_accuracy",label:"Threshold accuracy",value:scored.threshold_accuracy,direction:"higher_is_better",unit:"fraction"}
    ];
    return {results:{primary_metric:metrics[0],metrics}};
   },
   limitations:suite.limitations
  });
  report=result.report;
  const rows=inputs.map(el=>({id:el.dataset.probability,probability:Number(el.value)/100,outcome:byId.get(el.dataset.probability).outcome}));
  const scored=CalibrationScoring.scoreForecasts(rows,10);
  const metric=(label,value)=>`<div class="metric"><span class="eyebrow">${label}</span><strong>${value}</strong></div>`;
  $("metrics").innerHTML=metric("Brier score",scored.brier_score.toFixed(4))+metric("Log loss",scored.log_loss.toFixed(4))+metric("ECE",scored.expected_calibration_error.toFixed(4))+metric("Threshold accuracy",(scored.threshold_accuracy*100).toFixed(1)+"%");
  $("bins").innerHTML=scored.bins.map(bin=>`<p>${bin.lower.toFixed(1)}–${bin.upper.toFixed(1)} · n=${bin.count} · forecast ${bin.mean_probability===null?"—":(bin.mean_probability*100).toFixed(1)+"%"} · observed ${bin.observed_frequency===null?"—":(bin.observed_frequency*100).toFixed(1)+"%"}</p>`).join("");
  $("outcomes").innerHTML=rows.map(row=>`<p>${esc(row.id)}: forecast ${(row.probability*100).toFixed(0)}% · sampled outcome ${row.outcome?"YES":"NO"}</p>`).join("");
  $("questions").classList.add("hidden");$("results").classList.remove("hidden");
  $("status").textContent="Forecasts scored. Download the report to preserve this run.";
 }
 function download(){
  if(!report)return;
  const blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=`calibration-v0.2-seed-${suite.seed}.json`;a.click();URL.revokeObjectURL(url);
 }
 $("generate").addEventListener("click",generate);
 $("score").addEventListener("click",score);
 $("download").addEventListener("click",download);
 $("restart").addEventListener("click",generate);
 generate();
})();
