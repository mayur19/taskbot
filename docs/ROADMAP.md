# Roadmap

Milestones are ordered by what unblocks the two bars. Task details are in [TASKS.md](TASKS.md).

| Milestone | Goal | Exit criterion |
|-----------|------|----------------|
| M1 DOM | Browser-shaped trees from messy markup; compact pages for the hot path | Tree-builder fixtures pass; compact conversion lossless on 100k pages |
| M2 Corpus | Twelve archetypes, all 24 mutation operators, pinned recipe | Corpus statistics match SPEC §5; every operator keeps or labels its targets |
| M3 Engine | Multi-signal scoring, tree alignment, calibration, abstention | Certified run: correct >= 95%, wrong <= 1% on one million pages within budget |
| M4 Queue | Durable journal queue with leases, fencing, outbox | Crash suite passes, including the million-job soak |
| M5 Workflows | Expression language, type checker, interpreter, extraction, repair | Interpreter and type-checker suites pass with exact expected output |
| M6 Robots | 100 contexts running jobs from the queue | Scaling and soak benchmarks inside budget; process-level crash runs clean |
| M7 Recorder | Record a task in the browser and save it as a workflow | Record, save and replay round trip on every archetype |
| M8 Interface | Editor, run viewer, dashboards, repair queue | End-to-end browser suite passes |
| M9 Hardening | Budgets held at full scale | All budgets in fixtures/budgets.json met |

## Where things stand

The parser subset, DOM model, four archetypes, five mutation operators, version 1 fingerprints, the baseline matcher, the accuracy runner, the crash simulator with its first fault kinds, the workflow format with structural validation, and a server shell exist. With the baseline matcher, a 20,000-page run scores about 78% correct and 13% wrong; 2 of 17 default crash scenarios pass against the naive queue. Everything else is ahead.
