"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { TASKS, validateTaskSuite, simulateTask, scoreAnswers } = require("./scoring.js");

const suite = JSON.parse(fs.readFileSync(path.join(__dirname, "task-suite.json"), "utf8"));
const referenceAnswers = [
  { task_id: "CG-001-A", answer: { x: 1, y: 2, d: "E" } },
  { task_id: "CG-001-B", answer: { x: -1, y: -1, d: "W" } },
  { task_id: "CG-001-C", answer: { x: 3, y: 3, d: "N" } },
  { task_id: "CG-001-D", answer: { x: 1, y: -1, d: "S" } },
  { task_id: "CG-001-E", answer: { x: 4, y: -1, d: "E" } }
];

test("browser task definitions match the machine-readable suite", () => {
  assert.deepEqual(TASKS, suite.tasks);
});

test("published task suite satisfies the structural contract", () => {
  assert.deepEqual(validateTaskSuite(suite), []);
});

test("reference simulator independently reproduces every answer key", () => {
  for (const task of suite.tasks) {
    assert.deepEqual(simulateTask(task), task.expected, task.id);
  }
});

test("reference simulator rejects unsupported instructions", () => {
  assert.throws(
    () => simulateTask({ start: { x: 0, y: 0, d: "N" }, operations: "teleport to the moon" }),
    /Unsupported instruction/
  );
});

test("all five reference answers receive a perfect score", () => {
  const result = scoreAnswers(suite.tasks, referenceAnswers);
  assert.equal(result.correct, 5);
  assert.equal(result.total, 5);
  assert.equal(result.percentage, 100);
  assert.ok(result.outcomes.every(outcome => outcome.correct));
});

test("a missing answer is counted as incorrect, not omitted", () => {
  const result = scoreAnswers(suite.tasks, referenceAnswers.slice(0, 4));
  assert.equal(result.correct, 4);
  assert.equal(result.total, 5);
  assert.equal(result.outcomes[4].answer.x, null);
  assert.equal(result.outcomes[4].correct, false);
});

test("fractional coordinates and invalid directions are rejected", () => {
  const answers = referenceAnswers.map(entry => ({ ...entry, answer: { ...entry.answer } }));
  answers[0].answer.x = 1.5;
  answers[1].answer.d = "NE";
  const result = scoreAnswers(suite.tasks, answers);
  assert.equal(result.correct, 3);
  assert.equal(result.outcomes[0].answer.x, null);
  assert.equal(result.outcomes[1].answer.d, null);
});

test("duplicate task identifiers are rejected by suite validation", () => {
  const invalid = structuredClone(suite);
  invalid.tasks[1].id = invalid.tasks[0].id;
  assert.ok(validateTaskSuite(invalid).some(error => error.includes("must be unique")));
});

test("invalid expected directions are rejected by suite validation", () => {
  const invalid = structuredClone(suite);
  invalid.tasks[0].expected.d = "NE";
  assert.ok(validateTaskSuite(invalid).some(error => error.includes("valid direction")));
});

test("scorer rejects non-array inputs", () => {
  assert.throws(() => scoreAnswers({}, []), TypeError);
});
