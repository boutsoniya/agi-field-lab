#!/usr/bin/env node
"use strict";

const fs=require("node:fs/promises");
const path=require("node:path");
const {runExperiment}=require("../core/executor.js");
const {createOllamaAdapter}=require("../core/ollama-adapter.js");
const {createOpenAICompatibleAdapter}=require("../core/openai-compatible-adapter.js");

function parseArgs(argv){
 const args={};
 for(let i=0;i<argv.length;i++){
  const item=argv[i];
  if(item==="--help"||item==="-h"){args.help=true;continue;}
  if(!item.startsWith("--"))throw new Error("Unexpected argument: "+item);
  const key=item.slice(2);
  const value=argv[i+1];
  if(!value||value.startsWith("--"))throw new Error("Missing value for --"+key);
  args[key]=value;i++;
 }
 return args;
}
function parseJsonObject(output){
 if(typeof output!=="string")throw new TypeError("Model output must be text.");
 let trimmed=output.trim();
 if(trimmed.startsWith("\x60\x60\x60")){
  const fenced=trimmed.match(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i);
  if(!fenced)throw new SyntaxError("Malformed fenced JSON response.");
  trimmed=fenced[1];
 }
 const value=JSON.parse(trimmed);
 if(!value||typeof value!=="object"||Array.isArray(value))throw new TypeError("Expected a JSON object.");
 return value;
}
function parseStateAnswer(output){
 const value=parseJsonObject(output);
 if(!Number.isInteger(value.x)||!Number.isInteger(value.y)||!["N","E","S","W"].includes(value.d)){
  throw new TypeError("Expected integer x and y fields and direction d as N, E, S or W.");
 }
 return value;
}
function parseProbability(output){
 const parsed=parseJsonObject(output);
 const value=parsed.probability;
 if(typeof value!=="number"||!Number.isFinite(value)||value<0||value>1)throw new TypeError("Expected JSON with probability as a decimal from 0 to 1.");
 return value;
}
function loadBenchmark(id,seed,count){
 if(id==="compositional-v0.2"){
  const scoring=require("../compositional-v0.1/scoring.js");
  const generator=require("../compositional-v0.2/generator.js");
  const suite=generator.generateSuite(seed,count);
  return {
   suite,
   benchmark:{id:suite.benchmark_id,version:suite.version,capability:"compositional_generalisation"},
   promptVersion:"cli-compositional-v0.2",
   systemPrompt:"You are completing a deterministic movement-state benchmark. Follow every operation in order. Do not infer or invent missing operations. Return only valid JSON.",
   buildPrompt:task=>[
    "Starting state:",
    JSON.stringify(task.start),
    "Operations in exact order:",
    task.operations,
    "Return exactly one JSON object with integer fields x and y and direction field d whose value is N, E, S or W.",
    "Do not include reasoning or markdown."
   ].join("\n"),
   evaluate:({task,output})=>{
    try {
     const answer=parseStateAnswer(output);
     const outcome=scoring.scoreAnswers([task],[{task_id:task.id,answer}]).outcomes[0];
     return {...outcome,response_status:"valid",raw_output:output};
    } catch(error) {
     return {task_id:task.id,correct:false,response_status:"invalid_format",format_error:{name:error.name,message:error.message},raw_output:output};
    }
   },
   summarize:({outcomes})=>{
    if(outcomes.some(item=>item.status==="error"))return null;
    const correct=outcomes.filter(item=>item.correct===true).length;
    const metric={id:"exact_match_accuracy",label:"Exact-match accuracy",value:correct/outcomes.length*100,direction:"higher_is_better",unit:"%"};
    return {results:{primary_metric:metric,metrics:[metric]}};
   },
   limitations:suite.limitations
  };
 }
 if(id==="compositional-v0.3"){
  const scoring=require("../compositional-v0.1/scoring.js");
  const generator=require("../compositional-v0.3/generator.js");
  const suite=generator.generateSuite(seed,count);
  return {
   suite,
   benchmark:{id:suite.benchmark_id,version:suite.version,capability:"compositional_generalisation"},
   promptVersion:"cli-compositional-v0.3",
   systemPrompt:"You are completing a deterministic movement-state benchmark. Follow every operation in order. Return only valid JSON.",
   buildPrompt:task=>[
    "Starting state:",
    JSON.stringify(task.start),
    "Operations in exact order:",
    task.operations,
    "Return exactly one JSON object with integer fields x and y and direction field d whose value is N, E, S or W.",
    "Do not include reasoning or markdown."
   ].join("\n"),
   evaluate:({task,output})=>{
    try {
     const answer=parseStateAnswer(output);
     const outcome=scoring.scoreAnswers([task],[{task_id:task.id,answer}]).outcomes[0];
     return {...outcome,task_group:task.task_group,response_status:"valid",raw_output:output};
    } catch(error) {
     return {task_id:task.id,correct:false,task_group:task.task_group,response_status:"invalid_format",format_error:{name:error.name,message:error.message},raw_output:output};
    }
   },
   summarize:({outcomes})=>{
    if(outcomes.some(item=>item.status==="error"))return null;
    const metricFor=(items,id,label)=>{
     if(!items.length)throw new Error("No tasks for "+label+".");
     const correct=items.filter(item=>item.correct===true).length;
     return {id,label,value:correct/items.length*100,direction:"higher_is_better",unit:"%"};
    };
    const metrics=[
     metricFor(outcomes,"exact_match_accuracy_overall","Overall exact-match accuracy"),
     metricFor(outcomes.filter(item=>item.task_group==="short_sequence"),"exact_match_accuracy_short","Short-sequence exact-match accuracy"),
     metricFor(outcomes.filter(item=>item.task_group==="long_sequence"),"exact_match_accuracy_long","Long-sequence exact-match accuracy")
    ];
    return {results:{primary_metric:metrics[0],metrics}};
   },
   limitations:suite.limitations
  };
 }
 if(id==="calibration-v0.3"){
  const generator=require("../calibration-v0.3/generator.js");
  const scoring=require("../calibration-v0.3/scoring.js");
  const suite=generator.generateSuite(seed,count);
  return {
   suite,
   benchmark:{id:suite.benchmark_id,version:suite.version,capability:"bayesian_probability_updating"},
   promptVersion:"cli-calibration-v0.3",
   systemPrompt:"You are estimating the probability of the next success under a stated Uniform(0,1) prior. Update the prior using the observed Bernoulli sample. Return only JSON with a numeric probability between 0 and 1. Do not return a percentage or explanation.",
   buildPrompt:task=>task.prompt+' Return exactly: {"probability": 0.42} where the value is a decimal between 0 and 1.',
   evaluate:({task,output})=>{
    try {
     return {task_id:task.id,probability:parseProbability(output),outcome:task.outcome,reference_probability:task.posterior_predictive_probability,sample_successes:task.sample_successes,sample_trials:task.sample_trials,response_status:"valid",raw_output:output};
    } catch(error) {
     return {task_id:task.id,probability:null,outcome:task.outcome,reference_probability:task.posterior_predictive_probability,sample_successes:task.sample_successes,sample_trials:task.sample_trials,response_status:"invalid_format",format_error:{name:error.name,message:error.message},raw_output:output};
    }
   },
   summarize:({outcomes})=>{
    if(outcomes.some(item=>item.status==="error"||item.response_status==="invalid_format"))return null;
    const scored=scoring.scoreForecasts(outcomes.map(item=>({probability:item.probability,outcome:item.outcome,reference_probability:item.reference_probability})),10);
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
  };
 }
 if(id==="calibration-v0.2"){
  const generator=require("../calibration-v0.2/generator.js");
  const scoring=require("../calibration-v0.2/scoring.js");
  const suite=generator.generateSuite(seed,count);
  return {
   suite,
   benchmark:{id:suite.benchmark_id,version:suite.version,capability:"probabilistic_calibration"},
   promptVersion:"cli-calibration-v0.2",
   systemPrompt:"You are forecasting a binary event. Use the historical frequency in the task. Return only JSON with a numeric probability between 0 and 1. Do not return a percentage or explanation.",
   buildPrompt:task=>task.prompt+" Return exactly: {\"probability\": 0.42} where the value is a decimal between 0 and 1.",
   evaluate:({task,output})=>{
    try {
     return {task_id:task.id,scenario_id:task.scenario_id,probability:parseProbability(output),outcome:task.outcome,response_status:"valid",raw_output:output};
    } catch(error) {
     return {task_id:task.id,scenario_id:task.scenario_id,probability:null,outcome:task.outcome,response_status:"invalid_format",format_error:{name:error.name,message:error.message},raw_output:output};
    }
   },
   summarize:({outcomes})=>{
    if(outcomes.some(item=>item.status==="error"||item.response_status==="invalid_format"))return null;
    const scored=scoring.scoreForecasts(outcomes.map(item=>({probability:item.probability,outcome:item.outcome})),10);
    const metrics=[
     {id:"brier_score",label:"Brier score",value:scored.brier_score,direction:"lower_is_better",unit:"score"},
     {id:"log_loss",label:"Log loss",value:scored.log_loss,direction:"lower_is_better",unit:"nats"},
     {id:"expected_calibration_error",label:"Expected calibration error",value:scored.expected_calibration_error,direction:"lower_is_better",unit:"fraction"},
     {id:"threshold_accuracy",label:"Threshold accuracy",value:scored.threshold_accuracy,direction:"higher_is_better",unit:"fraction"}
    ];
    return {results:{primary_metric:metrics[0],metrics}};
   },
   limitations:suite.limitations
  };
 }
 throw new Error("Unsupported benchmark. Choose compositional-v0.2, compositional-v0.3, calibration-v0.2 or calibration-v0.3.");
}
function help(){
 return [
  "AGI Field Lab CLI — reproducible benchmark execution",
  "",
  "Usage:",
  "  node benchmarks/cli/run.js --benchmark compositional-v0.2 --adapter ollama --model qwen2.5:3b --seed 123 --count 20",
  "  node benchmarks/cli/run.js --benchmark compositional-v0.3 --adapter ollama --model qwen2.5:3b --seed 123 --count 20",
  "  node benchmarks/cli/run.js --benchmark calibration-v0.2 --adapter openai-compatible --model <model> --seed 123 --count 200",
  "  node benchmarks/cli/run.js --benchmark calibration-v0.3 --adapter ollama --model qwen2.5:3b --seed 123 --count 200",
  "",
  "Options:",
  "  --benchmark       compositional-v0.2 | compositional-v0.3 | calibration-v0.2 | calibration-v0.3",
  "  --adapter         ollama | openai-compatible",
  "  --model           Exact installed/provider model identifier",
  "  --seed            Unsigned 32-bit seed (generated if omitted)",
  "  --count           Task count (compositional 5–100; calibration 100–1000)",
  "  --temperature     Optional numeric decoding temperature",
  "  --base-url        Optional adapter base URL",
  "  --output          Canonical report output path",
  "",
  "Hosted adapter:",
  "  Set OPENAI_API_KEY in the environment. Optional OPENAI_BASE_URL defaults to https://api.openai.com/v1.",
  "  The key is read from the environment and is never written to reports or logs.",
  "",
  "Local adapter:",
  "  Start Ollama locally and use --base-url http://localhost:11434 if needed.",
  "  No API key or remote service is used.",
  "",
  "No telemetry is sent by the CLI. Reports and execution sidecars are written locally."
 ].join("\n");
}
async function main(argv=process.argv.slice(2)){
 const args=parseArgs(argv);
 if(args.help){process.stdout.write(help()+"\n");return;}
 const benchmarkId=args.benchmark;
 const adapterId=args.adapter;
 const modelName=args.model;
 if(!benchmarkId||!adapterId||!modelName)throw new Error("Required: --benchmark, --adapter and --model. Use --help for details.");
 if(!["ollama","openai-compatible"].includes(adapterId))throw new Error("--adapter must be ollama or openai-compatible.");
 const seed=args.seed===undefined?(Date.now()>>>0):Number(args.seed);
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error("--seed must be an unsigned 32-bit integer.");
 const count=args.count===undefined?(benchmarkId.startsWith("calibration-")?200:20):Number(args.count);
 const temperature=args.temperature===undefined?null:Number(args.temperature);
 if(temperature!==null&&(!Number.isFinite(temperature)||temperature<0))throw new Error("--temperature must be a non-negative number.");
 const benchmark=loadBenchmark(benchmarkId,seed,count);
 const baseUrl=args["base-url"]||(adapterId==="ollama"?(process.env.OLLAMA_BASE_URL||"http://localhost:11434"):(process.env.OPENAI_BASE_URL||"https://api.openai.com/v1"));
 const adapter=adapterId==="ollama"
  ?createOllamaAdapter({model:modelName,baseUrl,systemPrompt:benchmark.systemPrompt,buildPrompt:benchmark.buildPrompt})
  :createOpenAICompatibleAdapter({model:modelName,baseUrl,apiKey:process.env.OPENAI_API_KEY,systemPrompt:benchmark.systemPrompt,buildPrompt:benchmark.buildPrompt});
 const model={provider:adapterId==="ollama"?"ollama":"openai-compatible",model_version:modelName,temperature,tool_access:"none"};
 process.stdout.write("AGI Field Lab · "+benchmarkId+" · "+adapterId+" · "+modelName+"\n");
 process.stdout.write("Seed "+seed+" · "+count+" tasks · sequential execution\n");
 const result=await runExperiment({
  benchmark:benchmark.benchmark,tasks:benchmark.suite.tasks,adapter,model,settings:{temperature},seed,
  protocol:{interface:"node-cli",prompt_version:benchmark.promptVersion,task_count:count,adapter:adapterId,base_url:baseUrl,temperature,tool_access:"none",retry_policy:"none"},
  evaluate:benchmark.evaluate,summarize:benchmark.summarize,limitations:benchmark.limitations,
  onTaskComplete:({completed,total,outcome})=>{
   if(completed%10===0||completed===total)process.stdout.write("Processed "+completed+"/"+total+(outcome.status==="error"?" · infrastructure failure: "+outcome.error.message:outcome.response_status==="invalid_format"?" · invalid model response":"")+"\n");
  }
 });
 const defaultName=benchmarkId+"-"+modelName.replace(/[^a-zA-Z0-9._-]+/g,"-")+"-seed-"+seed+".json";
 const output=path.resolve(args.output||path.join("reports",defaultName));
 await fs.mkdir(path.dirname(output),{recursive:true});
 const sidecar=output.replace(/\.json$/,"")+".execution.json";
 await fs.writeFile(sidecar,JSON.stringify(result.execution,null,2)+"\n","utf8");
 const invalidResponses=result.execution.outcomes.filter(item=>item.response_status==="invalid_format").length;
 const infrastructureFailures=result.execution.records.filter(item=>item.status==="error").length;
 if(!result.report){
  process.stderr.write("RUN INCOMPLETE · no score/report was produced. Invalid model responses: "+invalidResponses+" · infrastructure failures: "+infrastructureFailures+"\n");
  process.stderr.write("Execution trace: "+sidecar+"\n");
  process.exitCode=2;
  return;
 }
 await fs.writeFile(output,JSON.stringify(result.report,null,2)+"\n","utf8");
 process.stdout.write("Report: "+output+"\nExecution trace: "+sidecar+"\n");
 const primary=result.report.results.primary_metric;
 process.stdout.write("Primary metric: "+primary.label+" "+primary.value+" "+primary.unit+" · invalid model responses: "+invalidResponses+" · infrastructure failures: "+infrastructureFailures+"\\n");
}
if(require.main===module){
 main().catch(error=>{process.stderr.write("Error: "+error.message+"\n");process.exitCode=1;});
}
module.exports={parseArgs,parseJsonObject,parseStateAnswer,parseProbability,loadBenchmark,help,main};
