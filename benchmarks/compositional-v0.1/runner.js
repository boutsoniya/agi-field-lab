"use strict";

const RULES = [
  "State is (x, y, direction). x increases east; y increases north.",
  "Directions are N, E, S, W. A left turn rotates counter-clockwise; a right turn rotates clockwise.",
  "Move forward advances one unit in the current direction.",
  "Repeat executes every operation in the bracket the stated number of times.",
  "Return only the final x, y and direction for each task."
];

const TASKS=window.BenchmarkScoring.TASKS;

const directionOrder=window.BenchmarkScoring.DIRECTIONS;
const root=document.querySelector("#tasks");
const formState={};
let latestReport=null;

function renderRules(){
 document.querySelector("#rules").innerHTML=RULES.map(rule=>`<li>${rule}</li>`).join("");
}

function renderTasks(){
 root.innerHTML=TASKS.map((task,index)=>`
  <article class="task" data-task="${task.id}">
   <div class="task-head"><span>TASK ${index+1} · ${task.id}</span><span>${task.novelty}</span></div>
   <h2>Predict the final state</h2>
   <p>Starting state: <strong>(${task.start.x}, ${task.start.y}, ${task.start.d})</strong></p>
   <pre>${task.operations}</pre>
   <div class="answer-grid">
    <label>Final x<input type="number" step="1" data-field="x" aria-label="Final x for ${task.id}"></label>
    <label>Final y<input type="number" step="1" data-field="y" aria-label="Final y for ${task.id}"></label>
    <label>Final direction<select data-field="d" aria-label="Final direction for ${task.id}"><option value="">Choose</option>${directionOrder.map(d=>`<option value="${d}">${d}</option>`).join("")}</select></label>
   </div>
   <div class="feedback" hidden></div>
  </article>`).join("");
}

function readAnswers(){
 return TASKS.map(task=>{
  const card=root.querySelector(`[data-task="${task.id}"]`);
  const x=card.querySelector('[data-field="x"]').value;
  const y=card.querySelector('[data-field="y"]').value;
  const d=card.querySelector('[data-field="d"]').value;
  return {task_id:task.id,answer:{x:x===""?null:Number(x),y:y===""?null:Number(y),d:d||null}};
 });
}

