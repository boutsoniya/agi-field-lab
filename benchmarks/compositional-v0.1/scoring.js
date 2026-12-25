"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BenchmarkScoring = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DIRECTIONS = ["N", "E", "S", "W"];

  const TASKS = [
    { id: "CG-001-A", start: { x: 0, y: 0, d: "N" }, operations: "move forward twice; turn right; move forward once", expected: { x: 1, y: 2, d: "E" }, novelty: "Known primitives in a new sequence" },
    { id: "CG-001-B", start: { x: 2, y: -1, d: "E" }, operations: "turn left twice; move forward three times", expected: { x: -1, y: -1, d: "W" }, novelty: "Repeated rotation and movement" },
    { id: "CG-001-C", start: { x: 2, y: 2, d: "E" }, operations: "move forward once; turn left; move forward once", expected: { x: 3, y: 3, d: "N" }, novelty: "Change of direction between movements" },
    { id: "CG-001-D", start: { x: 0, y: 0, d: "N" }, operations: "repeat [turn right; move forward] twice", expected: { x: 1, y: -1, d: "S" }, novelty: "Repeated action pattern" },
    { id: "CG-001-E", start: { x: 2, y: 2, d: "S" }, operations: "move forward three times; turn left; move forward twice", expected: { x: 4, y: -1, d: "E" }, novelty: "Longer sequence with a changed starting orientation" }
  ];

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
      if (!task.start || !Number.isInteger(task.start.x) || !Number.isInteger(task.start.y) || !DIRECTIONS.includes(task.start.d)) errors.push(`${prefix}.start must contain integer x/y and a valid direction.`);
      if (typeof task.operations !== "string" || !task.operations.trim()) errors.push(`${prefix}.operations is required.`);
      if (!task.expected || !Number.isInteger(task.expected.x) || !Number.isInteger(task.expected.y) || !DIRECTIONS.includes(task.expected.d)) {
        errors.push(`${prefix}.expected must contain integer x/y and a valid direction.`);
      }
    }
    return errors;
  }

  function simulateTask(task) {
    if (!task || !task.start || typeof (task.operations || task.ops) !== "string") {
      throw new TypeError("task must include a start state and operations string.");
    }
    let state = { x: task.start.x, y: task.start.y, d: task.start.d };
    if (!Number.isInteger(state.x) || !Number.isInteger(state.y) || !DIRECTIONS.includes(state.d)) {
      throw new TypeError("task start state is invalid.");
    }

    function execute(sequence) {
      const instructions = [];
      let depth = 0;
      let start = 0;
      for (let i = 0; i < sequence.length; i++) {
        if (sequence[i] === "[") depth++;
        else if (sequence[i] === "]") depth--;
        else if (sequence[i] === ";" && depth === 0) {
          instructions.push(sequence.slice(start, i).trim());
          start = i + 1;
        }
      }
      instructions.push(sequence.slice(start).trim());
      if (depth !== 0) throw new Error("Unbalanced repeat brackets.");
      for (const instruction of instructions.filter(Boolean)) {
        const repeat = instruction.match(/^repeat\s+\[(.+)\]\s+twice$/i);
        if (repeat) {
          execute(repeat[1]);
          execute(repeat[1]);
          continue;
        }
        const turn = instruction.match(/^turn\s+(left|right)(?:\s+twice)?$/i);
        if (turn) {
          const turns = /twice$/i.test(instruction) ? 2 : 1;
          for (let i = 0; i < turns; i++) {
            const index = DIRECTIONS.indexOf(state.d);
            state.d = DIRECTIONS[(index + (turn[1].toLowerCase() === "right" ? 1 : 3)) % 4];
          }
          continue;
        }
        const move = instruction.match(/^move\s+forward(?:\s+(once|twice|three times))?$/i);
        if (move) {
          const count = !move[1] || move[1] === "once" ? 1 : move[1] === "twice" ? 2 : 3;
          const vectors = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] };
          const [dx, dy] = vectors[state.d];
          state.x += dx * count;
          state.y += dy * count;
          continue;
        }
        throw new Error(`Unsupported instruction: ${instruction}`);
      }
    }

    execute(task.operations || task.ops);
    return state;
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

  return { DIRECTIONS, TASKS, validateTaskSuite, simulateTask, scoreAnswers };
});
