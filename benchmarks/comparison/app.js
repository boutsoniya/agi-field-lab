"use strict";

let latestSummary = null;
const fileInput = document.querySelector("#files");
const statusNode = document.querySelector("#importStatus");

async function analyzeFiles() {
  const files = Array.from(fileInput.files || []);
  if (!files.length) {
    statusNode.textContent = "Choose at least one JSON report first.";
    return;
  }
  const reports = [];
  const fileErrors = [];
  for (const file of files) {
    try {
      reports.push(JSON.parse(await file.text()));
    } catch (error) {
      fileErrors.push(`${file.name}: invalid JSON (${error.message})`);
    }
  }
  latestSummary = window.BenchmarkComparison.summarizeReports(reports);
  renderSummary(latestSummary, fileErrors);
}

function renderSummary(summary, fileErrors) {
  document.querySelector("#results").classList.remove("hidden");
  document.querySelector("#accepted").textContent = summary.accepted_reports;
  document.querySelector("#rejected").textContent = summary.rejected_reports + fileErrors.length;
  document.querySelector("#groups").textContent = summary.summaries.length;
  const rows = summary.summaries.map(item => {
    const format = value => `${Number(value).toFixed(4)} ${escapeHTML(item.metric_unit)}`;
    const range = item.min_value === item.max_value ? format(item.min_value) : `${format(item.min_value)}–${format(item.max_value)}`;
    return `<tr><td><strong>${escapeHTML(item.provider)}</strong><br>${escapeHTML(item.model_version)}</td><td>${escapeHTML(item.metric_label)}<br><small>${escapeHTML(item.metric_direction.replaceAll("_"," "))}</small></td><td>${item.run_count}</td><td>${format(item.mean_value)}</td><td>${format(item.standard_deviation_value)}</td><td>${range}</td><td>${item.protocol_comparable ? "Comparable" : "Mixed settings"}</td></tr>`;
  }).join("");
  document.querySelector("#summaryRows").innerHTML = rows || '<tr><td colspan="7">No valid reports to compare.</td></tr>';
  document.querySelector("#taskDetails").innerHTML = summary.summaries.map(item => `
    <div class="run-card"><h3>${escapeHTML(item.provider)} · ${escapeHTML(item.model_version)}</h3>
    <p class="note">${escapeHTML(item.benchmark_id)} · v${escapeHTML(item.benchmark_version)} · ${item.metric_label} · ${item.run_count} run(s)</p>
    ${item.has_task_accuracy ? `<div class="table-wrap"><table><thead><tr><th>Task</th><th>Correct</th><th>Observed</th><th>Accuracy</th></tr></thead><tbody>${item.task_accuracy.map(task => `<tr><td>${escapeHTML(task.task_id)}</td><td>${task.correct}</td><td>${task.total}</td><td>${task.accuracy.toFixed(1)}%</td></tr>`).join("")}</tbody></table></div>` : '<p class="note">This report contains non-accuracy observations. Task-level correctness is not inferred or fabricated.</p>'}
    ${item.protocol_comparable ? "" : '<div class="warning">This group mixes experiment protocols. Do not interpret the aggregate as a controlled model comparison.</div>'}
    </div>`).join("") || '<p class="note">Import at least one valid report to see results.</p>';
  const invalidDetails = summary.invalid.flatMap(item => item.errors.map(error => `Report ${item.index + 1}: ${error}`)).concat(fileErrors);
  statusNode.innerHTML = `Analyzed ${summary.accepted_reports} valid report(s); rejected ${summary.rejected_reports + fileErrors.length}.` +
    (invalidDetails.length ? `<div class="error">${invalidDetails.map(escapeHTML).join("<br>")}</div>` : "");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function download(content, type, filename) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

document.querySelector("#analyze").addEventListener("click", analyzeFiles);
document.querySelector("#clear").addEventListener("click", () => {
  latestSummary = null;
  fileInput.value = "";
  document.querySelector("#results").classList.add("hidden");
  statusNode.textContent = "Results cleared.";
});
document.querySelector("#exportJson").addEventListener("click", () => {
  if (latestSummary) download(JSON.stringify(latestSummary, null, 2), "application/json", "agi-field-lab-comparison.json");
});
document.querySelector("#exportCsv").addEventListener("click", () => {
  if (latestSummary) download(window.BenchmarkComparison.toCSV(latestSummary), "text/csv", "agi-field-lab-comparison.csv");
});
