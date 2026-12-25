"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {generateSuite}=require("./generator.js");

test("same seed and count reproduce identical Bernoulli outcomes and task order",()=>{
 const a=generateSuite(123456,200),b=generateSuite(123456,200);
 assert.deepEqual(a,b);
});
test("different seeds change the generated outcomes",()=>{
 const a=generateSuite(123456,200),b=generateSuite(123457,200);
 assert.notDeepEqual(a.tasks.map(x=>x.outcome),b.tasks.map(x=>x.outcome));
});
test("tasks span all nine base-rate strata and have unique IDs",()=>{
 const suite=generateSuite(7,200);
 assert.equal(new Set(suite.tasks.map(x=>x.id)).size,200);
 assert.equal(new Set(suite.tasks.map(x=>x.scenario_id)).size,9);
 assert.ok(suite.tasks.every(x=>[0,1].includes(x.outcome)));
 assert.ok(suite.tasks.every(x=>!Object.hasOwn(x,"rate")));
});
test("generator validates seed and sample size",()=>{
 assert.throws(()=>generateSuite(-1,200),/seed/);
 assert.throws(()=>generateSuite(1,99),/100 to 1000/);
 assert.throws(()=>generateSuite(1,1001),/100 to 1000/);
});
test("each stratum receives a balanced number of trials",()=>{
 const suite=generateSuite(42,200);
 const counts=new Map();
 for(const task of suite.tasks)counts.set(task.scenario_id,(counts.get(task.scenario_id)||0)+1);
 const values=[...counts.values()];
 assert.equal(values.length,9);
 assert.ok(Math.max(...values)-Math.min(...values)<=1);
});
