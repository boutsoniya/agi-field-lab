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

async function score() {
  if (!suite) return;
  const answers = collect();
  const answerById = new Map(answers.map(item => [item.task_id, item.order]));
  const adapter = window.BenchmarkManualAdapter.createManualAdapter(async ({ task }) => answerById.get(task.id) || []);
  const metadata = {
    provider: document.querySelector("#provider").value.trim() || "manual",
    model_version: document.querySelector("#model").value.trim() || "human-operated",
    temperature: document.querySelector("#temperature").value.trim() || null,
    tool_access: document.querySelector("#tools").value.trim() || null
  };
  const result = await window.BenchmarkExecutor.runExperiment({
    benchmark: { id: suite.benchmark_id, version: suite.version, capability: "multi_step_constraint_reasoning" },
    tasks: suite.tasks, adapter, model: metadata, seed: suite.seed,
    protocol: { task_count: suite.task_count, generation: suite.generation, description: "Seeded five-item precedence puzzles; exact-order scoring; human-entered model outputs." },
    evaluate: ({ task, output }) => window.ConstraintReasoning.scoreAnswers([task], [{ task_id: task.id, order: output }]).outcomes[0],
    summarize: ({ outcomes }) => {
      const correct = outcomes.filter(item => item.correct === true).length;
      const metric = { id: "exact_order_accuracy", label: "Exact-order accuracy", value: Math.round(correct / outcomes.length * 100), direction: "higher_is_better", unit: "%" };
      return { results: { primary_metric: metric, metrics: [metric] } };
    },
    limitations: suite.limitations
  });
  latestReport = result.report;
  const outcomes = latestReport.outcomes;
  const correct = outcomes.filter(item => item.correct === true).length;
  document.querySelector("#scoreValue").textContent = `${correct} / ${outcomes.length} · ${Math.round(correct / outcomes.length * 100)}%`;
  document.querySelector("#resultText").textContent = `Seed ${suite.seed}; ${suite.task_count} puzzles. A task passes only when all five items are in the unique valid order.`;
  document.querySelector("#details").innerHTML = outcomes.map(outcome =>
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
