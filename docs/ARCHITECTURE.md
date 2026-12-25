# Architecture

## Current application

AGI Field Lab currently uses a static, browser-first architecture:

- index.html provides the page structure.
- styles.css provides presentation and responsive styling.
- app.js drives the daily journal, archive, quiz and browser interactions.
- days/ contains individual daily research entries.
- assets/ contains static media.

The site can be explored without an account, backend, API key or paid service. The local notebook stores notes in the user's browser; it is not a cloud-synchronised database.

## Target architecture

The project will evolve incrementally:

1. Knowledge layer: versioned concept and research records with source metadata.
2. Learning interface: searchable atlas, daily entries, interactive explanations and experiments.
3. Benchmark specification: versioned tasks, datasets or generated cases, rubrics and capability labels.
4. Evaluation engine: deterministic checks first; optional human or model-assisted grading with explicit disclosure.
5. Results layer: machine-readable run metadata, raw outcomes, aggregate metrics and limitations.
6. Community workflow: contribution templates, validation, review and release notes.

## Design constraints

- Preserve daily entries and public URLs where practical.
- Prefer static hosting and local execution.
- Do not require paid APIs or hosted infrastructure for core functionality.
- Keep benchmark tasks, scoring and data provenance inspectable.
- Separate the evaluation harness from model adapters.
- Never treat a single benchmark score as proof of general intelligence.
- Make accessibility, responsive design and maintainability part of acceptance criteria.

## Evolution strategy

Do not rewrite the large application in one risky change. Introduce clear modules and tests in small, reviewable increments. Each migration should preserve existing behaviour and be validated against representative journal entries and interactions.
