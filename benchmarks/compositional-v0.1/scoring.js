"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BenchmarkScoring = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DIRECTIONS = ["N", "E", "S", "W"];

  function validateTaskSuite(suite) {
    const errors = [];
    if (!suite || typeof suite !== "object") return ["Suite must be an object."];
    if (typeof suite.benchmark_id !== "string" || !suite.benchmark_id) errors.push("benchmark_id is required.");
    if (typeof suite.version !== "string" || !suite.version) errors.push("version is required.");
    if (!Array.isArray(suite.tasks) || suite.tasks.length === 0) {
      errors.push("tasks must be a non-empty array.");
      return errors;
    }
    const ids = new Set();
    for (const [index, task] of suite.tasks.entries()) {
      const prefix = `tasks[${index}]`;
      if (!task || typeof task !== "object") {
        errors.push(`${prefix} must be an object.`);
        continue;
      }
      if (typeof task.id !== "string" || !task.id.trim()) errors.push(`${prefix}.id is required.`);
      else if (ids.has(task.id)) errors.push(`${prefix}.id must be unique.`);
      else ids.add(task.id);
      if (!task.expected || !Number.isInteger(task.expected.x) || !Number.isInteger(task.expected.y) || !DIRECTIONS.includes(task.expected.d)) {
        errors.push(`${prefix}.expected must contain integer x/y and a valid direction.`);
      }
    }
    return errors;
  }

  function scoreAnswers(tasks, answers) {
    if (!Array.isArray(tasks) || !Array.isArray(answers)) {
      throw new TypeError("tasks and answers must be arrays.");
    }
    const answerById = new Map();
    for (const entry of answers) {
      if (entry && typeof entry.task_id === "string" && !answerById.has(entry.task_id)) {
        answerById.set(entry.task_id, entry.answer || {});
      }
    }

    let correct = 0;
    const outcomes = tasks.map(task => {
      const answer = answerById.get(task.id) || {};
      const complete = Number.isInteger(answer.x) &&
        Number.isInteger(answer.y) &&
        DIRECTIONS.includes(answer.d);
      const passed = complete &&
        answer.x === task.expected.x &&
        answer.y === task.expected.y &&
        answer.d === task.expected.d;
      if (passed) correct += 1;
      return {
        task_id: task.id,
        answer: {
          x: Number.isInteger(answer.x) ? answer.x : null,
          y: Number.isInteger(answer.y) ? answer.y : null,
          d: DIRECTIONS.includes(answer.d) ? answer.d : null
        },
        expected: { ...task.expected },
        correct: passed
      };
    });

    return {
      correct,
      total: tasks.length,
      percentage: tasks.length ? Math.round((correct / tasks.length) * 100) : 0,
      outcomes
    };
  }

  return { DIRECTIONS, validateTaskSuite, scoreAnswers };
});
