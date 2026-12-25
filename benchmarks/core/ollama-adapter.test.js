"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createOllamaAdapter, validateLocalBaseUrl, defaultBuildPrompt } = require("./ollama-adapter.js");

test("accepts loopback URLs and rejects remote hosts", () => {
  assert.match(validateLocalBaseUrl("http://localhost:11434"), /localhost:11434/);
  assert.throws(() => validateLocalBaseUrl("https://example.com"), /localhost/);
});

test("default prompt excludes embedded reference answers", () => {
  const prompt = defaultBuildPrompt({
    id: "task-1",
    operations: "move forward",
    expected: { x: 1 },
    answer_key: { secret: "reference" },
    nested: { outcome: 1, visible: "keep" }
  });
  assert.match(prompt, /move forward/);
  assert.match(prompt, /visible/);
  assert.doesNotMatch(prompt, /reference/);
  assert.doesNotMatch(prompt, /secret/);
});

test("sends a non-streaming local chat request and normalizes metadata", async () => {
  let request;
  const adapter = createOllamaAdapter({
    model: "qwen-local",
    systemPrompt: "Follow the benchmark instructions.",
    fetchImpl: async (url, init) => {
      request = { url, init, body: JSON.parse(init.body) };
      return {
        ok: true,
        async json() {
          return {
            model: "qwen-local:latest",
            message: { role: "assistant", content: "42" },
            done_reason: "stop",
            total_duration: 1200,
            load_duration: 100,
            prompt_eval_count: 20,
            eval_count: 3
          };
        }
      };
    }
  });
  const result = await adapter.run({
    task: { id: "T1", prompt: "What is 6 times 7?", expected: 42 },
    model: { model_version: "qwen-local" },
    settings: { temperature: 0 }
  });
  assert.equal(request.url, "http://localhost:11434/api/chat");
  assert.equal(request.body.stream, false);
  assert.equal(request.body.messages[1].content, "What is 6 times 7?");
  assert.equal(result.output, "42");
  assert.equal(result.metadata.output_tokens, 3);
  assert.equal(result.metadata.model, "qwen-local:latest");
});

test("propagates fetch failures and rejects malformed responses", async () => {
  const failed = createOllamaAdapter({
    model: "local",
    fetchImpl: async () => ({ ok: false, status: 503, async text() { return "daemon unavailable"; } })
  });
  await assert.rejects(failed.run({ task: {}, model: {} }), /daemon unavailable/);
  const malformed = createOllamaAdapter({
    model: "local",
    fetchImpl: async () => ({ ok: true, async json() { return {}; } })
  });
  await assert.rejects(malformed.run({ task: {}, model: {} }), /unexpected chat response/);
});

test("uses configured model when report metadata has no model version", async () => {
  let requestedModel;
  const adapter = createOllamaAdapter({
    model: "configured-model",
    fetchImpl: async (_url, init) => {
      requestedModel = JSON.parse(init.body).model;
      return { ok: true, async json() { return { message: { content: "ok" } }; } };
    }
  });
  await adapter.run({ task: { prompt: "test" }, model: {} });
  assert.equal(requestedModel, "configured-model");
});
