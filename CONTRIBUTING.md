# Contributing to AGI Field Lab

Thank you for helping make this a useful, rigorous and welcoming resource.

## Ways to contribute

- Propose a benchmark task or improve an existing task.
- Implement a small, reproducible experiment.
- Add a research note with primary sources and limitations.
- Correct an explanation, citation, accessibility issue or factual error.
- Improve the interactive experience, tests or documentation.
- Report a reproducible bug or suggest a focused feature.

## Before you start

1. Search existing issues and pull requests.
2. For a new feature or benchmark, open an issue describing the problem, intended users and acceptance criteria. Use the GitHub Benchmark task proposal template for new task submissions.
3. Discuss substantial design changes before implementation.
4. Keep pull requests focused. Explain what changed, why it matters and how you tested it.

## Benchmark contribution requirements

A benchmark proposal should include:

- Capability being probed and what is out of scope.
- Task specification, input format, expected output and success criteria.
- Scoring rubric; explain whether it is deterministic, human-reviewed or model-graded.
- Representative examples, edge cases and known failure modes.
- Data provenance, licence, collection method and privacy considerations.
- Reproducibility details: version, random seed, model/tool settings and instructions.
- Limitations, ambiguity, contamination risk and possible shortcuts.

Do not submit private, sensitive, copyrighted or unlicensed data. Never publish API keys, credentials or personal data.

## Local development

The current application is a static HTML/CSS/JavaScript project.

1. Fork and clone the repository.
2. Open index.html in a modern browser, or run a local static server.
3. Make your change.
4. Run the JavaScript syntax checks and benchmark tests (Node.js 22 or later):
   - `node --check app.js`
   - `node --check benchmarks/compositional-v0.1/scoring.js`
   - `node --check benchmarks/compositional-v0.1/runner.js`
   - `node --test benchmarks/compositional-v0.1/scoring.test.js`
5. Test affected interactions in a browser at desktop and mobile widths.
6. Include screenshots for visual changes when useful.

No paid API or hosted service is required for the current project.

## Pull request checklist

- [ ] The change has a clear purpose and appropriate scope.
- [ ] Existing daily entries and links are preserved unless explicitly targeted.
- [ ] I tested the affected behaviour.
- [ ] Documentation was updated where needed.
- [ ] Research claims cite primary sources where possible.
- [ ] Benchmark claims distinguish measured results from hypotheses.
- [ ] No secrets, private data or unlicensed material are included.
- [ ] Accessibility and responsive behaviour were considered.

Prefer primary papers, official documentation, benchmark specifications and reproducible implementations. Clearly label opinions, hypotheses and preliminary findings. Never invent citations, scores or experimental results.

By participating, you agree to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).
