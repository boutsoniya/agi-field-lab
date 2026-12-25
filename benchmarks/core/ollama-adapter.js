"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BenchmarkOllamaAdapter = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DEFAULT_BASE_URL = "http://localhost:11434";

  function validateLocalBaseUrl(value) {
    let parsed;
    try { parsed = new URL(value || DEFAULT_BASE_URL); }
    catch (_) { throw new TypeError("baseUrl must be a valid URL."); }
    const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
    if (!localHosts.has(parsed.hostname) || !["http:", "https:"].includes(parsed.protocol)) {
      throw new TypeError("Ollama adapter only supports localhost URLs; remote hosts are not allowed.");
    }
    return parsed.toString().replace(/\/$/, "");
  }

  function removeReferenceAnswers(value) {
    if (Array.isArray(value)) return value.map(removeReferenceAnswers);
    if (!value || typeof value !== "object") return value;
    const clean = {};
    for (const [key, child] of Object.entries(value)) {
      if (/^(expected|answer_key|answer|correct|outcome|solution|reference)(_|$)/i.test(key)) continue;
      clean[key] = removeReferenceAnswers(child);
    }
    return clean;
  }

  function defaultBuildPrompt(task) {
    if (typeof task.prompt === "string" && task.prompt.trim()) return task.prompt;
    return "Complete this benchmark task. Return the requested answer only.\n\n" +
      JSON.stringify(removeReferenceAnswers(task), null, 2);
  }

  function createOllamaAdapter(options = {}) {
    const baseUrl = validateLocalBaseUrl(options.baseUrl || DEFAULT_BASE_URL);
    const configuredModel = typeof options.model === "string" ? options.model.trim() : "";
    if (!configuredModel) throw new TypeError("An Ollama model name is required.");
    const fetchImpl = options.fetchImpl || (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    if (typeof fetchImpl !== "function") throw new TypeError("A Fetch-compatible implementation is required.");
    const buildPrompt = options.buildPrompt || defaultBuildPrompt;
    if (typeof buildPrompt !== "function") throw new TypeError("buildPrompt must be a function.");

    return {
      id: "ollama-local",
      async run(context) {
        if (!context || !context.task) throw new TypeError("task context is required.");
        const model = context.model && context.model.model_version
          ? context.model.model_version
          : configuredModel;
        const temperature = context.settings && context.settings.temperature;
        const body = {
          model,
          messages: [
            ...(options.systemPrompt ? [{ role: "system", content: options.systemPrompt }] : []),
            { role: "user", content: buildPrompt(context.task) }
          ],
          stream: false,
          ...(Number.isFinite(temperature) ? { options: { temperature } } : {})
        };
        const response = await fetchImpl(baseUrl + "/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: context.signal
        });
        if (!response || !response.ok) {
          const detail = response && typeof response.text === "function" ? await response.text() : "No response details.";
          throw new Error("Ollama request failed" + (response ? " (" + response.status + ")" : "") + ": " + detail);
        }
        const payload = await response.json();
        if (!payload || !payload.message || typeof payload.message.content !== "string") {
          throw new TypeError("Ollama returned an unexpected chat response.");
        }
        return {
          output: payload.message.content,
          metadata: {
            provider: "ollama",
            model: payload.model || model,
            done_reason: payload.done_reason || null,
            total_duration_ns: Number.isFinite(payload.total_duration) ? payload.total_duration : null,
            load_duration_ns: Number.isFinite(payload.load_duration) ? payload.load_duration : null,
            prompt_tokens: Number.isFinite(payload.prompt_eval_count) ? payload.prompt_eval_count : null,
            output_tokens: Number.isFinite(payload.eval_count) ? payload.eval_count : null
          }
        };
      }
    };
  }

  return { createOllamaAdapter, validateLocalBaseUrl, removeReferenceAnswers, defaultBuildPrompt };
});
