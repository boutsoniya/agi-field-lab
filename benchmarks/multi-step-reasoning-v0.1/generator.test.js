"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { generateSuite, solve, scoreAnswers, ITEM_NAMES } = require("./generator.js");

test("same seed reproduces the same suite", () => {
  assert.deepEqual(generateSuite(20261225, 10), generateSuite(20261225, 10));
});

test("different seeds produce different task sets", () => {
  assert.notDeepEqual(generateSuite(20261225, 10).tasks, generateSuite(17, 10).tasks);
});

test("every task has exactly one order satisfying all constraints", () => {
  const suite = generateSuite(9137, 20);
  for (const task of suite.tasks) {
    const solutions = solve(task.items, task.constraints);
    assert.equal(solutions.length, 1);
    assert.deepEqual(solutions[0], task.expected_order);
  }
});

test("each task contains every item once and stable unique identifiers", () => {
  const suite = generateSuite(20261225, 15);
  assert.equal(new Set(suite.tasks.map(task => task.id)).size, 15);
  for (const task of suite.tasks) {
    assert.equal(task.items.length, ITEM_NAMES.length);
    assert.equal(new Set(task.items).size, ITEM_NAMES.length);
    assert.deepEqual([...task.items].sort(), [...ITEM_NAMES].sort());
  }
});

test("scores exact valid order and rejects invalid or incomplete orders", () => {
  const tasks = generateSuite(20261225, 5).tasks;
  const answers = [
    { task_id: tasks[0].id, order: tasks[0].expected_order },
    { task_id: tasks[1].id, order: ["Amber", "Amber"] }
  ];
  const result = scoreAnswers(tasks, answers);
  assert.equal(result.correct, 1);
  assert.equal(result.total, 5);
  assert.equal(result.percentage, 20);
  assert.equal(result.outcomes[0].correct, true);
  assert.equal(result.outcomes[1].correct, false);
  assert.equal(result.outcomes[2].submitted_order, null);
});

test("rejects invalid seeds and task counts", () => {
  assert.throws(() => generateSuite(-1, 5), /seed/);
  assert.throws(() => generateSuite(1, 4), /count/);
  assert.throws(() => generateSuite(1, 31), /count/);
});
