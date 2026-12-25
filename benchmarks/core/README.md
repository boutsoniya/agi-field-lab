# Benchmark Core

The shared core is the compatibility layer for every AGI Field Lab evaluation series.

## Report schema v1.0.0

Browser runners and external tools should emit a report with these top-level fields:

| Field | Purpose |
|---|---|
| `schema_version` | Version of the shared report contract |
| `benchmark` | Stable benchmark ID, benchmark version and capability |
| `run` | Unique run ID, seed when applicable, timestamp and protocol |
| `model` | Provider, model version and relevant execution settings |
| `results` | Primary metric and the complete set of reported metrics |
| `outcomes` | One record per uniquely identified task/observation |
| `limitations` | Known validity, protocol and interpretation limits |

### Metric contract

Every metric must have:

- `id`: stable machine-readable identifier.
- `label`: human-readable name.
- `value`: finite numeric value.
- `direction`: `higher_is_better` or `lower_is_better`.
- `unit`: explicit unit or scale.

Do not compare, average or rank metrics with different IDs, units, directions or benchmark versions. A report may contain several metrics; the Comparison Lab creates a separate summary for each metric. The primary metric is the headline measure, not permission to discard secondary metrics.

### Outcome contract

Every outcome must have a unique `task_id` within the run. For grouped tasks, preserve the parent identifier separately (for example, `episode_id`). Include `correct: true/false` only when the benchmark has a defensible binary correctness rule. Probability forecasts, free-form judgements and non-binary measurements must not be coerced into accuracy.

### Example

```json
{
  "schema_version": "1.0.0",
  "benchmark": {
    "id": "AGI-FL-CAL-001",
    "version": "0.1.0",
    "capability": "probabilistic_calibration"
  },
  "run": {
    "id": "calibration-42-unique",
    "seed": 42,
    "evaluated_at": "2026-12-25T10:00:00.000Z",
    "protocol": {
      "bin_count": 5,
      "threshold": 0.5
    }
  },
  "model": {
    "provider": "Local",
    "model_version": "Example model",
    "temperature": 0,
    "tool_access": "none"
  },
  "results": {
    "primary_metric": {
      "id": "brier_score",
      "label": "Brier score",
      "value": 0.18,
      "direction": "lower_is_better",
      "unit": "score"
    },
    "metrics": [
      {
        "id": "brier_score",
        "label": "Brier score",
        "value": 0.18,
        "direction": "lower_is_better",
        "unit": "score"
      }
    ]
  },
  "outcomes": [
    {
      "task_id": "Q-001",
      "probability": 0.8,
      "outcome": 1
    }
  ],
  "limitations": [
    "Illustrative record; not an empirical result."
  ]
}
```

## Use the shared helper

The same file supports Node.js tests and browser use:

```js
// Browser: load report-schema.js before the benchmark runner.
const report = BenchmarkReportSchema.createReport(input);

// Node.js:
const schema = require("./report-schema.js");
const errors = schema.validateReport(report);
const normalized = schema.normalizeReport(report);
```

- `createReport(input)` builds a canonical report and throws when required fields are invalid.
- `validateReport(report)` returns a list of validation errors.
- `normalizeReport(report)` returns a common internal representation. It also reads legacy v0.x accuracy reports so older exports remain importable.

## Versioning and migration

- Add optional, non-breaking metadata without changing the meaning of existing fields.
- If a field's meaning, requiredness or structure changes incompatibly, publish a new schema version.
- Keep legacy readers while migration is practical; do not silently reinterpret old data.
- Keep benchmark version separate from report schema version. A task-set change is a benchmark-version change, not automatically a schema change.
- Preserve raw report exports. Normalization is a read-time compatibility layer, not a destructive migration.

## Research integrity

A valid JSON report is not automatically a valid experiment. The schema checks structure, not construct validity, task quality, prompt fidelity, model identity or protocol compliance. Those must be documented and reviewed by each benchmark series.


