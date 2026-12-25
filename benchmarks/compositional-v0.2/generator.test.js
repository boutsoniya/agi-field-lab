"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const scoring = require("../compositional-v0.1/scoring.js");
const { generateSuite } = require("./generator.js");

test("same seed produces byte-for-byte equivalent task data", () => {
  assert.deepEqual(generateSuite(20261225, 20), generateSuite(20261225, 20));
});

test("different seeds produce different task sets", () => {
  assert.notDeepEqual(generateSuite(20261225, 20).tasks, generateSuite(42, 20).tasks);
});

test("generated suite has unique IDs and task signatures", () => {
  const suite = generateSuite(20261225, 30);
  assert.equal(suite.tasks.length, 30);
  assert.equal(new Set(suite.tasks.map(task => task.id)).size, 30);
  assert.equal(new Set(suite.tasks.map(task => JSON.stringify([task.start, task.operations]))).size, 30);
});

test("every generated answer matches the independent reference simulator", () => {
  const suite = generateSuite(20261225, 40);
  for (const task of suite.tasks) {
    assert.deepEqual(task.expected, scoring.simulateTask(task));
    assert.equal(task.split, "generated_evaluation");
  }
});

test("rejects invalid seeds and task counts", () => {
  assert.throws(() => generateSuite(-1, 10), /seed/);
  assert.throws(() => generateSuite(1, 4), /count/);
  assert.throws(() => generateSuite(1, 101), /count/);
});
