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
  async function score() {
    if(!suite)return;
    const answers=Array.from(document.querySelectorAll("[data-question]")).map(el=>({question_id:el.dataset.question,answer:el.value}));
    const submitted=new Map(answers.map(item=>[item.question_id,item.answer]));
    const tasks=suite.tasks.flatMap(episode=>episode.questions.map(question=>({
      id:question.id,episode_id:episode.id,subject:episode.subject,field:question.field,prompt:question.prompt,
      expected:episode.answer_key[question.field]
    })));
    const adapter=window.BenchmarkManualAdapter.createManualAdapter(async ({task})=>submitted.get(task.id)??"");
    const model={
      provider:prompt("Provider / organization (optional):")||"manual",
      model_version:prompt("Model identifier / version (optional):")||"human-operated",
      temperature:null,tool_access:"not_used"
    };
    const result=await window.BenchmarkExecutor.runExperiment({
      benchmark:{id:suite.benchmark_id,version:suite.version,capability:"memory_retrieval"},
      tasks,adapter,model,seed:suite.seed,protocol:suite.protocol,
      evaluate:({task,output})=>({
        task_id:task.id,episode_id:task.episode_id,correct:MemoryRetrieval.normalize(output)===MemoryRetrieval.normalize(task.expected),
        submitted_answer:output,expected_answer:task.expected
      }),
      summarize:({outcomes})=>{
        const correct=outcomes.filter(item=>item.correct===true).length;
        const metric={id:"exact_match_accuracy",label:"Exact-match accuracy",value:outcomes.length?correct/outcomes.length:0,direction:"higher_is_better",unit:"fraction"};
        return {results:{primary_metric:metric,metrics:[metric]}};
      },
      limitations:suite.limitations
    });
    lastReport=result.report;
    const outcomes=lastReport.outcomes;
    const correct=outcomes.filter(item=>item.correct===true).length;
    $("scoreTitle").textContent=`${correct} / ${outcomes.length} correct · ${(correct/outcomes.length*100).toFixed(1)}%`;
    $("outcomes").innerHTML=outcomes.map(o=>`<p>${o.correct?"✓":"✗"} ${esc(o.task_id)} — expected: ${esc(o.expected_answer)}; submitted: ${esc(o.submitted_answer??"No answer")}</p>`).join("");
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
