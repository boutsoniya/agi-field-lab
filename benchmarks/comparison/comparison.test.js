"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { validateReport, summarizeReports, toCSV } = require("./comparison.js");

function report(model, percentage, outcomes, evaluatedAt) {
  const correct = outcomes.filter(item => item.correct).length;
  return {
    benchmark_id: "AGI-FL-CG-001",
    version: "0.1.0",
    model,
    score: { correct, total: outcomes.length, percentage },
    outcomes,
    evaluated_at: evaluatedAt
  };
}
const outcomesA = [
  { task_id: "A", correct: true },
  { task_id: "B", correct: false }
];
const outcomesB = [
  { task_id: "A", correct: true },
  { task_id: "B", correct: true }
];

test("accepts a well-formed evaluation report", () => {
  assert.deepEqual(validateReport(report({ provider: "Local", model_version: "Model 1" }, 50, outcomesA)), []);
});

test("rejects malformed and duplicate task outcomes", () => {
  const invalid = report({}, 50, [{ task_id: "A", correct: true }, { task_id: "A", correct: false }]);
  assert.ok(validateReport(invalid).some(error => error.includes("duplicated")));
});

test("summarizes repeated runs with mean, population deviation and range", () => {
  const reports = [
    report({ provider: "Lab", model_version: "M1", temperature: "0", tool_access: "none" }, 50, outcomesA, "2026-12-25T10:00:00Z"),
    report({ provider: "Lab", model_version: "M1", temperature: "0", tool_access: "none" }, 100, outcomesB, "2026-12-25T10:05:00Z")
  ];
  const result = summarizeReports(reports);
  const item = result.summaries[0];
  assert.equal(result.accepted_reports, 2);
  assert.equal(item.run_count, 2);
  assert.equal(item.mean_percentage, 75);
  assert.equal(item.standard_deviation, 25);
  assert.equal(item.min_percentage, 50);
  assert.equal(item.max_percentage, 100);
  assert.equal(item.protocol_comparable, true);
  assert.deepEqual(item.task_accuracy.map(task => task.accuracy), [100, 50]);
});

test("flags groups that mix sampling or tool settings", () => {
  const result = summarizeReports([
    report({ provider: "Lab", model_version: "M1", temperature: "0", tool_access: "none" }, 50, outcomesA),
    report({ provider: "Lab", model_version: "M1", temperature: "1", tool_access: "browser" }, 100, outcomesB)
  ]);
  assert.equal(result.summaries[0].protocol_comparable, false);
  assert.equal(result.summaries[0].protocol_variant_count, 2);
});

test("rejects invalid reports while preserving valid reports", () => {
  const result = summarizeReports([report({ provider: "Lab", model_version: "M1" }, 50, outcomesA), { nope: true }]);
  assert.equal(result.accepted_reports, 1);
  assert.equal(result.rejected_reports, 1);
});

test("exports CSV with quoted values when required", () => {
  const result = summarizeReports([
    report({ provider: 'Lab, "North"', model_version: "M1" }, 50, outcomesA)
  ]);
  const csv = toCSV(result);
  assert.ok(csv.includes('"Lab, ""North"""'));
});


test("accepts canonical metric-aware reports and keeps lower-is-better semantics", () => {
  const canonical = {
    schema_version: "1.0.0",
    benchmark: { id: "AGI-FL-CAL-001", version: "0.1.0", capability: "probabilistic_calibration" },
    run: { id: "cal-1", seed: 7, evaluated_at: "2026-12-25T10:00:00Z", protocol: { bin_count: 5 } },
    model: { provider: "Lab", model_version: "M2", temperature: 0, tool_access: "none" },
    results: { primary_metric: { id: "brier_score", label: "Brier score", value: 0.2, direction: "lower_is_better", unit: "score" },
      metrics: [
        { id: "brier_score", label: "Brier score", value: 0.2, direction: "lower_is_better", unit: "score" },
        { id: "threshold_accuracy", label: "Threshold accuracy", value: 0.75, direction: "higher_is_better", unit: "fraction" }
      ] },
    outcomes: [{ task_id: "Q1", probability: 0.8, outcome: 1 }, { task_id: "Q2", probability: 0.2, outcome: 0 }],
    limitations: []
  };
  assert.deepEqual(validateReport(canonical), []);
  const result = summarizeReports([canonical]);
  assert.equal(result.accepted_reports, 1);
  assert.equal(result.summaries.length, 2);
  const brier = result.summaries.find(item => item.metric_id === "brier_score");
  assert.equal(brier.metric_direction, "lower_is_better");
  assert.equal(brier.mean_value, 0.2);
  assert.equal(brier.has_task_accuracy, false);
});

test("keeps different metric families separate", () => {
  const canonical = {
    schema_version: "1.0.0",
    benchmark: { id: "AGI-FL-CAL-001", version: "0.1.0" },
    run: { id: "cal-2", protocol: {} },
    model: { provider: "Lab", model_version: "M2" },
    results: { primary_metric: { id: "brier_score", label: "Brier score", value: 0.2, direction: "lower_is_better", unit: "score" },
      metrics: [
        { id: "brier_score", label: "Brier score", value: 0.2, direction: "lower_is_better", unit: "score" },
        { id: "log_loss", label: "Log loss", value: 0.3, direction: "lower_is_better", unit: "nats" }
      ] },
    outcomes: [{ task_id: "Q1", probability: 0.8, outcome: 1 }]
  };
  const result = summarizeReports([canonical]);
  assert.notEqual(result.summaries[0].metric_id, result.summaries[1].metric_id);
});
