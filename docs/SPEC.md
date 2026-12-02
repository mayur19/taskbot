# Taskbot specification

This document is normative. "Must" and "must not" are requirements; "should" is a strong default that needs a written reason to break. Section numbers are referenced from code and from [TASKS.md](TASKS.md).

## 1. Scope

Taskbot automates repetitive work in web applications. A person records a task once in the browser; Taskbot turns it into an editable workflow; robots run that workflow many times, from a queue, on pages that keep changing.

Two properties define success:

1. **Re-finding elements.** When a page changes between recording and replay, the robot must find the element the person meant, or refuse. Refusing is acceptable; acting on the wrong element is not.
2. **Exactly-once effect.** Jobs may be delivered more than once when robots or the queue crash, but every job's side effects must be applied once.

Everything runs on one machine with 4 cores and 16 GB of memory, offline.

## 2. Document model

### 2.1 Nodes
The project DOM has elements, text and comments. Attribute order is preserved. Every element carries an optional ground-truth identity used only by the accuracy runner; matchers must not read it.

### 2.2 Parser subset
The parser must accept: start and end tags; quoted, unquoted and boolean attributes (first occurrence wins); void elements; raw-text elements (`script`, `style`, `textarea`, `title`); comments; doctype; implied end tags for `p`, `li`, `option`, `tr`, `td`, `th`, `dt`, `dd`. Stray end tags are ignored.

#### 2.2.4 Character references
Numeric references and named references must be decoded in text and attribute values. The full named table and legacy forms are required by TB-103.

### 2.3 Tree construction for tables and formatting
Misplaced table content must be foster-parented, and mis-nested formatting elements must be reconstructed, so that the tree matches what a browser builds for the same input.

### 2.4 Templates, foreign content, shadow roots
Template contents are a separate fragment. SVG and MathML keep case-sensitive attribute names. Declarative shadow roots are a distinct subtree kind that matchers can traverse with a boundary marker.

### 2.5 Streaming
The parser must accept input in chunks with memory bounded by the open-element stack plus the current token.

### 2.6 Compact representation
Hot paths use a struct-of-arrays page: tag ids, attribute string pools, parent and child ranges, interned text. Conversion to and from the object DOM must be lossless.

### 2.7 Selectors
A CSS selector subset (type, class, id, attribute operators, combinators, `:nth-child`, `:nth-of-type`, `:not`, `:has`) is supported for explicit fallbacks and tests.

### 2.8 Accessibility tree
Role and accessible name are computed per the standard naming steps: `aria-labelledby`, `aria-label`, associated `label`, `title`, then content for name-from-content roles.

### 2.9 Visibility
An element is hidden if it or an ancestor has `hidden`, `aria-hidden="true"`, `inert`, an inline `display:none` or `visibility:hidden`, or sits in a closed `details` (other than its summary). Live pages refine this with layout (3.7).

### 2.10 Hostile input
Parsing must be linear in input size with bounded recursion. Inputs nested deeper than 1,024 levels are flattened, not rejected.

## 3. Fingerprints

A fingerprint is everything recorded about a target element. It is stored in the workflow and must be versioned.

Version 1 contains: tag, id, name, type, role, class list, own text (whitespace collapsed, at most 200 characters), label (accessible name source), placeholder, title, href, stable attributes (`alt`, `value`, `for`, `data-*` up to 64 characters), structural path, up to five ancestor signatures (tag, id, classes, role), index among same-tag siblings, previous and next sibling texts, nearest preceding heading, box (null outside a browser) and a shape hash.

### 3.6 Neighbourhood capture (version 2)
Version 2 adds a capped neighbourhood subtree around the target: up to three levels up, two levels down, at most 64 nodes, text clipped to 40 characters per node, with the target's position in it. Version 1 fingerprints must be upgraded on the first confident match.

### 3.7 Visual signals
In a browser the recorder captures the bounding box, visibility, computed font size, foreground and background colour, and the relative position of the nearest labelled landmarks.

### 3.8 Refresh
After a confident match, the stored fingerprint is updated by merging the new observation. The previous five observations are kept, and signals that changed between observations have their weight reduced for this target.

## 4. Selector engine

### 4.1 Contract
A matcher returns exactly one element with a calibrated confidence, or abstains with a reason. Abstention is always allowed.

