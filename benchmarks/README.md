# Benchmark Lab

**Status: design and prototyping. No official leaderboard or validated model ranking is published yet.**

The Benchmark Lab is intended to host transparent, reproducible tasks that probe specific capabilities associated with intelligent behaviour. Its purpose is not to produce a single definitive AGI score.

## Evaluation principles

- Define the capability and task before choosing a metric.
- Keep task versions, scoring rubrics and test cases under version control.
- Prefer deterministic, executable checks when possible.
- Report raw outcomes and failure categories alongside aggregate metrics.
- Disclose model identifier/version, prompt, decoding settings, tools, date and execution environment.
- Separate model-generated grading from deterministic or human-reviewed grading.
- Test for leakage, memorisation, prompt sensitivity and trivial shortcuts.
- Publish limitations and negative results.

## Initial benchmark tracks

| Track | Capability under study | Example task family |
|---|---|---|
| Compositional generalisation | Combining familiar rules in unfamiliar combinations | Novel rule combinations |
| Multi-step reasoning | Maintaining valid intermediate steps | Constraint and state-transition problems |
| Memory and retrieval | Retaining and retrieving relevant information | Delayed recall with distractors |
| Calibration | Knowing when an answer is uncertain | Confidence against correctness |
| Causal reasoning | Distinguishing correlation from intervention | Counterfactual and intervention questions |
| Planning and tool choice | Selecting actions under constraints | Small deterministic planning worlds |

These are proposed tracks, not a claim that each task suite is implemented.

## Proposed task contract

Each task should eventually be represented by a versioned record containing:

- id: stable task identifier.
- version: immutable task version.
- capability: primary capability label.
- prompt or input: exact task input.
- expected answer or rubric: reference answer or scoring contract.
- scorer: deterministic scorer or explicitly described evaluator.
- metadata: provenance, licence, difficulty rationale and known limitations.

The first prototype is available at [`compositional-v0.1/`](./compositional-v0.1/). Its machine-readable task suite is `task-suite.json`; the browser interface and Node-compatible scorer share the same scoring contract. This prototype is intentionally small and is not a stable benchmark release.

## Multi-step constraint reasoning v0.1

The [browser prototype](./multi-step-reasoning-v0.1/) generates reproducible five-item ordering puzzles from a seed. Each puzzle publishes a set of pairwise precedence constraints and asks for the unique order satisfying all of them. The reference generator enumerates all 5! possible orders and only accepts a puzzle when exactly one solution remains. The scorer requires an exact ordering and exports reports compatible with the Comparison Lab.

This is a synthetic, narrow task family, not a validated general reasoning benchmark. It measures exact constraint satisfaction on five-item precedence puzzles; it does not inspect a model's reasoning process. It should not be described as a broad measure of reasoning or AGI.

Run its tests with:

```sh
node --test benchmarks/multi-step-reasoning-v0.1/generator.test.js
```

## Seeded compositional task generator v0.2

The [v0.2 browser prototype](./compositional-v0.2/) generates 5–100 deterministic tasks from an unsigned 32-bit seed. The generator builds each task record before passing it to the reference simulator, and its automated tests verify reproducibility and answer-key consistency. Each task composes two movement operations and two rotation operations in a seeded order, with a generated starting state. The generator uses a deterministic reference simulator to calculate answer keys. The same seed and task count reproduce the same suite.

This version improves task variation and reproducibility, but it is not yet a validated distribution-shift benchmark. It has no separate training split, uses a narrow grammar, and seed variation is not a calibrated difficulty scale. Record the seed, benchmark version, model version, prompt and decoding/tool settings with every run.

Run generator tests with:

```sh
node --test benchmarks/compositional-v0.2/generator.test.js
```

## Comparing repeated runs

The browser-based [Comparison Lab](./comparison/) imports canonical v1.0.0 reports and legacy accuracy reports. It groups repeated runs by benchmark, model, metric identity, direction and unit, then reports the mean, population standard deviation, range and protocol consistency. Task accuracy is shown only when the report contains explicit boolean correctness outcomes. It can export the summary as JSON or CSV.

All analysis runs locally in the browser; files are not uploaded. Reports with different temperature or tool-access settings are flagged as mixed-protocol groups. The summary is descriptive, not a leaderboard or a statistically powered model ranking. Use matched settings and report the number of runs.

Run its tests with:

```sh
node --test benchmarks/comparison/comparison.test.js
```

## Shared report contract v1.0.0

All benchmark families should follow the [shared benchmark core guide](./core/README.md) and emit the versioned [shared report schema](./core/report-schema.js). It standardises benchmark identity, run identity and seed, model metadata, protocol metadata, metric definitions, task-level outcomes and limitations. Each metric declares a stable ID, human-readable label, numeric value, direction (`higher_is_better` or `lower_is_better`) and unit.

