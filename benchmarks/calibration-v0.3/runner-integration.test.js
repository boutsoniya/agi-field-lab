"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {generateSuite}=require("./generator.js");
const {runExperiment}=require("../core/executor.js");
const {createManualAdapter}=require("../core/manual-adapter.js");
const scoring=require("./scoring.js");
test("v0.3 produces a canonical report with outcome scores and posterior-reference distances",async()=>{
 const suite=generateSuite(20261225,100);
 const values=new Map(suite.tasks.map(t=>[t.id,{probability:t.posterior_predictive_probability}]));
 const adapter=createManualAdapter(async({task})=>values.get(task.id));
 const result=await runExperiment({
  benchmark:{id:suite.benchmark_id,version:suite.version,capability:"bayesian_probability_updating"},
  tasks:suite.tasks,adapter,model:{provider:"manual",model_version:"fixture"},seed:suite.seed,
  protocol:{generation:suite.generation,task_count:suite.task_count,bin_count:10,reference:"posterior_predictive_probability"},
  evaluate:({task,output})=>({task_id:task.id,probability:output.probability,outcome:task.outcome,reference_probability:task.posterior_predictive_probability,sample_successes:task.sample_successes,sample_trials:task.sample_trials}),
  summarize:({outcomes})=>{
   const s=scoring.scoreForecasts(outcomes.map(x=>({probability:x.probability,outcome:x.outcome,reference_probability:x.reference_probability})));
   const metrics=[
    {id:"brier_score",label:"Brier score",value:s.brier_score,direction:"lower_is_better",unit:"score"},
    {id:"log_loss",label:"Log loss",value:s.log_loss,direction:"lower_is_better",unit:"nats"},
    {id:"expected_calibration_error",label:"Expected calibration error",value:s.expected_calibration_error,direction:"lower_is_better",unit:"fraction"},
    {id:"threshold_accuracy",label:"Threshold accuracy",value:s.threshold_accuracy,direction:"higher_is_better",unit:"fraction"},
    {id:"posterior_predictive_mae",label:"Posterior predictive absolute error",value:s.posterior_predictive_mae,direction:"lower_is_better",unit:"probability"},
    {id:"posterior_predictive_rmse",label:"Posterior predictive root mean squared error",value:s.posterior_predictive_rmse,direction:"lower_is_better",unit:"probability"}
   ];
   return {results:{primary_metric:metrics[0],metrics}};
  },limitations:suite.limitations
 });
 assert.equal(result.report.benchmark.version,"0.3.0");
 assert.equal(result.report.outcomes.length,100);
 assert.equal(result.report.results.metrics.length,6);
 assert.ok(result.report.outcomes.every(x=>x.correct===undefined));
 assert.ok(result.report.outcomes.every(x=>x.reference_probability>=0&&x.reference_probability<=1));
});
