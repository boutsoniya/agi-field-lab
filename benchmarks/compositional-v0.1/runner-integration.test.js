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

test("local Ollama adapter can execute the pilot without exposing reference states", async () => {
  const { createOllamaAdapter } = require("../core/ollama-adapter.js");
  const byId = new Map(scoring.TASKS.map(task => [task.id, task.expected]));
  const prompts = [];
  const adapter = createOllamaAdapter({
    model: "fixture-local-model",
    systemPrompt: "Apply the benchmark rules.",
    buildPrompt: task => JSON.stringify({ id: task.id, start: task.start, operations: task.operations }),
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(init.body);
      const prompt = JSON.parse(body.messages[1].content);
      prompts.push(prompt);
      return { ok: true, async json() { return { model: body.model, message: { content: JSON.stringify(byId.get(prompt.id)) } }; } };
    }
  });
  const result = await runExperiment({
    benchmark: { id: "AGI-FL-CG-001", version: "0.1.0", capability: "compositional_generalisation" },
    tasks: scoring.TASKS, adapter,
    model: { provider: "ollama", model_version: "fixture-local-model" },
    evaluate: ({ task, output }) => scoring.scoreAnswers([task], [{ task_id: task.id, answer: JSON.parse(output) }]).outcomes[0],
    summarize: ({ outcomes }) => {
      const value = outcomes.filter(item => item.correct).length / outcomes.length * 100;
      const metric = { id: "exact_match_accuracy", label: "Exact-match accuracy", value, direction: "higher_is_better", unit: "%" };
      return { results: { primary_metric: metric, metrics: [metric] } };
    }
  });
  assert.equal(result.report.results.primary_metric.value, 100);
  assert.equal(prompts.length, scoring.TASKS.length);
  assert.ok(prompts.every(prompt => !Object.hasOwn(prompt, "expected")));
});
