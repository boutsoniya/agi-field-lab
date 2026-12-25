"use strict";

let currentSuite = null;
let latestReport = null;
const taskRoot = document.querySelector("#tasks");
const resultPanel = document.querySelector("#result");

function generate() {
  const seed = Number(document.querySelector("#seed").value);
  const count = Number(document.querySelector("#count").value);
  try {
    currentSuite = window.BenchmarkV03.generateSuite(seed, count);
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
      <div class="task-head"><span>TASK ${index + 1} · ${task.id}</span><span>${task.task_group.toUpperCase().replace("_"," ")}</span></div>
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

async function score() {
  if (!currentSuite) return;
  const answerById = new Map(collectAnswers().map(item => [item.task_id, item.answer]));
  const adapter = window.BenchmarkManualAdapter.createManualAdapter(async ({ task }) => answerById.get(task.id) || {});
  const model = {
    provider: document.querySelector("#provider").value.trim() || "manual",
    model_version: document.querySelector("#model").value.trim() || "human-operated",
    temperature: document.querySelector("#temperature").value.trim() || null,
    tool_access: document.querySelector("#tools").value.trim() || null
  };
  const result = await window.BenchmarkExecutor.runExperiment({
    benchmark: { id: currentSuite.benchmark_id, version: currentSuite.version, capability: "compositional_generalisation" },
    tasks: currentSuite.tasks, adapter, model, seed: currentSuite.seed,
    protocol: { task_count: currentSuite.task_count, generation: currentSuite.generation, description: "Seeded task generation; adjacent inverse turns filtered; short and long sequence groups scored separately." },
    evaluate: ({ task, output }) => ({ ...window.BenchmarkScoring.scoreAnswers([task], [{ task_id: task.id, answer: output }]).outcomes[0], task_group: task.task_group }),
    summarize: ({ outcomes }) => {
      const metricFor = (items, id, label) => {
        const completed = items.filter(item => item.status !== "error");
        if (!completed.length) throw new Error("No completed tasks for " + label + ".");
        const correct = completed.filter(item => item.correct === true).length;
        return { id, label, value: correct / completed.length * 100, direction: "higher_is_better", unit: "%" };
      };
      const metrics = [
        metricFor(outcomes, "exact_match_accuracy_overall", "Overall exact-match accuracy"),
        metricFor(outcomes.filter(item => item.task_group === "short_sequence"), "exact_match_accuracy_short", "Short-sequence exact-match accuracy"),
        metricFor(outcomes.filter(item => item.task_group === "long_sequence"), "exact_match_accuracy_long", "Long-sequence exact-match accuracy")
      ];
      return { results: { primary_metric: metrics[0], metrics } };
    },
    limitations: currentSuite.limitations
  });
  latestReport = result.report;
  const outcomes = latestReport.outcomes;
  const correct = outcomes.filter(item => item.correct === true).length;
  const percentage = Math.round(correct / outcomes.length * 100);
  const short = outcomes.filter(item => item.task_group === "short_sequence");
  const long = outcomes.filter(item => item.task_group === "long_sequence");
  const shortAccuracy = Math.round(short.filter(item => item.correct).length / short.length * 100);
  const longAccuracy = Math.round(long.filter(item => item.correct).length / long.length * 100);
  document.querySelector("#scoreValue").textContent = `${correct} / ${outcomes.length} · ${percentage}%`;
  document.querySelector("#groupMetrics").innerHTML = `<div class="metric"><span>Short sequences · ${short.length} tasks</span><strong>${shortAccuracy}%</strong></div><div class="metric"><span>Long sequences · ${long.length} tasks</span><strong>${longAccuracy}%</strong></div>`;
  document.querySelector("#summary").textContent = `Benchmark v${currentSuite.version}; seed ${currentSuite.seed}; ${currentSuite.task_count} tasks. Short and long sequence results are reported separately.`;
  document.querySelector("#taskResults").innerHTML = outcomes.map(item =>
    `<p class="feedback ${item.correct ? "correct" : "incorrect"}">${item.task_id} · ${item.task_group}: ${item.correct ? "PASS" : "REVIEW"} · expected (${item.expected.x}, ${item.expected.y}, ${item.expected.d})</p>`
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
  link.download = `agi-field-lab-cg-003-seed-${currentSuite.seed}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

document.querySelector("#generate").addEventListener("click", generate);
document.querySelector("#score").addEventListener("click", score);
document.querySelector("#reset").addEventListener("click", reset);
document.querySelector("#export").addEventListener("click", exportReport);
generate();
