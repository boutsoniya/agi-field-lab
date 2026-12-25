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
