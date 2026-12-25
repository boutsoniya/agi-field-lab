"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const scoring = require("./scoring.js");
const { runExperiment } = require("../core/executor.js");
const { createManualAdapter } = require("../core/manual-adapter.js");

test("compositional v0.1 runs through the shared engine and preserves exact-match scoring", async () => {
  const adapter = createManualAdapter(async ({ task }) => ({ ...task.expected }));
  const result = await runExperiment({
    benchmark: { id: "AGI-FL-CG-001", version: "0.1.0", capability: "compositional_generalisation" },
    tasks: scoring.TASKS,
    adapter,
    model: { provider: "manual", model_version: "human-operated" },
    protocol: { scoring: "exact_match_all_state_fields", prompt_version: "shared-rules-v0.1" },
    evaluate: ({ task, output }) => scoring.scoreAnswers([task], [{ task_id: task.id, answer: output }]).outcomes[0],
    summarize: ({ outcomes }) => {
      const correct = outcomes.filter(item => item.correct === true).length;
      const metric = { id: "exact_match_accuracy", label: "Exact-match accuracy", value: correct / outcomes.length * 100, direction: "higher_is_better", unit: "%" };
      return { results: { primary_metric: metric, metrics: [metric] } };
    }
  });

  assert.equal(result.report.schema_version, "1.0.0");
  assert.equal(result.report.results.primary_metric.value, 100);
  assert.equal(result.report.outcomes.length, scoring.TASKS.length);
  assert.ok(result.report.outcomes.every(item => item.correct === true));
  assert.equal(result.report.run.protocol.adapter_id, "manual");
});
