"use strict";

(function (root, factory) {
  const schema = typeof module !== "undefined" && module.exports
    ? require("./report-schema.js")
    : root.BenchmarkReportSchema;
  const contract = typeof module !== "undefined" && module.exports
    ? require("./adapter-contract.js")
    : root.BenchmarkAdapterContract;
  const api = factory(schema, contract);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BenchmarkExecutor = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (schema, contract) {
  let runSequence = 0;

  function createRunId(now) {
    runSequence += 1;
    return "run-" + now.getTime() + "-" + runSequence;
  }

  function validateTasks(tasks) {
    if (!Array.isArray(tasks) || tasks.length === 0) throw new TypeError("tasks must be a non-empty array.");
    const ids = new Set();
    tasks.forEach((task, index) => {
      if (!task || typeof task !== "object" || typeof task.id !== "string" || !task.id.trim()) {
        throw new TypeError("tasks[" + index + "].id is required.");
      }
      if (ids.has(task.id)) throw new TypeError("Duplicate task id: " + task.id);
      ids.add(task.id);
    });
  }

  function abortError() {
    const error = new Error("Experiment was cancelled.");
    error.name = "AbortError";
    return error;
  }

  async function runExperiment(options) {
    if (!options || typeof options !== "object") throw new TypeError("options must be an object.");
    const {
      benchmark, tasks, adapter, model, settings = {}, seed = null, protocol = {},
      evaluate, summarize, limitations = [], signal, onTaskComplete,
      stopOnError = false, now = () => new Date(), runId
    } = options;

    if (!benchmark || typeof benchmark.id !== "string" || !benchmark.id ||
        typeof benchmark.version !== "string" || !benchmark.version) {
      throw new TypeError("benchmark.id and benchmark.version are required.");
    }
    validateTasks(tasks);
    const adapterErrors = contract.validateAdapter(adapter);
    if (adapterErrors.length) throw new TypeError(adapterErrors.join(" "));
    if (!model || typeof model !== "object" || Array.isArray(model)) throw new TypeError("model metadata is required.");
    if (typeof evaluate !== "function") throw new TypeError("evaluate must be a function.");
    if (typeof summarize !== "function") throw new TypeError("summarize must be a function.");

    const startedAt = now();
    const id = runId || createRunId(startedAt);
    const outcomes = [];
    const executionRecords = [];
    let cancelled = false;

    for (let index = 0; index < tasks.length; index += 1) {
      if (signal && signal.aborted) {
        cancelled = true;
        break;
      }
      const task = tasks[index];
      const taskStartedAt = now();
      try {
        const raw = await adapter.run({ task, model, settings, signal });
        const result = contract.normalizeResult(raw);
        const evaluated = await evaluate({ task, output: result.output, metadata: result.metadata, index });
        if (!evaluated || typeof evaluated !== "object" || Array.isArray(evaluated)) {
          throw new TypeError("evaluate must return an outcome object.");
        }
        if (evaluated.task_id !== undefined && evaluated.task_id !== task.id) {
          throw new TypeError("evaluate returned a task_id that does not match the current task.");
        }
        const outcome = { ...evaluated, task_id: task.id };
        outcomes.push(outcome);
        executionRecords.push({
          task_id: task.id,
          status: "completed",
          output: result.output,
          adapter_metadata: result.metadata,
          duration_ms: Math.max(0, now().getTime() - taskStartedAt.getTime())
        });
      } catch (error) {
        const failure = {
          task_id: task.id,
          status: "error",
          error: { name: error && error.name ? error.name : "Error", message: error && error.message ? error.message : String(error) }
        };
        outcomes.push(failure);
        executionRecords.push({
          task_id: task.id,
          status: "error",
          error: failure.error,
          duration_ms: Math.max(0, now().getTime() - taskStartedAt.getTime())
        });
        if (stopOnError) throw error;
      }
      if (typeof onTaskComplete === "function") {
        await onTaskComplete({
          task,
          outcome: outcomes[outcomes.length - 1],
          record: executionRecords[executionRecords.length - 1],
          completed: outcomes.length,
          total: tasks.length
        });
      }
    }

    if (cancelled && outcomes.length === 0) throw abortError();
    if (outcomes.length === 0) throw new Error("Experiment produced no outcomes.");

    const completedAt = now();
    const summary = await summarize({ outcomes, tasks, executionRecords, cancelled });
    const execution = {
      run_id: id,
      adapter_id: adapter.id,
      started_at: startedAt.toISOString(),
      completed_at: completedAt.toISOString(),
      cancelled,
      status: cancelled ? "cancelled" : summary === null ? "incomplete" : "completed",
      outcomes,
      records: executionRecords
    };
    if (summary === null) {
      return { report: null, execution };
    }
    if (!summary || typeof summary !== "object" || !summary.results) {
      throw new TypeError("summarize must return an object containing results, or null to indicate that no valid score is available.");
    }
    const report = schema.createReport({
      benchmark,
      run: {
        id,
        seed,
        evaluated_at: completedAt.toISOString(),
        protocol: {
          ...protocol,
          adapter_id: adapter.id,
          execution_order: "sequential",
          completed_task_count: executionRecords.filter(item => item.status === "completed").length,
          failed_task_count: executionRecords.filter(item => item.status === "error").length,
          invalid_response_count: outcomes.filter(item => item.response_status === "invalid_format").length,
          cancelled
        }
      },
      model: { ...model, provider: model.provider || adapter.id },
      results: summary.results,
      outcomes,
      limitations: [...limitations, ...(cancelled ? ["Run was cancelled before all tasks completed."] : [])]
    });

    return { report, execution };
  }

  return { runExperiment, validateTasks };
});
