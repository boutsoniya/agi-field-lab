"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const scoring=require("../compositional-v0.1/scoring.js");
const {generateSuite}=require("./generator.js");
const {runExperiment}=require("../core/executor.js");
const {createManualAdapter}=require("../core/manual-adapter.js");

test("v0.3 emits separate overall, short and long accuracy metrics",async()=>{
 const suite=generateSuite(12345,20);
 const adapter=createManualAdapter(async({task})=>({...task.expected}));
 const result=await runExperiment({
  benchmark:{id:suite.benchmark_id,version:suite.version,capability:"compositional_generalisation"},
  tasks:suite.tasks,adapter,model:{provider:"manual",model_version:"fixture"},seed:suite.seed,
  protocol:{generation:suite.generation,task_count:suite.task_count},
  evaluate:({task,output})=>({...scoring.scoreAnswers([task],[{task_id:task.id,answer:output}]).outcomes[0],task_group:task.task_group}),
  summarize:({outcomes})=>{
   const metricFor=(items,id,label)=>{
    const completed=items.filter(item=>item.status!=="error");
    const correct=completed.filter(item=>item.correct===true).length;
    return {id,label,value:correct/completed.length*100,direction:"higher_is_better",unit:"%"};
   };
   const metrics=[
    metricFor(outcomes,"exact_match_accuracy_overall","Overall exact-match accuracy"),
    metricFor(outcomes.filter(item=>item.task_group==="short_sequence"),"exact_match_accuracy_short","Short-sequence exact-match accuracy"),
    metricFor(outcomes.filter(item=>item.task_group==="long_sequence"),"exact_match_accuracy_long","Long-sequence exact-match accuracy")
   ];
   return {results:{primary_metric:metrics[0],metrics}};
  },
  limitations:suite.limitations
 });
 assert.equal(result.report.outcomes.length,20);
 assert.deepEqual(result.report.results.metrics.map(item=>item.id),["exact_match_accuracy_overall","exact_match_accuracy_short","exact_match_accuracy_long"]);
 assert.ok(result.report.results.metrics.every(item=>item.value===100));
});
