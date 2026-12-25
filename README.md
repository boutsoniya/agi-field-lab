# AGI Field Lab

**An open, research-driven workspace for studying, experimenting with, and evaluating machine intelligence.**

AGI Field Lab is evolving from a daily AI research journal into a practical learning and experimentation platform. It connects clear explanations with hands-on experiments, reproducible evaluations, research references, and community contributions.

> Understand capabilities. Measure limitations. Build better experiments.

**Search topics:** Artificial General Intelligence (AGI), AGI research, AI research, machine intelligence, AI benchmarks, reasoning, learning and generalisation, AI agents, memory, world models, multimodal AI, and evaluation.

[Explore the interactive lab](./index.html) · [Intelligence Atlas](./atlas/) · [Benchmark Lab](./benchmarks/) · [Roadmap](./ROADMAP.md) · [Benchmark development](./benchmarks/README.md) · [Reusable foundation](./docs/REUSABLE_FOUNDATION.md) · [Contributing](./CONTRIBUTING.md)

## What you can do here

| Area | What it offers | Current state |
|---|---|---|
| Intelligence Atlas | Research notes on reasoning, memory, learning, generalisation, agents and multimodal intelligence | Daily journal and archive available; structured atlas evolving |
| Interactive Learning | Explanations, prediction questions, quizzes and small experiments | Available in the web experience |
| Research Explorer | Papers, datasets, benchmarks and implementations | Resource collection available; structured records evolving |
| Benchmark Lab | Transparent tasks, scoring rubrics, baselines and reproducible evaluation | Design and implementation in progress; no validated leaderboard claimed |
| Community Lab | Contributed tasks, experiment reports, corrections and research summaries | Contribution process open; review workflow evolving |

We distinguish implemented features from planned work. A roadmap item is not presented as a finished capability.

## Start exploring

1. Open index.html in a modern browser, or use the hosted GitHub Pages site if enabled.
2. Pick a daily research note from the archive.
3. Make a prediction before reading the explanation.
4. Try the experiment and inspect the failure modes.
5. Follow the linked papers and resources.

No API key, paid model, account or backend service is required for the current static learning experience.

## Research areas

- **Reasoning:** deduction, induction, abstraction, causal and mathematical reasoning.
- **Learning and transfer:** generalisation, compositionality, continual and few-shot learning.
- **Memory:** working, episodic, semantic and retrieval-based memory.
- **Planning and agency:** goal decomposition, tool use, verification and long-horizon tasks.
- **World models:** prediction, simulation, dynamics and grounded representations.
- **Multimodal and embodied systems:** vision, language, spatial understanding, robotics and action.
- **Evaluation and safety:** robustness, calibration, reliability, interpretability and failure analysis.

## Benchmark Lab: principles before scores

1. Define the capability and task before choosing a metric.
2. Version prompts, datasets, scoring rules and evaluation code.
3. Disclose model versions, settings, tool access and sampling conditions.
4. Separate deterministic checks, human judgements and model-graded results.
5. Report errors, uncertainty and limitations, not just aggregate scores.
6. Document data provenance, licences, privacy and contamination risks.

See the [benchmark development guide](./benchmarks/README.md). Early tasks are prototypes until independently reviewed and tested. The [Node.js CLI](./benchmarks/cli/) runs supported benchmarks against local Ollama models or optional OpenAI-compatible hosted endpoints.

## Project structure

- index.html — interactive learning experience
- app.js and styles.css — application logic and presentation
- days/ — preserved daily research entries
- assets/ — static media
- benchmarks/ — benchmark design and evaluation work
- docs/ — architecture and contributor documentation
- .github/ — CI and contribution templates
- docs/REUSABLE_FOUNDATION.md — shared architecture and preservation policy
- ROADMAP.md — long-term learning roadmap
- RESOURCES.md — curated research and developer resources

## Contributing

Contributions are welcome: benchmark proposals, experiment implementations, research summaries, corrections, visualisations, documentation and accessibility improvements.

Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request. For substantial changes, open an issue first.

## Development and quality

The project is browser-first and static at this stage. It avoids mandatory paid APIs and hosted infrastructure. GitHub Actions checks JavaScript syntax and runs the benchmark scorer's Node.js test suite. Run the shared report contract and comparison tests locally with `node --test benchmarks/core/report-schema.test.js` and `node --test benchmarks/comparison/comparison.test.js`, alongside the individual benchmark suites (Node.js 22 or later).

## Roadmap

- [x] Publish a growing daily AI/AGI research journal.
- [x] Build an interactive static learning experience with archive and quizzes.
- [x] Preserve research references and a local browser-based notebook.
- [ ] Organise notes into a navigable Intelligence Atlas.
- [ ] Define benchmark task schemas and scoring contracts.
- [ ] Implement a transparent benchmark suite with deterministic tests.
- [ ] Add reproducible baselines and machine-readable result exports.
- [ ] Expand automated tests, documentation and contributor workflows.
- [ ] Introduce reviewed community-submitted tasks and experiment reports.

Track the detailed plan in [ROADMAP.md](./ROADMAP.md).

## Scientific scope

AGI is an open research question. This project does not claim to have achieved, measured or solved artificial general intelligence. Its goal is to help people investigate capabilities and limitations using clear explanations and careful experiments.

## Licence

Released under the [MIT License](./LICENSE), except where individual assets or referenced materials state otherwise. Third-party resources remain subject to their own terms.

---

**Built in the open. Improved through evidence, experiments and community review.**
