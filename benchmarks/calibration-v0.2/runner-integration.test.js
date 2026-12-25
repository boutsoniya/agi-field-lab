"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {generateSuite}=require("./generator.js");
const {runExperiment}=require("../core/executor.js");
const {createManualAdapter}=require("../core/manual-adapter.js");
const CalibrationScoring=require("./scoring.js");

test("seeded calibration experiment emits separate canonical metrics and task outcomes",async()=>{
 const suite=generateSuite(20261225,100);
 const forecasts=new Map(suite.tasks.map(task=>[task.id,{probability:0.5,outcome:task.outcome}]));
 const adapter=createManualAdapter(async({task})=>forecasts.get(task.id));
 const result=await runExperiment({
  benchmark:{id:suite.benchmark_id,version:suite.version,capability:"probabilistic_calibration"},
  tasks:suite.tasks,adapter,model:{provider:"manual",model_version:"fixture"},
  seed:suite.seed,protocol:{generation:suite.generation,task_count:suite.task_count,bin_count:10},
  evaluate:({task,output})=>({task_id:task.id,scenario_id:task.scenario_id,probability:output.probability,outcome:output.outcome}),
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
 assert.equal(result.report.schema_version,"1.0.0");
 assert.equal(result.report.benchmark.version,"0.2.0");
 assert.equal(result.report.outcomes.length,100);
 assert.equal(result.report.results.metrics.length,4);
 assert.ok(result.report.outcomes.every(item=>[0,1].includes(item.outcome)));
 assert.ok(result.report.outcomes.every(item=>typeof item.correct==="undefined"));
});