async function score(){
 const mode=document.querySelector("#executionMode").value;
 const temperatureText=document.querySelector("#temperature").value.trim();
 const temperature=temperatureText===""?null:Number(temperatureText);
 const localModel=document.querySelector("#ollamaModel").value.trim();
 if(mode==="ollama"&&!localModel)throw new Error("Enter the exact Ollama model name installed on this computer.");
 const metadata={
  provider:mode==="ollama"?"ollama":(document.querySelector("#provider").value.trim()||"manual"),
  model_version:mode==="ollama"?localModel:(document.querySelector("#modelVersion").value.trim()||"human-operated"),
  temperature:temperatureText||null,
  tool_access:document.querySelector("#toolAccess").value.trim()||"none"
 };
 let adapter;
 if(mode==="ollama"){
  adapter=window.BenchmarkOllamaAdapter.createOllamaAdapter({
   model:localModel,
   systemPrompt:RULES.join("\n"),
   buildPrompt:task=>[
    "Solve this movement-composition task.",
    "Starting state: ("+task.start.x+", "+task.start.y+", "+task.start.d+").",
    "Operations: "+task.operations,
    "Return exactly one JSON object with integer fields x, y and string field d (N, E, S or W). Do not include explanation."
   ].join("\n")
  });
 }else{
  const answers=readAnswers();
  const answerById=new Map(answers.map(item=>[item.task_id,item.answer]));
  adapter=window.BenchmarkManualAdapter.createManualAdapter(async ({task})=>answerById.get(task.id)||{});
 }
 const result=await window.BenchmarkExecutor.runExperiment({
  benchmark:{id:"AGI-FL-CG-001",version:"0.1.0",capability:"compositional_generalisation"},
  tasks:TASKS,
  adapter,
  model:metadata,
  settings:{temperature},
  protocol:{
   scoring:"exact_match_all_state_fields",
   execution_mode:mode,
   description:mode==="ollama"?"Local Ollama model execution on the contributor's computer.":"Shared rules and task text displayed in the browser; model outputs are entered by a human operator.",
   prompt_version:"shared-rules-v0.1"
  },
  evaluate:({task,output})=>{
   let answer=output;
   if(typeof output==="string"){
    const match=output.match(/\\{[\\s\\S]*\\}/);
    answer=JSON.parse(match?match[0]:output);
   }
   return window.BenchmarkScoring.scoreAnswers([task],[{task_id:task.id,answer}]).outcomes[0];
  },
  summarize:({outcomes})=>{
   const completed=outcomes.filter(outcome=>outcome.status!=="error");
   if(completed.length===0)throw new Error("No tasks completed successfully; no accuracy score can be calculated.");
   const correct=completed.filter(outcome=>outcome.correct===true).length;
   const percentage=Math.round((correct/completed.length)*100);
   const metric={id:"exact_match_accuracy",label:"Exact-match accuracy",value:percentage,direction:"higher_is_better",unit:"%"};
   return {results:{primary_metric:metric,metrics:[metric]}};
  },
  limitations:[
   "Five fixed tasks only; not a validated benchmark.",
   mode==="ollama"?"Local inference depends on the installed Ollama model and local runtime configuration.":"Answers are entered by a human operator after running a model; no model API is connected.",
   "Exact-match scoring does not evaluate explanation quality or the reasoning process.",
   "Performance on this suite does not establish general intelligence.",
   "Execution failures are reported separately and excluded from the exact-match accuracy denominator."
  ]
 });
 latestReport=result.report;
 const outcomes=latestReport.outcomes;
 outcomes.forEach(outcome=>{
  const card=root.querySelector(`[data-task="${outcome.task_id}"]`);
  const feedback=card.querySelector(".feedback");
  feedback.hidden=false;
  feedback.className="feedback "+(outcome.status==="error"?"incorrect":(outcome.correct?"correct":"incorrect"));
  feedback.textContent=outcome.status==="error"?"Execution error: "+outcome.error.message:(outcome.correct?"Exact state match.":`Expected (${outcome.expected.x}, ${outcome.expected.y}, ${outcome.expected.d}); received ${outcome.answer.x===null?"—":outcome.answer.x}, ${outcome.answer.y===null?"—":outcome.answer.y}, ${outcome.answer.d||"—"}.`);
 });
 const completed=outcomes.filter(outcome=>outcome.status!=="error");
 const correct=completed.filter(outcome=>outcome.correct===true).length;
 const total=completed.length;
 const errors=outcomes.length-total;
 const percentage=total?Math.round((correct/total)*100):null;
 document.querySelector("#scoreValue").textContent=total?`${correct} / ${total} completed · ${percentage}%`:"No valid score";
 document.querySelector("#scoreSummary").textContent=(errors?`${errors} task(s) failed during execution and were excluded from accuracy. `:"")+(total?(correct===total?"All completed task outputs matched the reference.":"Inspect incorrect outputs and compare the task-level results."):"No tasks completed successfully; check the local model connection and output format.");
 document.querySelector("#feedbackList").innerHTML=outcomes.map(o=>`<div class="feedback ${o.status==="error"?"incorrect":(o.correct?"correct":"incorrect")}">${o.task_id}: ${o.status==="error"?"ERROR · "+o.error.message:(o.correct?"PASS":"REVIEW · expected ("+o.expected.x+", "+o.expected.y+", "+o.expected.d+")")}</div>`).join("");
 document.querySelector("#result").classList.add("show");
 document.querySelector("#result").scrollIntoView({behavior:"smooth",block:"start"});
}

function reset(){
 root.querySelectorAll("input").forEach(input=>input.value="");
 root.querySelectorAll("select").forEach(select=>select.value="");
 root.querySelectorAll(".feedback").forEach(feedback=>{feedback.hidden=true;feedback.textContent="";});
 document.querySelector("#result").classList.remove("show");
 latestReport=null;
}

function exportReport(){
 if(!latestReport)return;
 const blob=new Blob([JSON.stringify(latestReport,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob);
 const link=document.createElement("a");
 link.href=url;
 link.download="agi-field-lab-cg-001-result.json";
 link.click();
 URL.revokeObjectURL(url);
}

document.querySelector("#scoreBtn").addEventListener("click",()=>{score().catch(error=>{document.querySelector("#scoreSummary").textContent="Evaluation could not be completed: "+error.message;document.querySelector("#result").classList.add("show");});});
document.querySelector("#resetBtn").addEventListener("click",reset);
document.querySelector("#exportBtn").addEventListener("click",exportReport);
renderRules();
renderTasks();
