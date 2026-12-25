"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { runExperiment, validateTasks } = require("./executor.js");
const { createManualAdapter } = require("./manual-adapter.js");

function options(overrides = {}) {
  const tasks = [{ id: "T1", prompt: "2+2" }, { id: "T2", prompt: "3+3" }];
  return {
    benchmark: { id: "AGI-FL-TEST-001", version: "0.1.0", capability: "test" },
    tasks,
    adapter: { id: "test-adapter", async run({ task }) { return { output: task.id + "-answer", metadata: { fixture: true } }; } },
    model: { provider: "Test", model_version: "fixture-1" },
    evaluate: ({ task, output }) => ({ task_id: task.id, response: output, correct: true }),
    summarize: () => ({ results: { primary_metric: { id: "accuracy", label: "Accuracy", value: 100, direction: "higher_is_better", unit: "%" }, metrics: [{ id: "accuracy", label: "Accuracy", value: 100, direction: "higher_is_better", unit: "%" }] } }),
    now: (() => { let tick = 0; return () => new Date(1800000000000 + tick++ * 10); })(),
    ...overrides
  };
}

test("executes tasks sequentially and returns a canonical report", async () => {
  const order = [];
  const opts = options({ adapter: { id: "ordered", async run({ task }) { order.push(task.id); return { output: task.id }; } } });
  const result = await runExperiment(opts);
  assert.deepEqual(order, ["T1", "T2"]);
  assert.equal(result.report.schema_version, "1.0.0");
  assert.deepEqual(result.report.outcomes.map(item => item.task_id), ["T1", "T2"]);
  assert.equal(result.execution.records.length, 2);
  assert.equal(result.report.run.protocol.adapter_id, "ordered");
});

test("rejects duplicate task identifiers", async () => {
  assert.throws(() => validateTasks([{ id: "same" }, { id: "same" }]), /Duplicate task id/);
});

test("records adapter failures without silently retrying", async () => {
  let calls = 0;
  const opts = options({ adapter: { id: "flaky", async run() { calls += 1; throw new Error("offline"); } } });
  const result = await runExperiment(opts);
  assert.equal(calls, 2);
  assert.equal(result.execution.records[0].status, "error");
  assert.equal(result.report.outcomes[0].error.message, "offline");
  assert.equal(result.report.run.protocol.failed_task_count, 2);
});

test("supports fail-fast mode", async () => {
  const opts = options({ adapter: { id: "broken", async run() { throw new Error("stop"); } }, stopOnError: true });
  await assert.rejects(runExperiment(opts), /stop/);
});

test("rejects malformed adapter results", async () => {
  const opts = options({ adapter: { id: "bad", async run() { return { value: 1 }; } } });
  const result = await runExperiment(opts);
  assert.equal(result.report.outcomes[0].status, "error");
  assert.match(result.report.outcomes[0].error.message, /containing output/);
});

test("supports a human-operated adapter", async () => {
  const adapter = createManualAdapter(async ({ task }) => "human answer for " + task.id);
  const opts = options({ adapter, model: { model_version: "human-entry" } });
  const result = await runExperiment(opts);
  assert.equal(result.report.model.provider, "manual");
  assert.equal(result.report.outcomes[0].response, "human answer for T1");
});

test("rejects mismatched evaluator task IDs", async () => {
  const opts = options({ evaluate: () => ({ task_id: "wrong" }) });
  const result = await runExperiment(opts);
  assert.equal(result.report.outcomes[0].status, "error");
  assert.match(result.report.outcomes[0].error.message, /does not match/);
});
