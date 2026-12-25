"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const reasoning = require("./generator.js");
const { runExperiment } = require("../core/executor.js");
const { createManualAdapter } = require("../core/manual-adapter.js");

test("multi-step reasoning emits canonical task-level exact-order outcomes", async () => {
  const suite = reasoning.generateSuite(2468, 5);
  const adapter = createManualAdapter(async ({ task }) => task.expected_order);
  const result = await runExperiment({
    benchmark: { id: suite.benchmark_id, version: suite.version, capability: "multi_step_constraint_reasoning" },
    tasks: suite.tasks, adapter, model: { provider: "manual", model_version: "fixture" }, seed: suite.seed,
    protocol: { generation: suite.generation },
    evaluate: ({ task, output }) => reasoning.scoreAnswers([task], [{ task_id: task.id, order: output }]).outcomes[0],
    summarize: ({ outcomes }) => {
      const value = outcomes.filter(item => item.correct).length / outcomes.length * 100;
      const metric = { id: "exact_order_accuracy", label: "Exact-order accuracy", value, direction: "higher_is_better", unit: "%" };
      return { results: { primary_metric: metric, metrics: [metric] } };
    }
  });
  assert.equal(result.report.outcomes.length, 5);
  assert.ok(result.report.outcomes.every(item => item.correct));
  assert.equal(result.report.results.primary_metric.value, 100);
});
