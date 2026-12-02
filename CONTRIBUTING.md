# Contributing to Taskbot

Thanks for helping. A few things keep the project moving in one direction.

## Pick a task

All planned work is in [docs/TASKS.md](docs/TASKS.md). Each task lists its dependencies, the spec section it implements and the test that proves it is done. Pick one whose dependencies are finished, and mention the task ID in your branch name and commit messages.

## The two bars

Most work feeds one of two measurements:

- `npm run accuracy` for the selector engine (correct >= 95%, wrong <= 1%)
- `npm run crash` for the queue and robots (no lost or duplicated jobs)

If your change touches the engine, include the before and after accuracy numbers for a fixed seed in the pull request. If it touches the queue or robots, include the crash suite output.

## Ground rules

- The spec is normative. If the code and the spec disagree, fix one of them in the same change and say which.
- No new runtime dependencies without discussion. The project must build and run offline from the package mirror.
- Determinism matters: anything random takes a seed.
- Do not commit generated corpora, run outputs or `node_modules`.
- Tests use `node:test`. Unit tests must pass with `npm test`; long suites are separate scripts.

## Commit messages

Conventional style: `feat:`, `fix:`, `test:`, `docs:`, `perf:`, `refactor:`, `chore:`. Reference the task, for example `feat: candidate index (TB-301)`.
