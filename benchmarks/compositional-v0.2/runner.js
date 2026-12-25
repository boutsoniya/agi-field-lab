"use strict";

let currentSuite = null;
let latestReport = null;
const taskRoot = document.querySelector("#tasks");
const resultPanel = document.querySelector("#result");

function generate() {
  const seed = Number(document.querySelector("#seed").value);
  const count = Number(document.querySelector("#count").value);
  try {
    currentSuite = window.BenchmarkV02.generateSuite(seed, count);
    latestReport = null;
    resultPanel.classList.remove("show");
    renderTasks();
    document.querySelector("#score").disabled = false;
    document.querySelector("#seedStatus").textContent =
      `Generated ${currentSuite.task_count} tasks with seed ${currentSuite.seed}. Record both to reproduce this set.`;
  } catch (error) {
    document.querySelector("#seedStatus").textContent = error.message;
    document.querySelector("#score").disabled = true;
  }
}

function renderTasks() {
  taskRoot.innerHTML = currentSuite.tasks.map((task, index) => `
    <article class="task" data-task="${task.id}">
      <div class="task-head"><span>TASK ${index + 1} · ${task.id}</span><span>GENERATED EVALUATION</span></div>
      <p>Starting state: <strong>(${task.start.x}, ${task.start.y}, ${task.start.d})</strong></p>
      <pre>${task.operations}</pre>
      <div class="answer-grid">
        <label>Final x<input type="number" step="1" data-field="x" aria-label="Final x for ${task.id}"></label>
        <label>Final y<input type="number" step="1" data-field="y" aria-label="Final y for ${task.id}"></label>
        <label>Final direction<select data-field="d" aria-label="Final direction for ${task.id}"><option value="">Choose</option>${window.BenchmarkScoring.DIRECTIONS.map(direction => `<option value="${direction}">${direction}</option>`).join("")}</select></label>
      </div>
      <div class="feedback" hidden></div>
    </article>`).join("");
}

function collectAnswers() {
  return currentSuite.tasks.map(task => {
    const card = taskRoot.querySelector(`[data-task="${task.id}"]`);
    const x = card.querySelector('[data-field="x"]').value;
    const y = card.querySelector('[data-field="y"]').value;
    const d = card.querySelector('[data-field="d"]').value;
    return { task_id: task.id, answer: { x: x === "" ? null : Number(x), y: y === "" ? null : Number(y), d: d || null } };
  });
}

function score() {
  if (!currentSuite) return;
  const result = window.BenchmarkScoring.scoreAnswers(currentSuite.tasks, collectAnswers());
  const model = {
    provider: document.querySelector("#provider").value.trim() || null,
    model_version: document.querySelector("#model").value.trim() || null,
    temperature: document.querySelector("#temperature").value.trim() || null,
    tool_access: document.querySelector("#tools").value.trim() || null
  };
  latestReport = window.BenchmarkReportSchema.createReport({
    benchmark: { id: currentSuite.benchmark_id, version: currentSuite.version, capability: "compositional_generalisation" },
    run: { id: "cg002-" + currentSuite.seed + "-" + Date.now(), seed: currentSuite.seed, evaluated_at: new Date().toISOString(),
      protocol: { task_count: currentSuite.task_count, generation: currentSuite.generation, description: "Seeded task generation; deterministic rules; human-entered model outputs; exact-match state scoring." } },
    model,
    results: { primary_metric: { id: "exact_match_accuracy", label: "Exact-match accuracy", value: result.percentage, direction: "higher_is_better", unit: "%" },
      metrics: [{ id: "exact_match_accuracy", label: "Exact-match accuracy", value: result.percentage, direction: "higher_is_better", unit: "%" }] },
    outcomes: result.outcomes,
    limitations: currentSuite.limitations
  });
  document.querySelector("#scoreValue").textContent = `${result.correct} / ${result.total} · ${result.percentage}%`;
  document.querySelector("#summary").textContent =
    `Benchmark v${currentSuite.version}; seed ${currentSuite.seed}; ${currentSuite.task_count} generated tasks. This is one run on one generated task set.`;
  document.querySelector("#taskResults").innerHTML = result.outcomes.map(item =>
    `<p class="feedback ${item.correct ? "correct" : "incorrect"}">${item.task_id}: ${item.correct ? "PASS" : "REVIEW"} · expected (${item.expected.x}, ${item.expected.y}, ${item.expected.d})</p>`
  ).join("");
  resultPanel.classList.add("show");
  resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function reset() {
  taskRoot.querySelectorAll("input").forEach(input => { input.value = ""; });
  taskRoot.querySelectorAll("select").forEach(select => { select.value = ""; });
  taskRoot.querySelectorAll(".feedback").forEach(feedback => { feedback.hidden = true; });
  resultPanel.classList.remove("show");
  latestReport = null;
}

function exportReport() {
  if (!latestReport) return;
  const blob = new Blob([JSON.stringify(latestReport, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `agi-field-lab-cg-002-seed-${currentSuite.seed}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

document.querySelector("#generate").addEventListener("click", generate);
document.querySelector("#score").addEventListener("click", score);
document.querySelector("#reset").addEventListener("click", reset);
document.querySelector("#export").addEventListener("click", exportReport);
generate();