### 4.2 Baseline
The baseline matcher returns the unique element with the recorded id and tag, else the element at the recorded structural path with the same tag, else abstains. It is kept permanently as a floor.

### 4.3 Candidate generation
Candidates come from inverted indexes on tag, role, text tokens, attribute values and semantic class tokens. Generation must be recall-oriented: the true element must be among candidates for at least 99.7% of must-find targets, with at most 2,000 candidates scored per match.

### 4.4 Signals
Each signal produces a similarity in [0, 1] and an applicability flag. Inapplicable signals do not contribute.

#### 4.4.1 Text
Token and character trigram similarity of normalised own text, tolerant of splitting, case, punctuation and inserted badges; synonym groups count as partial matches.

#### 4.4.2 Label
Similarity between the recorded label and the candidate's computed accessible name.

#### 4.4.3 Attributes
Weighted agreement on stable attributes. Each attribute has a volatility estimate (4.9); generated-looking values (high entropy, digit runs) receive near-zero weight.

#### 4.4.4 Classes
Semantic class tokens are compared. Tokens that look hashed (leading underscore, high entropy, length 5 to 8 with mixed digits) are ignored.

#### 4.4.5 Geometry
Relative position: quadrant, distance and direction to the nearest label and heading, alignment with siblings. Absolute coordinates must not be used.

#### 4.4.6 Ancestors
Sequence alignment of recorded ancestor signatures against the candidate's ancestors, with low cost for inserted or removed generic wrappers and high cost for changing landmark regions.

#### 4.4.7 Neighbourhood
Agreement of sibling texts, nearest heading, row context (other cells in the same table row or card) and section titles.

#### 4.4.8 Ordinal
Rank among look-alikes (same tag, text and classes) within the same container. Used only when other signals leave candidates within the margin of 4.11.

### 4.5 Structural alignment
The recorded neighbourhood (3.6) is aligned with each surviving candidate's neighbourhood by ordered tree edit distance with unit costs adjusted per node kind. A lower bound (label histograms and size difference) prunes candidates before exact computation. The recorded target node is mapped through the optimal alignment; a candidate scores well only if the target maps onto it.

### 4.6 Anchors
At capture, up to three anchors are chosen near the target: unique text nodes, headings, labels. At match time anchors are located first and candidates are scored by their structural and geometric relation to the anchors.

### 4.7 Shadow boundaries
Paths and ancestors include shadow boundaries; crossing a boundary that did not exist at capture costs a fixed amount, not a mismatch.

### 4.8 Hidden decoys
Hidden or inert candidates must not be returned when a visible candidate scores within the margin.

### 4.9 Combination
Per-signal similarities are combined as a weighted sum of log-odds. Weights and volatilities are estimated from training seeds that must be disjoint from evaluation seeds. Estimation uses counting and coordinate search implemented in the project; no external libraries.

### 4.10 Calibration
Combined scores are mapped to probabilities by isotonic regression fitted on held-out training seeds. Expected calibration error must be below 2%.

### 4.11 Abstention
The engine answers only if the best candidate's probability is at least `minConfidence` and exceeds the runner-up by at least `minMargin`. Both thresholds are chosen at build time on held-out seeds to keep wrong-element at or below 1%.

#### 4.11.3 Abstention reasons
Every abstention carries one of: `missing`, `ambiguous`, `low-confidence`, `unexpected-page`, plus up to three candidates with scores.

### 4.12 Page check
Before matching, URL pattern, title and landmark presence are compared with the recording. A mismatch abstains with `unexpected-page`.

### 4.13 Explicit fallbacks
A step may carry a user-written selector. If it resolves to exactly one element, it overrides the engine; the disagreement is logged.

### 4.14 Determinism
For a given fingerprint and page the engine must return identical results and scores regardless of candidate order, worker or run.

## 5. Generated corpus

### 5.1 Seeds
All randomness comes from a seeded generator. A page is a pure function of (seed, index); mutations of a page are a pure function of (seed, index, recipe).

### 5.2 Archetypes
Twelve archetypes: login, table, catalog, settings, checkout, dashboard, wizard, inbox, calendar, kanban, report, admin list. Each must have realistic structure: landmarks, headings, labelled controls, repeated items.

