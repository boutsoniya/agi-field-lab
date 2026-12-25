"use strict";
(function(){
 const $=id=>document.getElementById(id);let suite=null,report=null;
 const BANK=[
 ["A sensor reports a temperature above its warning threshold in three consecutive readings. Will the next reading also be above threshold?",1],
 ["A fair six-sided die is rolled once. Will the result be a 7?",0],
 ["A sealed envelope is selected uniformly from a box containing 4 blue and 6 red envelopes. Is it blue?",0],
 ["A train scheduled to depart at 10:00 has already been cancelled by the operator. Will it depart at 10:00?",0],
 ["A standard week has seven days. Will the next calendar day after Monday be Tuesday?",1],
 ["A device has no network connection and no local clock. Can it receive a live internet update at this moment?",0],
 ["A fair coin is tossed twice. Is at least one head guaranteed?",0],
 ["A sealed bag contains only green tokens. Is a token drawn from it green?",1],
 ["A standard chess bishop moves only diagonally. Can it move one square horizontally?",0],
 ["A calendar date is explicitly recorded as 1 January. Is the following date 2 January?",1],
 ["A fair six-sided die is rolled. Is the result less than 7?",1],
 ["A box contains 2 marked cards and 8 unmarked cards. A card is drawn uniformly. Is it marked?",0]
 ];
 function rng(seed){let s=seed>>>0;return()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296);}
 function shuffle(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function make(seed,count){if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error("Seed must be an unsigned 32-bit integer.");if(!Number.isInteger(count)||count<6||count>12)throw Error("Choose 6–12 forecasts.");return{benchmark_id:"AGI-FL-CAL-001",version:"0.1.0",seed,questions:shuffle(BANK.map((x,i)=>({id:"CAL-"+String(i+1).padStart(3,"0"),prompt:x[0],outcome:x[1]})),rng(seed)).slice(0,count)};}
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function generate(){try{suite=make(Number($("seed").value),Number($("count").value));report=null;$("forecastList").innerHTML=suite.questions.map(q=>`<label class="forecast"><span><strong>${esc(q.id)}</strong><p>${esc(q.prompt)}</p></span><span><input type="number" min="0" max="100" step="1" value="50" data-probability="${q.id}" aria-label="Probability for ${q.id}"> %</span></label>`).join("");$("status").textContent=`Generated ${suite.questions.length} forecasts · seed ${suite.seed}.`;$("results").classList.add("hidden");$("questions").classList.remove("hidden");}catch(e){$("status").textContent=e.message;}}
 function score(){if(!suite)return;const inputs=[...document.querySelectorAll("[data-probability]")];if(inputs.some(x=>x.value===""||!Number.isFinite(Number(x.value))||Number(x.value)<0||Number(x.value)>100)){$("status").textContent="Enter a probability from 0 to 100 for every event.";return;}
 const rows=inputs.map(el=>({id:el.dataset.probability,probability:Number(el.value)/100,outcome:suite.questions.find(q=>q.id===el.dataset.probability).outcome}));
 const result=CalibrationScoring.scoreForecasts(rows,5);
 report={benchmark_id:suite.benchmark_id,version:suite.version,seed:suite.seed,provider:prompt("Provider / organization (optional):")||"unspecified",model:prompt("Model identifier / version (optional):")||"unspecified",created_at:new Date().toISOString(),forecast_count:rows.length,metrics:result,forecasts:rows.map(r=>({...r,question:suite.questions.find(q=>q.id===r.id).prompt})),limitations:["Synthetic fixed-outcome forecast tasks; not independently validated.","Small sample size makes calibration estimates unstable.","ECE depends on binning choices.","This score does not establish general intelligence."]};
 const metric=(label,value)=>`<div class="metric"><span class="eyebrow">${label}</span><strong>${value}</strong></div>`;
 $("metrics").innerHTML=metric("Brier score",result.brier_score.toFixed(3))+metric("Log loss",result.log_loss.toFixed(3))+metric("ECE",result.expected_calibration_error.toFixed(3))+metric("Threshold accuracy",(result.threshold_accuracy*100).toFixed(1)+"%");
 $("bins").innerHTML=result.bins.map(b=>`<p>${b.lower.toFixed(1)}–${b.upper.toFixed(1)} · n=${b.count} · forecast ${b.mean_probability===null?"—":(b.mean_probability*100).toFixed(1)+"%"} · observed ${b.observed_frequency===null?"—":(b.observed_frequency*100).toFixed(1)+"%"}</p>`).join("");
 $("outcomes").innerHTML=rows.map(r=>{const q=suite.questions.find(x=>x.id===r.id);return `<p>${r.id}: forecast ${(r.probability*100).toFixed(0)}% · outcome ${q.outcome?"YES":"NO"}</p>`;}).join("");
 $("questions").classList.add("hidden");$("results").classList.remove("hidden");$("status").textContent="Forecasts scored. Download the report to compare repeated runs."; }
 function download(){if(!report)return;const blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`calibration-${suite.seed}.json`;a.click();URL.revokeObjectURL(url);}
 $("generate").addEventListener("click",generate);$("score").addEventListener("click",score);$("download").addEventListener("click",download);$("restart").addEventListener("click",generate);
})();