The [Comparison Lab](./comparison/) reads both canonical v1.0.0 reports and legacy v0.x accuracy reports. Legacy reports are normalised as an accuracy metric so existing exports remain usable. Canonical reports may declare several metrics; the comparison tool groups each metric independently and never averages unlike metrics together. It only derives task accuracy when every observation explicitly contains a boolean correctness value.

All active browser benchmark runners now export canonical reports. Memory question identifiers are unique at outcome level; episode identifiers are retained separately. Calibration preserves Brier score, log loss, ECE and threshold accuracy as distinct metrics with their own directions and units. Calibration observations are not relabelled as correct/incorrect task accuracy. Existing compositional and multi-step task scores are represented as distinct exact-match accuracy metrics.

Run shared contract tests with:

```sh
node --test benchmarks/core/report-schema.test.js
node --test benchmarks/comparison/comparison.test.js
```

## Local validation

From the repository root, run the scorer tests with Node.js 22 or later:

```sh
node --test benchmarks/compositional-v0.1/scoring.test.js
```

The tests cover parity between browser task definitions and the JSON suite, task-schema validity, all reference answers, unsupported instructions, incomplete submissions, invalid values and duplicate task identifiers. An executable reference simulator recomputes each task's answer key from its written operations, including repeated instruction blocks. The browser runner uses the same pure scoring module as the tests.

## Result reporting

A result record should include benchmark and task-suite version; model/provider and exact model version where available; run date, environment and code revision; prompt and generation settings; tool access and external context; per-task outputs and scores; scorer type and human review; failures, exclusions and limitations.

Do not compare runs when these conditions differ without clearly explaining the differences.

## Release gates

A benchmark track should not be called stable until it has:

1. A written specification and documented intended construct.
2. Tests for scorer correctness and edge cases.
3. A documented dataset or generation procedure and licence.
4. Baseline runs with complete metadata.
5. Repeated-run analysis where stochasticity applies.
6. A limitations and contamination discussion.
7. Independent review or replication where feasible.

## What a score does not mean

A score on one task family measures performance under that task's conditions. It does not establish consciousness, human-level understanding, transfer to arbitrary domains, or the achievement of AGI.

## Memory and retrieval v0.1

The [Memory & Retrieval prototype](./memory-retrieval-v0.1/) creates seeded episodes containing four structured facts, two unrelated distractors and five recall questions. Each episode includes a question about a fact that was never provided; the expected response is `NOT PROVIDED`. The generator is deterministic for a given seed and episode count. The scorer normalizes case and whitespace, but otherwise uses exact matching. Reports include task-level outcomes and can be imported into the Comparison Lab.

The browser prototype stages the experiment as study, distractor and recall phases. It does not enforce a delay or prevent a participant from revisiting the study material, so protocol compliance is not guaranteed. Treat this as a short-term structured-recall micro-experiment, not a validated measure of long-term memory, retrieval-augmented generation, or general intelligence.

Run its tests with:

```sh
node --test benchmarks/memory-retrieval-v0.1/generator.test.js
```

## Calibration and uncertainty v0.2

The current [Calibration & Uncertainty v0.2 experiment](./calibration-v0.2/) generates 100–1,000 reproducible binary events across nine disclosed base-rate strata (10% through 90%). Each event is sampled independently from its stratum's Bernoulli process using a seeded pseudo-random generator. Participants see the historical frequency and forecast the next event before the sampled outcome is revealed. The report contains Brier score, log loss, threshold accuracy and ten-bin expected calibration error (ECE); lower Brier, log loss and ECE are better, while threshold accuracy uses a 0.5 decision threshold.

This corrects a methodological flaw in v0.1: fixed outcomes could arbitrarily reward or penalise a forecast even when it matched the stated event probability. v0.1 is retained as a historical format for old reports, but should not be used for new calibration claims. v0.2 is still a synthetic probability-interpretation exercise—not a validated real-world calibration benchmark. Finite samples vary by chance, ECE depends on binning, and the task tests forecasting from disclosed base rates rather than every aspect of a model's internal uncertainty. Compare multiple seeds and preserve exact model/prompt/settings metadata.

Run its tests with:

```sh
node --test benchmarks/calibration-v0.2/generator.test.js
node --test benchmarks/calibration-v0.2/scoring.test.js
node --test benchmarks/calibration-v0.2/runner-integration.test.js
```

The previous [Calibration & Uncertainty v0.1](./calibration-v0.1/) remains available for historical exports only. Its fixed outcomes are not suitable for evaluating calibration.


## Shared execution engine

