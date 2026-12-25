"use strict";

(function (root, factory) {
  const api = factory(root && root.BenchmarkScoring);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BenchmarkV02 = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (scoring) {
  if (!scoring || typeof scoring.simulateTask !== "function") {
    throw new Error("Load compositional-v0.1/scoring.js before generator.js.");
  }

  const DIRECTIONS = ["N", "E", "S", "W"];
  const MOVES = ["move forward once", "move forward twice", "move forward three times"];
  const TURNS = ["turn left", "turn right"];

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

  function generateSuite(seed, count = 20) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new TypeError("seed must be an unsigned 32-bit integer.");
    }
    if (!Number.isInteger(count) || count < 5 || count > 100) {
      throw new RangeError("count must be an integer from 5 to 100.");
    }

    const random = seededRandom(seed);
    const tasks = [];
    const signatures = new Set();
    let attempts = 0;

    while (tasks.length < count && attempts < count * 100) {
      attempts++;
      const operations = shuffle([
        MOVES[Math.floor(random() * MOVES.length)],
        MOVES[Math.floor(random() * MOVES.length)],
        TURNS[Math.floor(random() * TURNS.length)],
        TURNS[Math.floor(random() * TURNS.length)]
      ], random);
      const start = {
        x: Math.floor(random() * 7) - 3,
        y: Math.floor(random() * 7) - 3,
        d: DIRECTIONS[Math.floor(random() * DIRECTIONS.length)]
      };
      const signature = JSON.stringify([start, operations]);
      if (signatures.has(signature)) continue;
      signatures.add(signature);
      const task = {
        id: `CG-002-${String(tasks.length + 1).padStart(3, "0")}`,
        split: "generated_evaluation",
        start,
        operations: operations.join("; "),
        expected: scoring.simulateTask({ start, operations })
      };
      tasks.push(task);
    }

    if (tasks.length !== count) throw new Error("Could not generate the requested number of unique tasks.");
    return {
      benchmark_id: "AGI-FL-CG-002",
      version: "0.2.0",
      title: "Compositional Generalisation: Seeded Rule Combinations",
      seed,
      task_count: count,
      generation: {
        algorithm: "32-bit linear congruential generator",
        operation_template: "Two movement operations and two rotation operations in a seeded permutation",
        start_state_range: { x: [-3, 3], y: [-3, 3], directions: DIRECTIONS },
        split: "generated_evaluation",
        answer_generation: "deterministic reference simulator"
      },
      tasks,
      limitations: [
        "Experimental generated task family; not independently validated.",
        "The generator uses a narrow movement-and-rotation grammar and does not establish broad generalisation.",
        "A fixed seed reproduces the same tasks; do not treat seed variation as a validated difficulty measure.",
        "No training split is supplied; this is an evaluation-task generator, not a complete train/test generalisation protocol.",
        "Performance does not establish general intelligence."
      ]
    };
  }

  return { seededRandom, generateSuite };
});
