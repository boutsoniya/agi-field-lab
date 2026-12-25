"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {parseArgs,parseJsonObject,parseProbability,loadBenchmark}=require("./run.js");

test("CLI parses options and help",()=>{
 assert.deepEqual(parseArgs(["--benchmark","calibration-v0.2","--seed","42","--help"]),{benchmark:"calibration-v0.2",seed:"42",help:true});
});
test("CLI parses JSON objects and fenced JSON",()=>{
 assert.deepEqual(parseJsonObject('{"x":2,"y":3,"d":"N"}'),{x:2,y:3,d:"N"});
 assert.deepEqual(parseJsonObject('```json\n{"probability":0.4}\n```'),{probability:0.4});
});
test("calibration parser accepts only decimal probability values",()=>{
 assert.equal(parseProbability('{"probability":0.72}'),0.72);
 assert.throws(()=>parseProbability('{"probability":72}'),/decimal from 0 to 1/);
 assert.throws(()=>parseProbability('{"probability":"0.5"}'),/decimal from 0 to 1/);
});
test("CLI benchmark registry loads reproducible benchmark contracts",()=>{
 const comp=loadBenchmark("compositional-v0.2",7,5);
 assert.equal(comp.benchmark.version,"0.2.0");
 assert.equal(comp.suite.tasks.length,5);
 const comp3=loadBenchmark("compositional-v0.3",7,10);\n assert.equal(comp3.benchmark.version,"0.3.0");\n assert.equal(comp3.suite.tasks.length,10);\n const cal=loadBenchmark("calibration-v0.2",7,100);
 assert.equal(cal.benchmark.version,"0.2.0");
 assert.equal(cal.suite.tasks.length,100);
 assert.throws(()=>loadBenchmark("unknown",7,5),/Unsupported benchmark/);
});
