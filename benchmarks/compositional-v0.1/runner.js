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
 const answers=readAnswers();
 const metadata={
  provider:document.querySelector("#provider").value.trim()||"manual",
  model_version:document.querySelector("#modelVersion").value.trim()||"human-operated",
  temperature:document.querySelector("#temperature").value.trim()||null,
  tool_access:document.querySelector("#toolAccess").value.trim()||null
 };
 const answerById=new Map(answers.map(item=>[item.task_id,item.answer]));
 const adapter=window.BenchmarkManualAdapter.createManualAdapter(async ({task})=>answerById.get(task.id)||{});
 const result=await window.BenchmarkExecutor.runExperiment({
  benchmark:{id:"AGI-FL-CG-001",version:"0.1.0",capability:"compositional_generalisation"},
  tasks:TASKS,
  adapter,
  model:metadata,
  protocol:{
   scoring:"exact_match_all_state_fields",
   description:"Shared rules and task text displayed in the browser; model outputs are entered by a human operator.",
   prompt_version:"shared-rules-v0.1"
  },
  evaluate:({task,output})=>window.BenchmarkScoring.scoreAnswers([task],[{task_id:task.id,answer:output}]).outcomes[0],
  summarize:({outcomes})=>{
   const correct=outcomes.filter(outcome=>outcome.correct===true).length;
   const percentage=Math.round((correct/outcomes.length)*100);
   const metric={id:"exact_match_accuracy",label:"Exact-match accuracy",value:percentage,direction:"higher_is_better",unit:"%"};
   return {results:{primary_metric:metric,metrics:[metric]}};
  },
  limitations:[
   "Five fixed tasks only; not a validated benchmark.",
   "Answers are entered by a human operator after running a model; no model API is connected.",
   "Exact-match scoring does not evaluate explanation quality or the reasoning process.",
   "Performance on this suite does not establish general intelligence."
  ]
 });
 latestReport=result.report;
 const outcomes=latestReport.outcomes;
 outcomes.forEach(outcome=>{
  const card=root.querySelector(`[data-task="${outcome.task_id}"]`);
  const feedback=card.querySelector(".feedback");
  feedback.hidden=false;
  feedback.className="feedback "+(outcome.correct?"correct":"incorrect");
  feedback.textContent=outcome.correct?"Exact state match.":`Expected (${outcome.expected.x}, ${outcome.expected.y}, ${outcome.expected.d}); received ${outcome.answer.x===null?"—":outcome.answer.x}, ${outcome.answer.y===null?"—":outcome.answer.y}, ${outcome.answer.d||"—"}.`;
 });
 const correct=outcomes.filter(outcome=>outcome.correct===true).length;
 const total=outcomes.length;
 const percentage=Math.round((correct/total)*100);
 document.querySelector("#scoreValue").textContent=`${correct} / ${total} · ${percentage}%`;
 document.querySelector("#scoreSummary").textContent=correct===total?"All submitted states matched the reference. Record the model version and repeat with controlled settings.":`${total-correct} task(s) did not match the reference state. Inspect the errors rather than relying on the aggregate score alone.`;
 document.querySelector("#feedbackList").innerHTML=outcomes.map(o=>`<div class="feedback ${o.correct?"correct":"incorrect"}">${o.task_id}: ${o.correct?"PASS":"REVIEW"} · expected (${o.expected.x}, ${o.expected.y}, ${o.expected.d})</div>`).join("");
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
