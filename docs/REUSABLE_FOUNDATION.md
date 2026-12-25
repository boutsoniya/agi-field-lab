# Reusable Research Foundation

This document defines how AGI Field Lab preserves useful work and grows without turning into a collection of disconnected demos.

## Core rule

**Preserve reusable research assets by default.** Before replacing, deleting, or duplicating an implementation, identify what it teaches, what can be reused, and whether it belongs in a shared layer. A component is not disposable merely because its first use case is small.

## What counts as a reusable asset?

- **Task specifications:** capability, inputs, outputs, constraints, examples, edge cases and known shortcuts.
- **Task generators:** deterministic and seeded generation, parameter ranges, split strategies and reproducibility metadata.
- **Datasets and fixtures:** provenance, licence, version, checksums where practical, privacy review and documented limitations.
- **Scoring and metrics:** metric definitions, direction (higher/lower is better), units, aggregation rules and tests.
- **Evaluation protocols:** prompts, sampling settings, tool permissions, time limits, repetition policy and stopping conditions.
- **Adapters:** common interfaces for human-run, local-model and optional API-backed evaluation.
- **Reports:** versioned machine-readable records that retain model, benchmark, run, environment, protocol and metric metadata.
- **Baselines:** simple reference implementations and clearly labelled human/random/oracle baselines where appropriate.
- **Analysis utilities:** comparison, uncertainty estimates, error analysis, calibration and export tools.
- **Research records:** source links, claims, evidence, caveats, replication notes and connections to other capability areas.
- **Tests and documentation:** regression cases, schema examples, tutorials and contributor guidance.

## Architecture: shared core, specialised tracks

A benchmark series should reuse shared contracts rather than implement its own incompatible infrastructure.

1. **Core contracts** — versioned task, run, model and result schemas.
2. **Task layer** — generators, fixtures and benchmark-specific task definitions.
3. **Execution layer** — human-operated or model adapters with explicit permissions and reproducible settings.
4. **Scoring layer** — metric-specific scoring functions; never assume every benchmark is an accuracy percentage.
5. **Report layer** — canonical reports with provenance, protocol and limitations.
6. **Analysis layer** — comparisons only between compatible metrics and sufficiently comparable protocols.
7. **Presentation layer** — accessible interactive views, downloadable reports and clear explanations.

A specialised track may add fields, metrics or procedures, but it must document them and remain compatible with the shared core wherever possible.

## Preservation and change policy

Before a refactor or new series:

- Search the repository for an existing implementation, test, dataset, explanation or related research note.
- Prefer extracting a shared utility over copying logic into another track.
- Keep benchmark-specific behaviour in the track; keep general behaviour in shared modules.
- Preserve old report readers when practical. If a breaking change is necessary, version the schema and provide a migration path.
- Do not silently overwrite raw results, published journal entries or source data.
- Keep drafts separate from published material and never publish drafts automatically.
- Deprecate before deleting. Record the reason, replacement and migration instructions.
- Add regression tests proving that preserved behaviour still works.

## Scientific integrity

- A prototype is not a validated benchmark.
- A synthetic task is not evidence of broad real-world intelligence.
- A score is meaningful only with its metric definition, task set, protocol and limitations.
- Compare like with like. Metrics with different meanings or directions must not be averaged together.
- Report repeated runs and uncertainty when the design supports them.
- Disclose contamination risks, shortcuts, evaluator dependence and data provenance.
- Never describe a result as evidence of AGI by itself.

## Minimum contribution checklist

A new benchmark or experiment should provide:

- A clear research question and capability definition.
- A versioned task specification and reproducible examples.
- A documented metric with direction and unit.
- A deterministic test suite for task generation and scoring.
- A machine-readable report example.
- Provenance, licence and privacy notes for all data.
- Baselines or an explanation of why none are appropriate.
- Known limitations, failure modes and possible benchmark gaming.
- A link to related work already in the Field Lab.

## Long-term direction

The goal is a connected research environment in which a finding from one series can inform another: shared task primitives, common evaluation records, reusable model adapters, comparable metrics, cross-track analysis and a durable research archive.

The daily research journal remains a permanent learning and discovery layer. It is not replaced by the benchmark suite; instead, journal entries can link to experiments, datasets, papers and benchmark tracks that deepen the same question.
