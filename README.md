# Taskbot

Taskbot automates repetitive work in web applications. You do a task once in the browser — sign in, open a list, copy values into another system, fill in a form — and Taskbot turns it into a workflow you can edit visually. Robots then run that workflow on a schedule or work through a queue of jobs, and every run leaves a log with a screenshot for each step.

The hard part is not clicking buttons. It is finding the *right* button again next week, after the site has shipped a redesign: classes renamed, ids regenerated, a wrapper added, a label reworded, the table sorted differently. Taskbot's core is a selector engine that re-finds the element you meant, or refuses when it is not sure. Refusing is fine. Clicking the wrong "Delete" is not.

> **Status: early construction.** The foundations are in place: an HTML parser, the page generator, five of the 24 page-change operators, the accuracy runner, the crash simulator and the workflow format. The selector engine, the durable queue, the robots, the recorder and the editor are specified but not built. See the table below and [docs/TASKS.md](docs/TASKS.md) (151 tasks).

## What it must get right

**Re-finding elements.** Measured on a million generated pages, each changed by realistic release-style edits: the engine must find the recorded element at least 95% of the time and return a wrong element at most 1% of the time.

**Exactly-once effect.** A hundred robots work through a queue of a million jobs. Robots get killed mid-job, acknowledgements get lost, the queue crashes and restarts. No job may be lost and no job may be applied twice.

Both are checked by scripts in this repository, not by hand.

## Stack

| Layer | Choice |
|-------|--------|
| Language | TypeScript, compiled with `tsc`, on Node.js 22 |
| Runtime dependency | `playwright` (robots and recorder only; loaded lazily) |
| Dev dependencies | `typescript`, `@types/node` |
| HTML and DOM | Our own parser and DOM model (`src/dom`), so the accuracy suite runs without a browser |
| Queue storage | Our own write-ahead journal with snapshots (`src/queue`); a PostgreSQL backend is planned as a second implementation |
| Tests | `node:test`; long suites (accuracy, crash) are separate npm scripts |
| UI | Plain TypeScript and CSS, no framework, served by a small Node HTTP server |
| Browser | Chrome, driven through Playwright |

Everything builds and runs offline.

## Done and pending

| Component | Status | Tasks |
|-----------|--------|-------|
| HTML parser, core subset | Done | TB-101 |
| DOM model with ground-truth identities | Done | TB-102 |
| Full entity table, table/formatting tree rules, templates, shadow roots | Pending | TB-103, TB-104, TB-105 |
| Streaming parse, compact page storage, selectors, accessibility tree, visibility | Pending | TB-106 to TB-110 |
| Page generator: login, table, catalog, settings | Done | TB-200 |
| Eight more archetypes, component library, density controls, look-alike pressure | Pending | TB-201 to TB-205 |
| Mutation operators M01 to M05 | Done | TB-210 |
| Mutation operators M06 to M24 | Pending | TB-211 to TB-229 |
| Accuracy runner with bars and blockers | Done | TB-230 |
| Recipe, must-abstain scoring, hostile search, failure explorer, hand-made pairs | Pending | TB-231 to TB-235 |
| Fingerprint capture, DOM signals | Done | TB-300 |
| Baseline matcher (exact id, exact path) | Done | — |
| Scoring engine: candidates, eight signals, tree alignment, anchors | Pending | TB-301 to TB-315 |
| Signal combination, calibration, abstention, refresh | Pending | TB-320 to TB-329 |
| Accuracy gate, certified million-page run, parallel runner | Pending | TB-330, TB-331, TB-340 to TB-343 |
| Crash simulator with four fault kinds | Done | TB-400 |
| Durable journal queue: records, group commit, recovery, leases, fencing | Pending | TB-401 to TB-409 |
| Simulated filesystem and disk-level faults | Pending | TB-410 to TB-413 |
| Clock, partition and slow-robot faults, process-level crash runs | Pending | TB-414 to TB-417 |
| Queue server, PostgreSQL backend, idempotency, outbox, checkpoints | Pending | TB-418 to TB-424 |
| Million-job soaks and crash gate | Pending | TB-430 to TB-433 |
| Workflow format and structural validation | Done | TB-500 |
| Interpreter, expression language, type checker, extraction, repair | Pending | TB-501 to TB-512 |
| Robot pool, browser driver, run logs, test site, scaling | Pending | TB-601 to TB-611 |
| Recorder | Pending | TB-701 to TB-705 |
| Server shell and UI skeleton | Done | TB-800 |
| Workflow API, visual editor, run viewer, dashboards, repair UI | Pending | TB-801 to TB-811 |
| Performance and hardening | Pending | TB-901 to TB-907 |

### Current numbers

With the baseline matcher on 20,000 generated pages (seed 1, five operators):

| Measure | Now | Bar |
|---------|-----|-----|
| Correct re-find | 78.1% | at least 95% |
| Wrong element | 13.3% | at most 1% |
| Not found | 8.6% | — |
| Operators implemented | 5 of 24 | 24 of 24 |

Crash suite against the naive in-memory queue: 2 of 17 default scenarios pass (the two without faults). Six are blocked on fault kinds the simulator does not support yet; the rest fail with lost jobs.

## How it is put together

```
src/dom          HTML parser, DOM, serialiser, structural queries
src/fingerprint  what is recorded about an element
src/match        matcher contract, baseline matcher, scoring engine (stub)
src/gen          seeded page generator, vocabulary, mutation operators
src/accuracy     the 95% / 1% runner
src/queue        queue contract, naive queue, journal queue (stub)
src/crash        deterministic crash simulator and scenarios
src/workflow     workflow format, validator, interpreter (stub)
src/robot        robot pool (stub)
src/recorder     recorder events (stub)
src/server       local HTTP server
web/             editor shell
docs/            SPEC, ARCHITECTURE, ROADMAP, TASKS
fixtures/        budgets and a sample workflow
```

The full design is in [docs/SPEC.md](docs/SPEC.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Build and run

You need Node.js 22 or newer.

```sh
npm install
npm test                    # build and run unit tests
npm run accuracy:quick      # 2,000 pages, baseline matcher
npm run accuracy -- --pages 20000 --seed 1
npm run crash               # crash suite against the naive queue
npm run crash -- --heavy    # include the million-job scenarios
npm run gen -- --pages 10   # write sample pages to corpus/sample for a look in the browser
npm run serve               # editor shell on http://127.0.0.1:7420
```

Unfinished parts fail loudly with the task that will replace them, for example:

```
unavailable: not implemented: candidate generation for the scoring engine (see TB-301 in docs/TASKS.md)
```

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and pick a task from [docs/TASKS.md](docs/TASKS.md) whose dependencies are done.

## License

MIT. See [LICENSE](LICENSE).