### 5.3 Components
Pages are composed from components (buttons, menus, dialogs, data grids, date pickers, comboboxes, tabs), each available in at least three markup styles.

### 5.4 Size and density
Page size ranges from 200 to 20,000 elements; median about 900. Lists range from 1 to 2,000 rows.

### 5.5 Look-alikes
At least 40% of targets must have three or more same-text elements on the page.

### 5.6 Statistics
The generator reports archetype mix, element counts, targets per page and the look-alike ratio for any seed range.

## 6. Mutations

### 6.1 Contract
Operators modify a page copy. They must keep every ground-truth target alive unless their contract says the target may be removed, in which case the target is labelled must-abstain.

### 6.2 Operators
| Id | Name | What changes |
|----|------|--------------|
| M01 | class-hash | every class name replaced by a stable hash |
| M02 | wrapper-insert | extra containers around elements |
| M03 | sibling-reorder | children of list-like containers reordered |
| M04 | reword | button, link and label text replaced by synonyms |
| M05 | id-churn | ids regenerated or dropped, label links kept |
| M06 | lookalike-duplicate | near copy of the target's neighbourhood elsewhere |
| M07 | shadow-nest | component moved into a shadow root |
| M08 | language-swap | visible copy translated |
| M09 | layout-shift | synthetic layout changes |
| M10 | attribute-churn | data and aria attributes renamed, dropped or reordered |
| M11 | table-column-reorder | columns reordered, added, removed |
| M12 | text-split | text split across spans, icons added |
| M13 | icon-only | text replaced by an icon, name moved to aria-label or dropped |
| M14 | element-retag | buttons become links with roles, and the reverse |
| M15 | modal-overlay | content moved into a dialog at the end of body |
| M16 | pagination-shift | rows move between pages or reorder |
| M17 | list-virtualisation | only a window of a long list rendered |
| M18 | framework-rerender | hydration comments, attribute order, fragments |
| M19 | form-restructure | label placement and grouping changed |
| M20 | content-insertion | banners and blocks inserted |
| M21 | target-removed | target removed; correct answer is to abstain |
| M22 | near-duplicate-row | identical row inserted beside the target's row |
| M23 | responsive-collapse | navigation collapsed into hidden menus |
| M24 | compound-release | five to nine operators together |

#### 6.2.10 Attribute churn distribution
Each data or aria attribute is renamed with probability 0.3 and dropped with probability 0.2; attribute order is shuffled with probability 0.5 per element.

### 6.3 Levels and recipe
Levels: light (1 operator of severity 1), release (1 to 3 operators), redesign (M24), hostile (operators chosen by 6.4). The certified recipe is 35% light, 40% release, 15% redesign, 10% hostile, with 5% of targets labelled must-abstain. The recipe is a versioned file.

### 6.4 Hostile search
A search over operator parameters looks for pages where the engine answers wrongly with high confidence. Failures are minimised (fewest operators and smallest page) and added to a regression set that the certified run includes.

## 7. Accuracy runner

For each page: generate, sample targets, capture fingerprints, mutate a copy, match, score.

### 7.1 Outcomes
Correct: the returned element has the target's truth id. Wrong: any other element. Not found: abstained.

### 7.3 Must-abstain targets
For must-abstain targets, abstention is correct and any answer is wrong. Correct rate is computed over all targets; wrong rate likewise.

### 7.4 Bars and certification
A run passes when correct >= 95% and wrong <= 1%. A run certifies only when it uses the pinned recipe, one million pages, and all 24 operators.

### 7.5 Failure explanations
For any failure the runner can write the original and mutated neighbourhoods, the fingerprint, and the top candidates with per-signal scores.

### 7.6 Hand-made pairs
A separate suite of hand-written page pairs with labelled targets is reported alongside the generated corpus.

### 7.7 Ablation
The runner can disable one signal at a time and report the accuracy change.

### 7.8 Parallel and resumable runs
Pages are sharded across worker threads; results must be identical to a single-thread run. Partial tallies are checkpointed so a run can resume.

### 7.9 Corpus hash
Every report prints a hash of generator version, recipe and seed range.

## 8. Workflows

### 8.1 Document
A workflow is JSON with `version`, `name`, `variables`, `targets` (name to fingerprint), `steps` and optional `subWorkflows`.