## Provider-neutral execution engine

The shared execution layer separates task definitions, model execution and scoring:

- `adapter-contract.js` validates the small adapter interface.
- `executor.js` runs a versioned task list sequentially and emits the canonical report schema.
- `manual-adapter.js` makes human-entered outputs a first-class execution mode.
- `executor.test.js` covers ordering, duplicate IDs, adapter errors, fail-fast behaviour and manual execution.

An adapter has a stable `id` and a `run({ task, model, settings, signal })` method. It returns `{ output, metadata }`. No provider SDK, network request or API key is required by the core.

A benchmark supplies an evaluator and a summary function:

```js
const { runExperiment } = require("./executor.js");

const result = await runExperiment({
  benchmark: { id: "AGI-FL-EXAMPLE-001", version: "0.1.0" },
  tasks,
  adapter,
  model: { provider: "local", model_version: "model-tag" },
  settings: { temperature: 0 },
  seed: 42,
  protocol: { prompt_version: "prompt-v1" },
  evaluate: ({ task, output }) => scoreOneTask(task, output),
  summarize: ({ outcomes }) => summarizeOutcomes(outcomes)
});

// Preserve both artifacts: the canonical report and execution-level raw records.
console.log(result.report, result.execution);
```

The evaluator returns one outcome object per task. The summary function returns a `results` object containing `primary_metric` and `metrics`, matching report schema v1.0.0. Tasks run sequentially in their declared order. Adapter failures become explicit error outcomes; there are no implicit retries. Set `stopOnError: true` for fail-fast execution. An optional AbortSignal can stop work between tasks.

### Manual adapter

```js
const { createManualAdapter } = require("./manual-adapter.js");
const adapter = createManualAdapter(async ({ task }) => {
  return await collectHumanResponse(task.prompt);
});
```

### Privacy and adapter safety

- The core performs no telemetry and uploads no prompts, outputs or reports.
- Adapters should not log secrets or send task content to a remote service without the operator's explicit choice.
- Keep credentials outside source control; never place API keys in benchmark task files, reports or committed examples.
- Record provider/model identity and execution settings where known. Mark unavailable metadata as unknown rather than guessing.
- Raw outputs are returned in the execution artifact; treat them as potentially sensitive and store/share them deliberately.
- A successful run means the protocol executed and produced a structurally valid report. It does not validate the benchmark's scientific construct or establish general intelligence.


## Optional local Ollama adapter

The core includes an optional Ollama adapter for contributors who run Ollama on their own machine. It uses the local `/api/chat` endpoint, disables streaming for deterministic response handling, forwards cancellation, and records token/duration metadata when Ollama returns it.

```js
const { createOllamaAdapter } = require("./ollama-adapter.js");

const adapter = createOllamaAdapter({
  model: "your-installed-model",
  systemPrompt: "Follow the benchmark protocol exactly."
});

const result = await runExperiment({
  // benchmark, tasks, model, evaluate and summarize as in the example above
  adapter
});
```

The adapter accepts only loopback base URLs (`localhost`, `127.0.0.1` or `::1`); it does not send tasks to a remote inference host. It has no API-key field and makes no telemetry requests. The default prompt removes common reference-answer fields such as `expected`, `answer_key`, `outcome` and `correct`; benchmark authors should still review custom `buildPrompt` functions to ensure they do not leak labels or answer keys.

### Browser access

When using the GitHub Pages interface, the browser contacts Ollama on the contributor's own computer. Ollama may require its allowed-origin setting to include the GitHub Pages origin. On Windows, configure `OLLAMA_ORIGINS` for `https://boutsoniya.github.io` in the user's environment and restart Ollama. Do not expose Ollama's port to the public internet. If local CORS or browser restrictions are inconvenient, run the adapter from a local Node.js script instead.

This adapter is optional. The manual adapter remains the default path and no model download, installation, account, payment or remote service is required by AGI Field Lab.
