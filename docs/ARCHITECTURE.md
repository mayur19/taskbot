# Architecture

Taskbot is one TypeScript code base that runs as a few cooperating processes on one machine.

```
             recorder window                       editor / run viewer (browser)
                    |                                         |
                    v                                         v
  +--------------------------------------------------------------------------+
  |                         server  (src/server)                             |
  |   workflow API · runs API · queue and robot dashboards · recorder bridge |
  +--------------------------------------------------------------------------+
                    |                                         |
                    v                                         v
       +--------------------------+             +----------------------------+
       |   queue  (src/queue)     |<----------->|   robot pool (src/robot)   |
       |   journal, snapshots,    |   lease /   |   up to 100 contexts,      |
       |   leases, fencing        |   complete  |   interpreter, run logs    |
       +--------------------------+             +----------------------------+
                                                              |
                                                              v
                                                +----------------------------+
                                                |  selector engine           |
                                                |  (src/match, src/fingerprint)
                                                +----------------------------+
                                                              |
                                                              v
                                                    project DOM (src/dom)
```

## Modules

| Path | Responsibility |
|------|----------------|
| `src/dom` | HTML parser, DOM model, serialiser, structural queries. Shared by everything. |
| `src/fingerprint` | What is recorded about a target element. |
| `src/match` | Matcher contract, the baseline matcher, the scoring engine. |
| `src/gen` | Seeded page generator, vocabulary, mutation operators. |
| `src/accuracy` | The runner that measures the engine against the 95% / 1% bars. |
| `src/queue` | Queue contract, naive in-memory queue, durable journal queue. |
| `src/crash` | Deterministic crash simulator and the scenario suite. |
| `src/workflow` | Workflow format, validator, expression language, interpreter. |
| `src/robot` | Robot pool and browser driver. |
| `src/recorder` | Recorded event stream and coalescing into steps. |
| `src/server` | Local HTTP server and API. |
| `web/` | Editor and dashboards (plain TypeScript, no framework). |

## Why the engine works on its own DOM

The accuracy bar is measured on a million pages. Launching a browser per page would make that impossible on 4 cores, and it would tie correctness to browser timing. So the engine works on the project's own DOM. In production the browser driver snapshots the live page into the same model (TB-602), and the engine never knows the difference. Visual signals are the exception: they come from the browser at recording and replay time and are optional inputs to the score.

## Why our own journal for the queue

Exactly-once effect has to be shown under crashes at every write and sync boundary. A home-grown journal on a simulated filesystem lets the crash suite inject a fault at any point deterministically and replay the same failure. A PostgreSQL backend (TB-419) implements the same contract later and runs the same suite, minus the filesystem-level faults.

## Data flow for one job

1. The server enqueues a job: workflow name, inputs, idempotency key.
2. A robot leases it and gets a fencing token.
3. The interpreter runs steps. For each target step it snapshots the page, asks the engine for the element, acts, and logs the decision with a screenshot.
4. Each external effect goes through the outbox: intent, effect with idempotency key, confirmation, checkpoint.
5. The robot completes the job with its token. A stale token is rejected, so a robot that lost its lease cannot finish a job someone else now owns.

## Determinism

Generators, mutations, the engine and the crash simulator are deterministic for a given seed. Reports print the seed and corpus hash so any failure can be reproduced exactly.
