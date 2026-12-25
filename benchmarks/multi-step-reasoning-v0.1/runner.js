"use strict";

let suite = null;
let latestReport = null;
const root = document.querySelector("#tasks");

function generate() {
  const seed = Number(document.querySelector("#seed").value);
  const count = Number(document.querySelector("#count").value);
  try {
    suite = window.ConstraintReasoning.generateSuite(seed, count);
    latestReport = null;
    renderTasks();
    document.querySelector("#score").disabled = false;
    document.querySelector("#status").textContent = `Generated ${count} puzzles with seed ${seed}. Save the seed to reproduce this set.`;
    document.querySelector("#result").classList.remove("show");
  } catch (error) {
    document.querySelector("#status").textContent = error.message;
    document.querySelector("#score").disabled = true;
  }
}

function renderTasks() {
  root.innerHTML = suite.tasks.map((task, index) => `
    <article class="task" data-task="${task.id}">
      <div class="task-title"><strong>PUZZLE ${index + 1} · ${task.id}</strong><span>${task.constraints.length} constraints</span></div>
      <p><strong>Arrange these five activities in a valid order:</strong></p>
      <div class="items">${task.items.map(item => `<span>${item}</span>`).join("")}</div>
      <ol>${task.constraints.map(rule => `<li>${rule.text}</li>`).join("")}</ol>
      <label class="answer-label">Your proposed order (left to right)</label>
      <div class="slots">${task.items.map((_, slot) => `<select data-slot="${slot}" aria-label="Position ${slot + 1} for ${task.id}"><option value="">Choose item</option>${task.items.map(item => `<option value="${item}">${item}</option>`).join("")}</select>`).join("")}</div>
      <p class="feedback" hidden></p>
    </article>`).join("");
}

function collect() {
  return suite.tasks.map(task => {
    const card = root.querySelector(`[data-task="${task.id}"]`);
    return {
      task_id: task.id,
      order: Array.from(card.querySelectorAll("select")).map(select => select.value).filter(Boolean)
    };
  });
}

function score() {
  const result = window.ConstraintReasoning.scoreAnswers(suite.tasks, collect());
  const metadata = {
    provider: document.querySelector("#provider").value.trim() || null,
    model_version: document.querySelector("#model").value.trim() || null,
    temperature: document.querySelector("#temperature").value.trim() || null,
    tool_access: document.querySelector("#tools").value.trim() || null
  };
  latestReport = window.BenchmarkReportSchema.createReport({
    benchmark: { id: suite.benchmark_id, version: suite.version, capability: "multi_step_constraint_reasoning" },
    run: { id: "mr001-" + suite.seed + "-" + Date.now(), seed: suite.seed, evaluated_at: new Date().toISOString(),
      protocol: { task_count: suite.task_count, generation: suite.generation, description: "Seeded five-item precedence puzzles; exact-order scoring; human-entered model outputs." } },
    model: metadata,
    results: { primary_metric: { id: "exact_order_accuracy", label: "Exact-order accuracy", value: result.percentage, direction: "higher_is_better", unit: "%" },
      metrics: [{ id: "exact_order_accuracy", label: "Exact-order accuracy", value: result.percentage, direction: "higher_is_better", unit: "%" }] },
    outcomes: result.outcomes.map(outcome => ({ task_id: outcome.task_id, correct: outcome.correct, submitted_order: outcome.submitted_order })),
    limitations: suite.limitations
  });
  document.querySelector("#scoreValue").textContent = `${result.correct} / ${result.total} · ${result.percentage}%`;
  document.querySelector("#resultText").textContent = `Seed ${suite.seed}; ${suite.task_count} puzzles. A task passes only when all five items are in the unique valid order.`;
  document.querySelector("#details").innerHTML = result.outcomes.map(outcome =>
    `<p class="feedback ${outcome.correct ? "pass" : "fail"}">${outcome.task_id}: ${outcome.correct ? "PASS" : "NOT PASSED"} · Reference order: ${outcome.expected_order.join(" → ")}</p>`
  ).join("");
  document.querySelector("#result").classList.add("show");
  document.querySelector("#result").scrollIntoView({ behavior: "smooth", block: "start" });
}

function download() {
  if (!latestReport) return;
  const blob = new Blob([JSON.stringify(latestReport, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `agi-field-lab-mr-001-seed-${suite.seed}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

document.querySelector("#generate").addEventListener("click", generate);
document.querySelector("#score").addEventListener("click", score);
document.querySelector("#export").addEventListener("click", download);
document.querySelector("#regenerate").addEventListener("click", generate);
generate();