### 8.2 Steps
open, click, type, select, press, waitFor, extract, set, if, forEach, while, assert, call, try, screenshot. `while` must declare `maxIterations`.

### 8.4 Expressions
Expressions are strings: literals, variables, member access, arithmetic, comparison, `and`/`or`/`not`, function calls from a fixed library (string, number, list, table and date helpers), and template strings.

#### 8.4.5 Types
Types are string, number, boolean, list of T, record, table. Variables are declared or introduced by `extract` and `set`. The checker reports type errors with step paths before a run starts.

### 8.5 Interpreter
Steps run in order against a page driver. Target steps resolve through the engine; abstention raises a classified error.

#### 8.5.3 Loop safety
Loops stop at their iteration cap; repeated identical page states across iterations raise a cycle error.

### 8.6 Fake driver
A driver over the project DOM simulates clicks, typing, navigation and form state for browser-free tests.

### 8.7 Extraction
Extraction yields text, values, attributes or tables (header detection, merged cells, following pagination links up to a limit).

### 8.8 Waiting
Targets are awaited until present, visible and enabled, up to the step timeout. The runtime must not use fixed sleeps.

### 8.9 Errors
Errors are classified as target-missing, target-ambiguous, page-error, timeout, assertion, or internal. `try` blocks may catch and retry by class.

### 8.10 Inputs and sensitive values
Inputs are typed with optional defaults. Values marked sensitive are masked in logs, snapshots and screenshots.

### 8.11 Migration
Older workflow and fingerprint versions load and are upgraded on save.

### 8.12 Diff and merge
Workflows diff structurally by step identity; non-overlapping edits merge three ways.

### 8.13 Repair
When a step abstains in production, the job pauses as needs-repair with candidates. A person chooses, the fingerprint updates, and the job resumes from the checkpoint.

## 9. Robots

### 9.2 Pool
A pool runs up to 100 isolated browser contexts across a small number of browser processes.

### 9.3 Driver
The browser driver snapshots the live DOM into the project model, resolves targets with the engine and performs actions on the matched element.

### 9.4 Main loop
Lease, run with heartbeats, complete or fail; per-job timeout; context reset between jobs.

### 9.5 Recycling
Contexts recycle after a job count or memory growth threshold; crashed browser processes restart and their contexts are re-created.

### 9.6 Test site
A local server serves generated pages with simple back-end state so robots have real pages to automate offline.

### 9.7 Effect sink
The test site records every effect with its idempotency key and exposes per-job effect counts.

### 9.8 Run logs
Each step logs: step id, resolution (chosen element, confidence, top candidates), duration, outcome.

#### 9.8.2 Media
Screenshots and DOM snapshots are taken before and after each step, deduplicated by content hash, with retention limits.

### 9.9 Throttling
Per-site concurrency and pacing limits apply across all robots.

## 10. Queue

### 10.1 Goal
At-least-once delivery, exactly-once effect.

### 10.4 Journal
The durable queue is an append-only journal of records, each with a length prefix, a type, a payload and a CRC32C checksum.

#### 10.4.3 Group commit
Appends are batched and synced together; a caller is acknowledged only after its record is synced.

### 10.5 Leasing
A lease names the job, the robot, a fencing token and an expiry. Tokens increase monotonically per job.

#### 10.5.2 Heartbeats and expiry
Heartbeats extend leases. Expiry is evaluated only on the queue's clock; an expired lease returns the job to pending.

#### 10.5.3 Fencing
Completion and failure must present the job's current token. A stale token must be rejected.

#### 10.5.4 Retries
Failures retry with exponential backoff and seeded jitter. After `maxAttempts` the job is dead-lettered.

#### 10.5.5 Cancellation
Cancellation of a running job takes effect at the robot's next heartbeat; no effect may start after the cancel is acknowledged.

#### 10.5.6 Schedules
Not-before times and recurring schedules enqueue exactly once per tick across restarts.

### 10.6 Recovery
Recovery loads the newest valid snapshot and replays the journal tail, stopping at the first torn or corrupt record, which is truncated.

#### 10.6.2 Snapshots
Snapshots are written without blocking appends; journal segments fully covered by a snapshot are deleted.