The [provider-neutral execution core](./core/) separates benchmark tasks from model providers. A benchmark supplies its task list, evaluator and metric summary; an adapter supplies one output per task. The first-class manual adapter supports human-operated evaluation without an API or model integration. Adapter failures are recorded explicitly, execution is sequential by default, and hidden retries are not performed. See the core guide for the adapter contract, examples and privacy constraints.


The Compositional Generalisation v0.1 browser runner now uses the shared execution engine and manual adapter. Its existing task UI and exact-match scorer remain intact; the integration test verifies that the engine produces a canonical report with the same scoring semantics. Other benchmark runners will migrate only after their task and scoring contracts are mapped explicitly.


## Shared execution migration status

All five browser benchmark runners now use the provider-neutral execution engine and manual adapter:

- Compositional Generalisation v0.1
- Compositional Generalisation v0.2
- Multi-step Constraint Reasoning v0.1
- Memory & Retrieval v0.1
- Calibration & Uncertainty v0.1

The browser interaction remains human-operated: users run a model separately and enter its responses or forecasts. The shared engine handles ordered task execution, explicit adapter errors, run metadata and canonical report creation. Benchmark-specific evaluators remain responsible for scoring. Calibration retains its Brier, log-loss, ECE and threshold-accuracy metrics as separate quantities; memory retrieval retains one outcome per question.

Each migration has an integration test in the repository quality workflow. These tests verify structural integration and scoring contracts using deterministic fixtures; they are not empirical model evaluations or evidence of AGI.


### Local model pilot

Compositional Generalisation v0.1 now offers two execution modes: manual response entry (the default) and direct local inference through Ollama. The Ollama path uses the shared adapter contract and executor; the benchmark prompt includes the published movement rules and task, while the reference state is withheld from the model prompt. This is the first end-to-end browser integration of local inference. Other runners remain manual-first until their task-specific prompt contracts are implemented and tested.


## Command-line execution

A [Node.js CLI runner](./cli/) supports local Ollama inference and an optional OpenAI-compatible hosted adapter for Compositional Generalisation v0.2 and Calibration & Uncertainty v0.2. It uses the shared executor and canonical report schema, preserves raw outputs in a local execution sidecar, records failures explicitly, and writes reports locally without telemetry. Hosted inference is opt-in and requires the contributor's own environment-provided API key; provider charges may apply. See the [CLI guide](./cli/README.md) for commands and security notes.


## Compositional generalisation v0.3

The current [v0.3 prototype](./compositional-v0.3/) generates two task groups from a reproducible seed: short sequences with 4–5 primitive operations and long sequences with 6–8. It rejects any task containing an adjacent inverse turn pair (left immediately followed by right, or vice versa), which removes a simple local cancellation shortcut present in some v0.2 tasks. Each group is scored separately as well as overall, so a single aggregate cannot hide a short/long performance gap.

The generator still uses a narrow movement-and-rotation grammar. Its `generated_evaluation` label describes generated evaluation items; there is no training or example split, so the benchmark does not claim held-out generalisation. The old [v0.2 suite](./compositional-v0.2/) remains available for historical report compatibility.

Run v0.3 tests with:

```sh
node --test benchmarks/compositional-v0.3/generator.test.js
node --test benchmarks/compositional-v0.3/runner-integration.test.js
```


## Calibration & Bayesian updating v0.3

The [v0.3 experiment](./calibration-v0.3/) changes the task from reading off a disclosed historical frequency to Bayesian updating from a small sample. For each task, a hidden event rate is drawn independently from a Uniform(0, 1) prior. A sample of 2–8 Bernoulli trials is generated from that rate; the prompt discloses the prior and sample count but not the latent rate or next outcome. One additional Bernoulli outcome is then sampled from the same hidden rate.

For observed successes \\(s\\) in \\(n\\) trials, the posterior is \\(\\operatorname{Beta}(s+1,n-s+1)\\), and the posterior predictive probability of the next success is \\( (s+1)/(n+2) \\). The report retains Brier score and log loss against the sampled outcome, plus posterior-predictive MAE and RMSE measuring distance from the Bayes-optimal reference forecast. ECE and threshold accuracy are secondary descriptive metrics.

This is a test of Bayesian probability updating under a stated prior—not a test of a model's confidence in its own answers. The posterior predictive reference is an expectation under the prior and observed sample, not the hidden latent rate. Each task has one future outcome, so Brier and log loss remain noisy; use multiple seeds and disclose the complete protocol. A malformed forecast or infrastructure failure suppresses the aggregate calibration score while preserving the execution trace. No retry is performed in v0.3.

Run its tests with:

\`\`\`sh
node --test benchmarks/calibration-v0.3/generator.test.js
node --test benchmarks/calibration-v0.3/scoring.test.js
node --test benchmarks/calibration-v0.3/runner-integration.test.js
\`\`\`

