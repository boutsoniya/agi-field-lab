# AGI Field Lab command-line runner

The CLI runs benchmark tasks through the same provider-neutral executor and canonical report schema used by the browser tools. It currently supports Compositional Generalisation v0.2 and v0.3, plus Calibration & Uncertainty v0.2 and Bayesian Updating v0.3.

## Requirements

- Node.js 22 or later.
- For local inference: Ollama installed and running on the same computer, plus a model already pulled.
- For hosted inference: an OpenAI-compatible endpoint and your own API key in an environment variable. Hosted inference may incur provider charges; AGI Field Lab does not provide or pay for inference.

No npm packages are required.

## Local Ollama example

```sh
ollama pull qwen2.5:3b
node benchmarks/cli/run.js --benchmark compositional-v0.2 --adapter ollama --model qwen2.5:3b --seed 123 --count 20
```

Calibration uses at least 100 events:

```sh
node benchmarks/cli/run.js --benchmark calibration-v0.2 --adapter ollama --model qwen2.5:3b --seed 123 --count 200\nnode benchmarks/cli/run.js --benchmark calibration-v0.3 --adapter ollama --model qwen2.5:3b --seed 123 --count 200
```

## Optional hosted inference

PowerShell:

```powershell
$env:OPENAI_API_KEY = "your-key"
node benchmarks/cli/run.js --benchmark compositional-v0.2 --adapter openai-compatible --model "your-model" --seed 123 --count 20
```

Bash:

```sh
export OPENAI_API_KEY="your-key"
node benchmarks/cli/run.js --benchmark compositional-v0.2 --adapter openai-compatible --model "your-model" --seed 123 --count 20
```

The default hosted base URL is `https://api.openai.com/v1`. Set `OPENAI_BASE_URL` or pass `--base-url` for another OpenAI-compatible provider. Remote endpoints must use HTTPS. The key is read from the process environment, sent only in the authorization header, and is never written to the report or execution trace. Do not paste API keys into source files or commit them.

## Output and reproducibility

A fully scoreable run writes a canonical JSON report and an execution sidecar. An incomplete run writes only the execution sidecar, preserving raw outputs and per-task errors without publishing a partial score.

By default, files are written under `reports/`. The seed, benchmark version, model identifier, prompt version, temperature, adapter and protocol are recorded. Execution is sequential and there are no hidden retries. Malformed model responses are retained as incorrect outcomes in exact-match accuracy denominators, with raw replies preserved. Transport/provider failures are recorded separately and make the run incomplete; no canonical score report is written. Calibration v0.2 and v0.3 runs also produce no score if any forecast response is malformed or an infrastructure failure occurs. Calibration v0.3 additionally records the posterior predictive reference for every task and reports forecast distance from that reference. No retries are performed; retry policy is recorded as none.

The CLI makes no telemetry requests. It does not upload reports. The Ollama adapter only accepts loopback endpoints; the hosted adapter is opt-in and requires an environment-provided API key.

## Current support and limitations

The CLI currently supports four versioned task suites across three task families, including Bayesian probability updating. Other benchmark families will be added only after their task prompts, output parsers and scoring contracts have integration tests. A benchmark score describes performance on its specified task distribution; it is not evidence that a system has achieved AGI.

Run CLI tests:

```sh
node --test benchmarks/cli/run.test.js
node --test benchmarks/core/openai-compatible-adapter.test.js
```