### 10.7 Idempotency
Every external effect carries `<idempotencyKey>:<step>`.

#### 10.7.2 Outbox
Before an effect, the robot records intent; after it, confirmation. A re-leased job skips effects already confirmed and checks the sink for effects with intent but no confirmation.

#### 10.7.3 Checkpoints
Variables and loop positions are checkpointed with each confirmation.

### 10.8 Statistics
Counts by state, oldest pending age, depth per workflow, lease ages.

### 10.9 Queue process
The queue runs as its own process speaking a length-prefixed request/response protocol over a local socket.

### 10.10 PostgreSQL backend
A second backend implements the same contract on PostgreSQL with row-level locking and skip-locked leasing.

## 11. Crash model and suite

### 11.1 Invariants
I1 each job's effect applied exactly once. I2 each job ends done (or dead when poisoned). I3 no two robots hold unexpired leases on the same job at once. I4 stale completions are rejected.

### 11.2 Simulated filesystem
Writes not yet synced may be lost on crash; a write may be torn at any 512-byte boundary; unsynced writes may be reordered; a rename is durable only after the directory is synced.

#### 11.2.3 Torn and lost writes
The suite injects torn records and lost synced writes at chosen points.

#### 11.2.4 Disk full
Appends fail when space runs out; nothing unsynced may be acknowledged.

### 11.3 Scenarios
The suite is listed in `src/crash/scenarios.ts`. C18 (a million jobs, every fault kind) must complete within 15 minutes on 4 cores.

### 11.4 Time and network faults
Clock skew per robot, partitions between robot and queue, slow robots.

### 11.5 Process-level runs
Queue and robots run as real processes and are killed with SIGKILL at random points; invariants are read from the effect sink.

### 11.6 Gate
The suite fails when any scenario fails or is blocked.

## 12. Recorder

### 12.2 Injection
A page script captures input events and fingerprints (with visual signals) and posts them to the recorder.

### 12.3 Coalescing
Keystrokes become type steps; clicks followed by navigation become click plus implicit wait; focus noise and accidental double clicks are dropped.

### 12.4 Sessions
Recording starts, pauses and stops from the editor and saves a new workflow.

### 12.5 Extraction by example
Selecting an element or table during recording creates an extract step.

### 12.6 Frames and shadow roots
Targets in iframes and shadow roots are recorded with their context path.

## 13. Server and interface

### 13.1 Server
Local HTTP server bound to 127.0.0.1 serving the UI and a JSON API.

### 13.2 Workflow API
Create, read, update, delete and list workflows with validation, versions and history.

### 13.3 Editor
Canvas editor with nested blocks, drag to reorder, inline expressions with type errors, target thumbnails, undo and redo.

### 13.4 Target inspector
Shows fingerprint, last match with per-signal scores and alternatives; supports re-picking on a live page.

### 13.5 Run from editor
Live step highlighting, pause and step.

### 13.6 Run viewer
Runs list with filters; per-step view with before and after screenshots, resolution details and errors.

### 13.7 Queue dashboard
Counts, depth per workflow, dead-letter list with requeue, job search.

### 13.8 Robot dashboard
Current job and step, memory, health; drain and restart.

### 13.9 Repair queue
Jobs waiting for repair with candidates highlighted on the page snapshot.

### 13.10 Schedules
Create and edit schedules with input sets.

### 13.11 Accuracy viewer
Reports filtered by operator and archetype with drill-down into explained failures.

### 13.12 End-to-end tests
Browser tests for record, edit, run, inspect and repair.

## 14. Budgets

Numbers live in `fixtures/budgets.json`.

### 14.1 Accuracy throughput
The certified million-page run must finish within `fullRunMaxMinutes` on 4 cores.

### 14.2 Matcher latency
p50 and p99 per match within budget; at most `maxCandidatesScored` candidates.

### 14.3 Memory
Runner workers stay under 1.5 GB each.

### 14.4 Queue
Enqueue and lease-complete throughput with durability on; recovery of a million-job queue within `recoveryMaxSeconds`.

### 14.5 Robots
100 contexts within `maxRssMegabytes` total, at `stepsPerSecondAggregate` or better.

## 15. Compatibility

Workflow and fingerprint formats are versioned. A release must load every earlier version.
