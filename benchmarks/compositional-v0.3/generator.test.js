"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const scoring=require("../compositional-v0.1/scoring.js");
const {generateSuite,hasAdjacentInverseTurns}=require("./generator.js");

test("same seed reproduces short and long compositional tasks",()=>{
 const suite=generateSuite(1234,20);
 assert.deepEqual(suite,generateSuite(1234,20));
});
test("generator creates balanced short and long sequence groups",()=>{
 const suite=generateSuite(2026,40);
 const short=suite.tasks.filter(task=>task.task_group==="short_sequence");
 const long=suite.tasks.filter(task=>task.task_group==="long_sequence");
 assert.equal(short.length,20);
 assert.equal(long.length,20);
 assert.ok(short.every(task=>task.operation_count>=4&&task.operation_count<=5));
 assert.ok(long.every(task=>task.operation_count>=6&&task.operation_count<=8));
});
test("no task contains an adjacent inverse turn pair and no held-out split is claimed",()=>{
 const suite=generateSuite(98765,100);
 assert.ok(suite.tasks.every(task=>!hasAdjacentInverseTurns(task.operations.split("; "))));
 assert.ok(suite.tasks.every(task=>task.split==="generated_evaluation"));
 assert.equal(suite.generation.evaluation_split,"generated evaluation tasks; no training or example split is defined");
});
test("all task IDs are unique and reference answers match the simulator",()=>{
 const suite=generateSuite(55,50);
 assert.equal(new Set(suite.tasks.map(task=>task.id)).size,50);
 for(const task of suite.tasks)assert.deepEqual(task.expected,scoring.simulateTask(task));
});
test("generator validates seed and task count",()=>{
 assert.throws(()=>generateSuite(-1,20),/seed/);
 assert.throws(()=>generateSuite(1,9),/10 to 100/);
 assert.throws(()=>generateSuite(1,101),/10 to 100/);
});
