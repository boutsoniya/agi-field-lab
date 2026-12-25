"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const memory = require("./generator.js");
const { runExperiment } = require("../core/executor.js");
const { createManualAdapter } = require("../core/manual-adapter.js");

test("memory retrieval uses unique question IDs and retains per-question outcomes", async () => {
  const suite = memory.generateSuite(8642, 3);
  const tasks = suite.tasks.flatMap(episode => episode.questions.map(question => ({
    id: question.id, episode_id: episode.id, expected: episode.answer_key[question.field]
  })));
  const adapter = createManualAdapter(async ({ task }) => task.expected);
  const result = await runExperiment({
    benchmark: { id: suite.benchmark_id, version: suite.version, capability: "memory_retrieval" },
    tasks, adapter, model: { provider: "manual", model_version: "fixture" }, seed: suite.seed,
    protocol: suite.protocol,
    evaluate: ({ task, output }) => ({
      task_id: task.id, episode_id: task.episode_id,
      correct: memory.normalize(output) === memory.normalize(task.expected),
      submitted_answer: output, expected_answer: task.expected
    }),
    summarize: ({ outcomes }) => {
      const value = outcomes.filter(item => item.correct).length / outcomes.length;
      const metric = { id: "exact_match_accuracy", label: "Exact-match accuracy", value, direction: "higher_is_better", unit: "fraction" };
      return { results: { primary_metric: metric, metrics: [metric] } };
    }
  });
  assert.equal(result.report.outcomes.length, 15);
  assert.equal(new Set(result.report.outcomes.map(item => item.task_id)).size, 15);
  assert.ok(result.report.outcomes.every(item => item.correct));
});
