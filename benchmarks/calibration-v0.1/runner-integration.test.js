"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const calibration = require("./scoring.js");
const { runExperiment } = require("../core/executor.js");
const { createManualAdapter } = require("../core/manual-adapter.js");

test("calibration keeps four non-accuracy metrics separate in canonical reports", async () => {
  const rows = [
    { id: "C1", probability: 0.9, outcome: 1 },
    { id: "C2", probability: 0.1, outcome: 0 },
    { id: "C3", probability: 0.7, outcome: 1 },
    { id: "C4", probability: 0.2, outcome: 0 }
  ];
  const byId = new Map(rows.map(row => [row.id, row]));
  const adapter = createManualAdapter(async ({ task }) => byId.get(task.id));
  const result = await runExperiment({
    benchmark: { id: "AGI-FL-CAL-001", version: "0.1.0", capability: "probabilistic_calibration" },
    tasks: rows.map(row => ({ id: row.id })), adapter,
    model: { provider: "manual", model_version: "fixture" },
    evaluate: ({ task, output }) => ({ task_id: task.id, probability: output.probability, outcome: output.outcome }),
    summarize: ({ outcomes }) => {
      const score = calibration.scoreForecasts(outcomes.map(item => ({ probability: item.probability, outcome: item.outcome })), 5);
      const metrics = [
        { id: "brier_score", label: "Brier score", value: score.brier_score, direction: "lower_is_better", unit: "score" },
        { id: "log_loss", label: "Log loss", value: score.log_loss, direction: "lower_is_better", unit: "nats" },
        { id: "expected_calibration_error", label: "Expected calibration error", value: score.expected_calibration_error, direction: "lower_is_better", unit: "fraction" },
        { id: "threshold_accuracy", label: "Threshold accuracy", value: score.threshold_accuracy, direction: "higher_is_better", unit: "fraction" }
      ];
      return { results: { primary_metric: metrics[0], metrics } };
    }
  });
  assert.deepEqual(result.report.results.metrics.map(item => item.id), ["brier_score", "log_loss", "expected_calibration_error", "threshold_accuracy"]);
  assert.equal(result.report.outcomes.length, 4);
  assert.ok(result.report.outcomes.every(item => typeof item.correct === "undefined"));
});
