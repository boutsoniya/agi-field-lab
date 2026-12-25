"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.ConstraintReasoning = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const ITEM_NAMES = ["Amber", "Birch", "Coral", "Dune", "Ember"];

  function seededRandom(seed) {
    let state = seed >>> 0;
    return function () {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function shuffle(items, random) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function permutations(items) {
    if (items.length <= 1) return [items.slice()];
    const result = [];
    for (let i = 0; i < items.length; i++) {
      const rest = items.slice(0, i).concat(items.slice(i + 1));
      for (const tail of permutations(rest)) result.push([items[i], ...tail]);
    }
    return result;
  }

  function constraintHolds(order, constraint) {
    const a = order.indexOf(constraint.before);
    const b = order.indexOf(constraint.after);
    return a >= 0 && b >= 0 && a < b;
  }

  function solve(items, constraints) {
    return permutations(items).filter(order => constraints.every(constraint => constraintHolds(order, constraint)));
  }

  function generateTask(random, index) {
    const target = shuffle(ITEM_NAMES, random);
    const pairs = [];
    for (let i = 0; i < target.length; i++) {
      for (let j = i + 1; j < target.length; j++) {
        pairs.push({ before: target[i], after: target[j] });
      }
    }
    const candidates = shuffle(pairs, random);
    const constraints = [];
    let solutions = solve(ITEM_NAMES, constraints);
    for (const candidate of candidates) {
      constraints.push(candidate);
      solutions = solve(ITEM_NAMES, constraints);
      if (solutions.length === 1) break;
    }
    if (solutions.length !== 1 || solutions[0].join("|") !== target.join("|")) {
      throw new Error("Could not construct a uniquely solvable constraint task.");
    }
    return {
      id: `MR-001-${String(index + 1).padStart(3, "0")}`,
      items: shuffle(ITEM_NAMES, random),
      constraints: shuffle(constraints, random).map(rule => ({
        before: rule.before,
        after: rule.after,
        text: `${rule.before} must occur before ${rule.after}.`
      })),
      expected_order: target
    };
  }

  function generateSuite(seed, count = 10) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new TypeError("seed must be an unsigned 32-bit integer.");
    }
    if (!Number.isInteger(count) || count < 5 || count > 30) {
      throw new RangeError("count must be an integer from 5 to 30.");
    }
    const random = seededRandom(seed);
    const tasks = Array.from({ length: count }, (_, index) => generateTask(random, index));
    return {
      benchmark_id: "AGI-FL-MR-001",
      version: "0.1.0",
      title: "Multi-step Constraint Ordering",
      seed,
      task_count: count,
      items_per_task: ITEM_NAMES.length,
      generation: {
        algorithm: "Seeded linear congruential generator",
        task_type: "Unique topological ordering from pairwise precedence constraints",
        solution_check: "Exhaustive enumeration of all 5! candidate orders",
        answer_key: "Unique order satisfying every published precedence constraint"
      },
      tasks,
      limitations: [
        "Experimental synthetic ordering puzzles; not an independently validated reasoning benchmark.",
        "All tasks use five items and pairwise precedence constraints.",
        "The exhaustive reference solver verifies uniqueness but does not measure a model's internal reasoning process.",
        "Task scores do not establish general intelligence or AGI."
      ]
    };
  }

  function scoreAnswers(tasks, answers) {
    if (!Array.isArray(tasks) || !Array.isArray(answers)) throw new TypeError("tasks and answers must be arrays.");
    const byId = new Map();
    for (const entry of answers) {
      if (entry && typeof entry.task_id === "string" && !byId.has(entry.task_id)) byId.set(entry.task_id, entry.order);
    }
    let correct = 0;
    const outcomes = tasks.map(task => {
      const submitted = byId.get(task.id);
      const valid = Array.isArray(submitted) &&
        submitted.length === task.items.length &&
        new Set(submitted).size === task.items.length &&
        task.items.every(item => submitted.includes(item));
      const passed = valid && submitted.every((item, index) => item === task.expected_order[index]);
      if (passed) correct++;
      return {
        task_id: task.id,
        submitted_order: Array.isArray(submitted) ? submitted : null,
        expected_order: task.expected_order,
        correct: passed
      };
    });
    return {
      correct,
      total: tasks.length,
      percentage: tasks.length ? Math.round(correct / tasks.length * 100) : 0,
      outcomes
    };
  }

  return { ITEM_NAMES, seededRandom, permutations, solve, generateSuite, scoreAnswers };
});
