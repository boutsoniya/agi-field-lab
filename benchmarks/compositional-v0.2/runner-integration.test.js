"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const generator = require("./generator.js");
const scoring = require("../compositional-v0.1/scoring.js");
const { runExperiment } = require("../core/executor.js");
const { createManualAdapter } = require("../core/manual-adapter.js");

test("compositional v0.2 preserves seeded tasks and emits canonical reports", async () => {
  const suite = generator.generateSuite(12345, 10);
  const adapter = createManualAdapter(async ({ task }) => ({ ...task.expected }));
  const result = await runExperiment({
    benchmark: { id: suite.benchmark_id, version: suite.version, capability: "compositional_generalisation" },
    tasks: suite.tasks, adapter, model: { provider: "manual", model_version: "fixture" }, seed: suite.seed,
    protocol: { generation: suite.generation, task_count: suite.task_count },
    evaluate: ({ task, output }) => scoring.scoreAnswers([task], [{ task_id: task.id, answer: output }]).outcomes[0],
    summarize: ({ outcomes }) => {
      const value = outcomes.filter(item => item.correct).length / outcomes.length * 100;
      const metric = { id: "exact_match_accuracy", label: "Exact-match accuracy", value, direction: "higher_is_better", unit: "%" };
      return { results: { primary_metric: metric, metrics: [metric] } };
    }
  });
  assert.equal(result.report.schema_version, "1.0.0");
  assert.equal(result.report.run.seed, 12345);
  assert.equal(result.report.results.primary_metric.value, 100);
});
