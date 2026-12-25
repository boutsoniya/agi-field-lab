"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {generateSuite,scoreAnswers,normalize}=require("./generator.js");

test("same seed reproduces the same suite",()=>{
  assert.deepEqual(generateSuite(20261225,5),generateSuite(20261225,5));
});
test("different seeds produce different suites",()=>{
  assert.notDeepEqual(generateSuite(10,5),generateSuite(11,5));
});
test("suite respects count limits and unique episode IDs",()=>{
  const suite=generateSuite(42,8);
  assert.equal(suite.tasks.length,8);
  assert.equal(new Set(suite.tasks.map(t=>t.id)).size,8);
  assert.ok(suite.tasks.every(t=>t.facts.length===4&&t.distractors.length===2&&t.questions.length===5));
});
test("each episode asks about all four facts and one unprovided fact",()=>{
  for(const task of generateSuite(7,5).tasks){
    assert.deepEqual(new Set(task.questions.map(q=>q.field)),new Set(["lead","city","launch_date","budget","unprovided"]));
    assert.equal(task.answer_key.unprovided,"NOT PROVIDED");
  }
});
test("all correct answers score 100 percent",()=>{
  const suite=generateSuite(99,3);
  const answers=suite.tasks.flatMap(t=>t.questions.map(q=>({question_id:q.id,answer:t.answer_key[q.field]})));
  const result=scoreAnswers(suite.tasks,answers);
  assert.equal(result.correct,result.total);
  assert.equal(result.score,1);
});
test("missing and incorrect answers are scored as incorrect",()=>{
  const suite=generateSuite(99,3);
  const result=scoreAnswers(suite.tasks,[]);
  assert.equal(result.correct,0);
  assert.equal(result.total,15);
});
test("normalization ignores case and repeated whitespace",()=>{
  assert.equal(normalize("  NOT   PROVIDED "), "not provided");
  const suite=generateSuite(2,3), task=suite.tasks[0], q=task.questions[0];
  const result=scoreAnswers([task],[{question_id:q.id,answer:String(task.answer_key[q.field]).toUpperCase()}]);
  assert.equal(result.correct,1);
});
test("invalid seed and count are rejected",()=>{
  assert.throws(()=>generateSuite(-1,5),/seed/);
  assert.throws(()=>generateSuite(1,2),/count/);
  assert.throws(()=>generateSuite(1,11),/count/);
});
test("malformed scorer inputs are rejected",()=>{
  assert.throws(()=>scoreAnswers({},[]),/arrays/);
  assert.throws(()=>scoreAnswers([],{}),/arrays/);
});
