"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const {generateSuite}=require("./generator.js");
test("same seed reproduces the full latent process, observations and outcomes",()=>assert.deepEqual(generateSuite(73,200),generateSuite(73,200)));
test("each task hides its latent rate in the prompt and records a valid posterior predictive reference",()=>{
 const suite=generateSuite(2026,200);
 assert.equal(suite.tasks.length,200);
 for(const task of suite.tasks){
  assert.ok(task.hidden_rate>=0&&task.hidden_rate<1);
  assert.ok(task.sample_trials>=2&&task.sample_trials<=8);
  assert.ok(task.sample_successes>=0&&task.sample_successes<=task.sample_trials);
  assert.equal(task.posterior_predictive_probability,(task.sample_successes+1)/(task.sample_trials+2));
  assert.ok(!task.prompt.includes(String(task.hidden_rate)));
  assert.ok(!/hidden_rate|outcome|posterior_predictive_probability/.test(task.prompt));
 }
});
test("the disclosed prior and sample are present in every prompt",()=>{
 const suite=generateSuite(9,100);
 assert.ok(suite.tasks.every(t=>t.prompt.includes("Uniform(0, 1)")&&t.prompt.includes(t.sample_successes+" successes in "+t.sample_trials+" independent trials")));
});
test("future outcomes are binary and task identifiers are unique",()=>{
 const tasks=generateSuite(4,500).tasks;
 assert.equal(new Set(tasks.map(t=>t.id)).size,500);
 assert.ok(tasks.every(t=>[0,1].includes(t.outcome)));
});
test("seed and count validation is strict",()=>{
 assert.throws(()=>generateSuite(-1,100),/seed/);
 assert.throws(()=>generateSuite(1,99),/100 to 1000/);
 assert.throws(()=>generateSuite(1,1001),/100 to 1000/);
});

test("browser and generated task instructions use the same 0-to-100 forecast scale",()=>{
 const suite=generateSuite(20261225,100);
 assert.ok(suite.tasks.every(task=>!task.prompt.includes("Return a probability from 0 to 1")));
 const html=fs.readFileSync(require.resolve("./index.html"),"utf8");
 assert.match(html,/Enter a probability from 0 to 100/);
 const runner=fs.readFileSync(require.resolve("./runner.js"),"utf8");
 assert.match(runner,/Forecast \\(0 to 100\\)/);
 assert.match(runner,/min="0" max="100"/);
});
