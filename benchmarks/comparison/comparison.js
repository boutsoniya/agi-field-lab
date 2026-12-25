"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BenchmarkComparison = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function validateReport(report) {
    const errors = [];
    if (!report || typeof report !== "object") return ["Report must be an object."];
    if (typeof report.benchmark_id !== "string" || !report.benchmark_id) errors.push("benchmark_id is required.");
    if (typeof report.version !== "string" || !report.version) errors.push("version is required.");
    if (!report.model || typeof report.model !== "object") errors.push("model metadata is required.");
    if (!report.score || !Number.isFinite(report.score.percentage) ||
        !Number.isInteger(report.score.correct) || !Number.isInteger(report.score.total) ||
        report.score.total <= 0 || report.score.correct < 0 ||
        report.score.correct > report.score.total) errors.push("score fields are invalid.");
    if (!Array.isArray(report.outcomes) || report.outcomes.length === 0) {
      errors.push("outcomes must be a non-empty array.");
    } else {
      const ids = new Set();
      for (const [index, outcome] of report.outcomes.entries()) {
        if (!outcome || typeof outcome.task_id !== "string" || !outcome.task_id) {
          errors.push(`outcomes[${index}].task_id is required.`);
          continue;
        }
        if (ids.has(outcome.task_id)) errors.push(`outcomes[${index}].task_id is duplicated.`);
        ids.add(outcome.task_id);
        if (typeof outcome.correct !== "boolean") errors.push(`outcomes[${index}].correct must be boolean.`);
      }
    }
    return errors;
  }

  function protocolKey(model) {
    return JSON.stringify({
      temperature: model.temperature ?? null,
      tool_access: model.tool_access ?? null
    });
  }

  function summarizeReports(reports) {
    if (!Array.isArray(reports)) throw new TypeError("reports must be an array.");
    const invalid = [];
    const valid = [];
    reports.forEach((report, index) => {
      const errors = validateReport(report);
      if (errors.length) invalid.push({ index, errors });
      else valid.push(report);
    });

    const groups = new Map();
    for (const report of valid) {
      const model = report.model;
      const key = JSON.stringify([
        report.benchmark_id,
        report.version,
        model.provider ?? "Unspecified provider",
        model.model_version ?? "Unspecified model"
      ]);
      if (!groups.has(key)) {
        groups.set(key, {
          benchmark_id: report.benchmark_id,
          benchmark_version: report.version,
          provider: model.provider ?? "Unspecified provider",
          model_version: model.model_version ?? "Unspecified model",
          runs: [],
          protocol_variants: new Set()
        });
      }
      const group = groups.get(key);
      group.runs.push(report);
      group.protocol_variants.add(protocolKey(model));
    }

    const summaries = Array.from(groups.values()).map(group => {
      const percentages = group.runs.map(run => run.score.percentage);
      const mean = percentages.reduce((sum, value) => sum + value, 0) / percentages.length;
      const variance = percentages.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / percentages.length;
      const taskIds = Array.from(new Set(group.runs.flatMap(run => run.outcomes.map(item => item.task_id)))).sort();
      const taskAccuracy = taskIds.map(taskId => {
        const observations = group.runs.flatMap(run => run.outcomes.filter(item => item.task_id === taskId));
        const correct = observations.filter(item => item.correct).length;
        return { task_id: taskId, correct, total: observations.length, accuracy: observations.length ? correct / observations.length * 100 : 0 };
      });
      return {
        benchmark_id: group.benchmark_id,
        benchmark_version: group.benchmark_version,
        provider: group.provider,
        model_version: group.model_version,
        run_count: group.runs.length,
        mean_percentage: Number(mean.toFixed(2)),
        standard_deviation: Number(Math.sqrt(variance).toFixed(2)),
        min_percentage: Math.min(...percentages),
        max_percentage: Math.max(...percentages),
        protocol_variant_count: group.protocol_variants.size,
        protocol_comparable: group.protocol_variants.size === 1,
        task_accuracy: taskAccuracy,
        runs: group.runs.map(run => ({
          evaluated_at: run.evaluated_at ?? null,
          percentage: run.score.percentage,
          correct: run.score.correct,
          total: run.score.total,
          temperature: run.model.temperature ?? null,
          tool_access: run.model.tool_access ?? null
        }))
      };
    }).sort((a, b) => a.provider.localeCompare(b.provider) || a.model_version.localeCompare(b.model_version));

    return { accepted_reports: valid.length, rejected_reports: invalid.length, invalid, summaries };
  }

  function toCSV(summary) {
    const rows = [["benchmark_id", "benchmark_version", "provider", "model_version", "run_count", "mean_percentage", "standard_deviation", "min_percentage", "max_percentage", "protocol_comparable"]];
    for (const item of summary.summaries) {
      rows.push([
        item.benchmark_id, item.benchmark_version, item.provider, item.model_version,
        item.run_count, item.mean_percentage, item.standard_deviation,
        item.min_percentage, item.max_percentage, item.protocol_comparable
      ]);
    }
    return rows.map(row => row.map(value => {
      const text = String(value ?? "");
      return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    }).join(",")).join("\n");
  }

  return { validateReport, summarizeReports, toCSV };
});
