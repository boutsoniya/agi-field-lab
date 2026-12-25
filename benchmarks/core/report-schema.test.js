"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const schema=require("./report-schema.js");

function sample(){
 return schema.createReport({
  benchmark:{id:"AGI-FL-CAL-001",version:"0.1.0",capability:"probabilistic_calibration"},
  run:{id:"run-001",seed:42,evaluated_at:"2026-12-25T10:00:00Z",protocol:{bin_count:5}},
  model:{provider:"Local",model_version:"Model A",temperature:0,tool_access:"none"},
  results:{primary_metric:{id:"brier_score",label:"Brier score",value:0.18,direction:"lower_is_better",unit:"score"},metrics:[
   {id:"brier_score",label:"Brier score",value:0.18,direction:"lower_is_better",unit:"score"},
   {id:"threshold_accuracy",label:"Threshold accuracy",value:0.75,direction:"higher_is_better",unit:"fraction"}
  ]},
  outcomes:[{task_id:"Q1",probability:0.8,outcome:1},{task_id:"Q2",probability:0.2,outcome:0}],
  limitations:["Synthetic example."]
 });
}

test("creates a valid versioned report",()=>{const r=sample();assert.deepEqual(schema.validateReport(r),[]);});
test("rejects duplicate outcome identifiers",()=>{const r=sample();r.outcomes[1].task_id="Q1";assert.ok(schema.validateReport(r).some(e=>e.includes("duplicated")));});
test("rejects missing metric direction",()=>{const r=sample();r.results.metrics[1].direction="neutral";assert.ok(schema.validateReport(r).some(e=>e.includes("metrics[1]")));});
test("normalizes canonical reports without changing metric semantics",()=>{const n=schema.normalizeReport(sample());assert.deepEqual(n.errors,[]);assert.equal(n.metric.id,"brier_score");assert.equal(n.metric.direction,"lower_is_better");assert.equal(n.metric.unit,"score");});
