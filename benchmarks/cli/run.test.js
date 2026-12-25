"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {parseArgs,parseJsonObject,parseStateAnswer,parseProbability,loadBenchmark}=require("./run.js");
const {runExperiment}=require("../core/executor.js");

test("CLI parses options and help",()=>{
 assert.deepEqual(parseArgs(["--benchmark","calibration-v0.2","--seed","42","--help"]),{benchmark:"calibration-v0.2",seed:"42",help:true});
});
test("CLI parses JSON objects and fenced JSON",()=>{
 assert.deepEqual(parseJsonObject('{"x":2,"y":3,"d":"N"}'),{x:2,y:3,d:"N"});
 assert.deepEqual(parseJsonObject('\x60\x60\x60json\n{"probability":0.4}\n\x60\x60\x60'),{probability:0.4});
});
test("compositional response parser validates the required answer schema",()=>{
 assert.deepEqual(parseStateAnswer('{"x":1,"y":2,"d":"N"}'),{x:1,y:2,d:"N"});
 assert.throws(()=>parseStateAnswer('{"x":"1","y":2,"d":"N"}'),/integer x and y/);
 assert.throws(()=>parseStateAnswer('{"x":1,"y":2,"d":"UP"}'),/integer x and y/);
});
test("JSON parser rejects preamble and trailing prose around an object",()=>{
 assert.throws(()=>parseJsonObject('Here is the answer: {"x":1,"y":2,"d":"N"}'),/JSON/);
 assert.throws(()=>parseJsonObject('{"x":1,"y":2,"d":"N"} trailing text'),/JSON/);
});
test("calibration parser accepts only decimal probability values",()=>{
 assert.equal(parseProbability('{"probability":0.72}'),0.72);
 assert.throws(()=>parseProbability('{"probability":72}'),/decimal from 0 to 1/);
 assert.throws(()=>parseProbability('{"probability":"0.5"}'),/decimal from 0 to 1/);
});
test("CLI benchmark registry loads reproducible benchmark contracts",()=>{
 const comp=loadBenchmark("compositional-v0.2",7,20);
 assert.equal(comp.benchmark.version,"0.2.0");
 assert.equal(comp.suite.tasks.length,20);
 const comp3=loadBenchmark("compositional-v0.3",7,20);
 assert.equal(comp3.benchmark.version,"0.3.0");
 assert.equal(comp3.suite.tasks.length,20);
 const cal=loadBenchmark("calibration-v0.2",7,100);
 assert.equal(cal.benchmark.version,"0.2.0");
 assert.equal(cal.suite.tasks.length,100);
 const cal3=loadBenchmark("calibration-v0.3",7,100);\n assert.equal(cal3.benchmark.version,"0.3.0");\n assert.equal(cal3.suite.tasks.length,100);\n assert.throws(()=>loadBenchmark("unknown",7,20),/Unsupported benchmark/);
});
test("one correct answer out of twenty scores 5 percent; malformed replies remain in denominator",async()=>{
 const benchmark=loadBenchmark("compositional-v0.2",123,20);
 let index=0;
 const adapter={id:"fake-model",async run({task}){
  index++;
  return {output:index===1?JSON.stringify(task.expected):"unreadable response",metadata:{fixture:true}};
 }};
 const result=await runExperiment({
  benchmark:benchmark.benchmark,tasks:benchmark.suite.tasks,adapter,
  model:{provider:"test",model_version:"fake-1"},seed:123,
  evaluate:benchmark.evaluate,summarize:benchmark.summarize,limitations:benchmark.limitations
 });
 assert.equal(result.report.results.primary_metric.value,5);
 assert.equal(result.report.outcomes.length,20);
 assert.equal(result.report.outcomes.filter(item=>item.response_status==="invalid_format").length,19);
 assert.ok(result.report.outcomes.filter(item=>item.response_status==="invalid_format").every(item=>item.correct===false&&item.raw_output==="unreadable response"));
 assert.equal(result.execution.records.filter(item=>item.status==="completed").length,20);
 assert.equal(result.execution.records.filter(item=>item.output==="unreadable response").length,19);
});
test("infrastructure failures preserve the trace and suppress the score",async()=>{
 const benchmark=loadBenchmark("compositional-v0.2",123,20);
 let index=0;
 const adapter={id:"failing-fixture",async run({task}){
  index++;
  if(index===4)throw new Error("fixture network failure");
  return {output:JSON.stringify(task.expected)};
 }};
 const result=await runExperiment({
  benchmark:benchmark.benchmark,tasks:benchmark.suite.tasks,adapter,
  model:{provider:"test",model_version:"fixture"},seed:123,
  evaluate:benchmark.evaluate,summarize:benchmark.summarize,limitations:benchmark.limitations
 });
 assert.equal(result.report,null);
 assert.equal(result.execution.records.filter(item=>item.status==="error").length,1);
 assert.equal(result.execution.outcomes.length,20);
});
test("calibration does not produce a score when any forecast response is malformed",async()=>{
 const benchmark=loadBenchmark("calibration-v0.2",123,100);
 let index=0;
 const adapter={id:"calibration-fixture",async run(){
  index++;
  return {output:index===1?"unreadable response":'{"probability":0.4}'};
 }};
 const result=await runExperiment({
  benchmark:benchmark.benchmark,tasks:benchmark.suite.tasks,adapter,
  model:{provider:"test",model_version:"fixture"},seed:123,
  evaluate:benchmark.evaluate,summarize:benchmark.summarize,limitations:benchmark.limitations
 });
 assert.equal(result.report,null);
 assert.equal(result.execution.outcomes.filter(item=>item.response_status==="invalid_format").length,1);
 assert.equal(result.execution.outcomes[0].raw_output,"unreadable response");
});

test("calibration v0.3 parses forecasts and retains the Bayesian reference",()=>{
 const benchmark=loadBenchmark("calibration-v0.3",77,100);
 const task=benchmark.suite.tasks[0];
 const outcome=benchmark.evaluate({task,output:'{"probability":0.67}'});
 assert.equal(outcome.response_status,"valid");
 assert.equal(outcome.reference_probability,(task.sample_successes+1)/(task.sample_trials+2));
 assert.equal(outcome.raw_output,'{"probability":0.67}');
 const invalid=benchmark.evaluate({task,output:"The answer is 67%"});
 assert.equal(invalid.response_status,"invalid_format");
 assert.equal(invalid.raw_output,"The answer is 67%");
});
test("calibration v0.3 suppresses aggregate scores on malformed replies",async()=>{
 const benchmark=loadBenchmark("calibration-v0.3",91,100);
 let index=0;
 const adapter={id:"calibration-v03-fixture",async run(){
  index++;
  return {output:index===1?"invalid":'{"probability":0.5}'};
 }};
 const result=await runExperiment({
  benchmark:benchmark.benchmark,tasks:benchmark.suite.tasks,adapter,
  model:{provider:"test",model_version:"fixture"},seed:91,
  evaluate:benchmark.evaluate,summarize:benchmark.summarize,limitations:benchmark.limitations
 });
 assert.equal(result.report,null);
 assert.equal(result.execution.outcomes.filter(x=>x.response_status==="invalid_format").length,1);
 assert.equal(result.execution.outcomes[0].raw_output,"invalid");
});
