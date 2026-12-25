"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BenchmarkReportSchema = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DIRECTIONS = ["higher_is_better", "lower_is_better"];

  function validateReport(report) {
    const errors = [];
    if (!report || typeof report !== "object") return ["Report must be an object."];
    if (report.schema_version !== "1.0.0") errors.push("schema_version must be 1.0.0.");
    if (!report.benchmark || typeof report.benchmark.id !== "string" || !report.benchmark.id) errors.push("benchmark.id is required.");
    if (!report.benchmark || typeof report.benchmark.version !== "string" || !report.benchmark.version) errors.push("benchmark.version is required.");
    if (!report.run || typeof report.run.id !== "string" || !report.run.id) errors.push("run.id is required.");
    if (!report.model || typeof report.model !== "object") errors.push("model metadata is required.");
    const primary = report.results && report.results.primary_metric;
    if (!primary || typeof primary.id !== "string" || !primary.id ||
        typeof primary.label !== "string" || !primary.label ||
        !Number.isFinite(primary.value) || !DIRECTIONS.includes(primary.direction) ||
        typeof primary.unit !== "string") errors.push("results.primary_metric is invalid.");
    if (!Array.isArray(report.results && report.results.metrics)) errors.push("results.metrics must be an array.");
    else report.results.metrics.forEach((metric,index)=>{
      if(!metric||typeof metric.id!=="string"||!metric.id||typeof metric.label!=="string"||!metric.label||
        !Number.isFinite(metric.value)||!DIRECTIONS.includes(metric.direction)||typeof metric.unit!=="string")
        errors.push(`results.metrics[${index}] is invalid.`);
    });
    if (!Array.isArray(report.outcomes) || report.outcomes.length === 0) errors.push("outcomes must be a non-empty array.");
    else {
      const ids = new Set();
      for (const [index, outcome] of report.outcomes.entries()) {
        if (!outcome || typeof outcome.task_id !== "string" || !outcome.task_id) {
          errors.push(`outcomes[${index}].task_id is required.`);
          continue;
        }
        if (ids.has(outcome.task_id)) errors.push(`outcomes[${index}].task_id is duplicated.`);
        ids.add(outcome.task_id);
        if (outcome.correct !== undefined && typeof outcome.correct !== "boolean") errors.push(`outcomes[${index}].correct must be boolean when provided.`);
      }
    }
    return errors;
  }

  function normalizeReport(report) {
    if (report && report.schema_version === "1.0.0") {
      const errors = validateReport(report);
      if (errors.length) return { errors };
      const metric = report.results.primary_metric;
      return {
        errors: [],
        benchmark_id: report.benchmark.id,
        benchmark_version: report.benchmark.version,
        capability: report.benchmark.capability || null,
        model: report.model,
        metric,
        metrics: report.results.metrics,
        outcomes: report.outcomes,
        evaluated_at: report.run.evaluated_at || null,
        protocol: { ...(report.run.protocol || {}), temperature: report.run.protocol?.temperature ?? report.model.temperature ?? null, tool_access: report.run.protocol?.tool_access ?? report.model.tool_access ?? null },
        limitations: report.limitations || []
      };
    }

    // Backward-compatible reader for the original v0.x percentage report.
    const errors = [];
    if (!report || typeof report !== "object") return { errors: ["Report must be an object."] };
    if (typeof report.benchmark_id !== "string" || !report.benchmark_id) errors.push("benchmark_id is required.");
    if (typeof report.version !== "string" || !report.version) errors.push("version is required.");
    if (!report.model || typeof report.model !== "object") errors.push("model metadata is required.");
    if (!report.score || !Number.isFinite(report.score.percentage) ||
        !Number.isInteger(report.score.correct) || !Number.isInteger(report.score.total) ||
        report.score.total <= 0 || report.score.correct < 0 || report.score.correct > report.score.total) errors.push("score fields are invalid.");
    if (!Array.isArray(report.outcomes) || report.outcomes.length === 0) errors.push("outcomes must be a non-empty array.");
    else {
      const ids = new Set();
      for (const [i, item] of report.outcomes.entries()) {
        if (!item || typeof item.task_id !== "string" || !item.task_id) errors.push(`outcomes[${i}].task_id is required.`);
        else if (ids.has(item.task_id)) errors.push(`outcomes[${i}].task_id is duplicated.`);
        else ids.add(item.task_id);
        if (item && typeof item.correct !== "boolean") errors.push(`outcomes[${i}].correct must be boolean.`);
      }
    }
    if (errors.length) return { errors };
    return {
      errors: [],
      benchmark_id: report.benchmark_id,
      benchmark_version: report.version,
      capability: report.capability || null,
      model: report.model,
      metric: { id: "accuracy", label: "Accuracy", value: report.score.percentage, direction: "higher_is_better", unit: "%" },
      metrics: [{ id: "accuracy", label: "Accuracy", value: report.score.percentage, direction: "higher_is_better", unit: "%" }],
      outcomes: report.outcomes,
      evaluated_at: report.evaluated_at || report.created_at || null,
      protocol: { temperature: report.model.temperature ?? null, tool_access: report.model.tool_access ?? null, description: report.evaluation_protocol || report.protocol || null },
      limitations: report.limitations || []
    };
  }

  function createReport(input) {
    const report = {
      schema_version: "1.0.0",
      benchmark: input.benchmark,
      run: input.run,
      model: input.model,
      results: input.results,
      outcomes: input.outcomes,
      limitations: input.limitations || []
    };
    const errors = validateReport(report);
    if (errors.length) throw new TypeError(errors.join(" "));
    return report;
  }

  return { validateReport, normalizeReport, createReport };
});
