"use strict";
(function(){
  const $=id=>document.getElementById(id);
  let suite=null,lastReport=null;
  const show=id=>$(id).classList.remove("hidden");
  const hide=id=>$(id).classList.add("hidden");
  const esc=value=>String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  function generate(){
    try{
      const seed=Number($("seed").value),count=Number($("count").value);
      suite=MemoryRetrieval.generateSuite(seed,count);lastReport=null;
      ["study","distractors","recall","results"].forEach(hide);
      $("facts").innerHTML=suite.tasks.map(t=>`<div class="fact"><strong>${esc(t.subject)}</strong>${t.facts.map(f=>`<div>${esc(f.field.replace("_"," "))}: ${esc(f.value)}</div>`).join("")}</div>`).join("");
      $("noise").innerHTML=suite.tasks.map(t=>`<div class="fact"><strong>${esc(t.subject)} · unrelated notes</strong>${t.distractors.map(d=>`<div>${esc(d)}</div>`).join("")}</div>`).join("");
      $("questions").innerHTML=suite.tasks.map(t=>`<div class="panel"><h3>${esc(t.subject)}</h3>${t.questions.map(q=>`<label class="question"><span>${esc(q.prompt)}</span><input data-question="${esc(q.id)}" type="text" autocomplete="off" placeholder="Your answer"></label>`).join("")}</div>`).join("");
      show("study");$("stage").textContent=`Generated ${count} episodes · seed ${seed} · ${count*5} questions.`;
    }catch(error){$("stage").textContent=error.message;}
  }
  function score(){
    if(!suite)return;
    const answers=Array.from(document.querySelectorAll("[data-question]")).map(el=>({question_id:el.dataset.question,answer:el.value}));
    const result=MemoryRetrieval.scoreAnswers(suite.tasks,answers);
    const evaluatedAt=new Date().toISOString();
    const model={
      provider:prompt("Provider / organization (optional):")||"unspecified",
      model_version:prompt("Model identifier / version (optional):")||"unspecified",
      temperature:null,tool_access:"not_used"
    };
    lastReport=BenchmarkReportSchema.createReport({
      benchmark:{id:suite.benchmark_id,version:suite.version,capability:"memory_retrieval"},
      run:{id:"memory-"+suite.seed+"-"+Date.now(),seed:suite.seed,evaluated_at:evaluatedAt,protocol:suite.protocol},
      model,
      results:{primary_metric:{id:"exact_match_accuracy",label:"Exact-match accuracy",value:result.score,direction:"higher_is_better",unit:"fraction"},metrics:[{id:"exact_match_accuracy",label:"Exact-match accuracy",value:result.score,direction:"higher_is_better",unit:"fraction"}]},
      outcomes:result.outcomes.map(o=>({task_id:o.question_id,episode_id:o.task_id,correct:o.correct,submitted:o.submitted_answer,expected:o.expected_answer})),
      limitations:suite.limitations
    });
    $("scoreTitle").textContent=`${result.correct} / ${result.total} correct · ${(result.score*100).toFixed(1)}%`;
    $("outcomes").innerHTML=result.outcomes.map(o=>`<p>${o.correct?"✓":"✗"} ${esc(o.question_id)} — expected: ${esc(o.expected_answer)}; submitted: ${esc(o.submitted_answer??"No answer")}</p>`).join("");
    hide("recall");show("results");$("stage").textContent="Evaluation scored. Export the JSON report to compare repeated runs.";
  }
  function download(){
    if(!lastReport)return;
    const blob=new Blob([JSON.stringify(lastReport,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download=`memory-retrieval-${suite.seed}.json`;a.click();URL.revokeObjectURL(url);
  }
  $("generate").addEventListener("click",generate);
  $("toDistractors").addEventListener("click",()=>{hide("study");show("distractors");});
  $("toRecall").addEventListener("click",()=>{hide("distractors");show("recall");});
  $("score").addEventListener("click",score);
  $("download").addEventListener("click",download);
  $("restart").addEventListener("click",generate);
})();
