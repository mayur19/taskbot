# Tasks

This is the full work breakdown for Taskbot. Every task has an ID, a size, the tasks it depends on, the spec section it implements, what it covers, how we decide it is done, and the test that proves it. Stubs in the code name these IDs, so `grep -rn TB-301 src` shows where a task plugs in.

**Sizes** are relative. **S** is a focused change in one module. **M** touches a few modules and needs its own tests. **L** is a subsystem or an algorithm with a reference to match. **XL** is a large, open-ended piece where most of the difficulty is in getting the details right at full scale.

**Totals:** 151 tasks, 9 done. Sizes: 33 S, 79 M, 36 L, 3 XL.

Two bars decide whether the project works, and most tasks feed one of them:

- **Selector accuracy:** on the certified corpus of one million generated pages with every mutation operator enabled, re-find the recorded element at least 95% of the time and return a wrong element at most 1% of the time (`npm run accuracy:full`).
- **Exactly-once effect:** a hundred robots drain a million jobs through robot deaths, dropped acknowledgements and queue crashes with no job lost and no job applied twice (`npm run crash -- --heavy`).

## Milestones

- [M1. DOM and HTML parsing](#m1) (10 tasks)
- [M2. Page generator and mutation operators](#m2) (32 tasks)
- [M3. Fingerprints and the selector engine](#m3) (32 tasks)
- [M4. Durable queue and crash safety](#m4) (29 tasks)
- [M5. Workflow language and interpreter](#m5) (13 tasks)
- [M6. Robot runtime](#m6) (11 tasks)
- [M7. Recorder](#m7) (5 tasks)
- [M8. Server, editor and run viewer](#m8) (12 tasks)
- [M9. Performance and hardening](#m9) (7 tasks)

<a id="m1"></a>
## M1. DOM and HTML parsing

The parser and DOM model the selector engine, generator and recorder all share.

### TB-101 · Forgiving HTML parser, core subset (done)
- **Size:** M · **Depends on:** — · **Spec:** §2.2
- **Scope:** Tags, attributes (quoted, unquoted, boolean), void and raw-text elements, comments, doctype, numeric and common named references, implied end tags for p/li/option/tr/td/th/dt/dd.
- **Done when:** Parser handles every page the generator emits and the cases in tests/dom.test.ts.
- **Test:** `tests/dom.test.ts`

### TB-102 · DOM model with ground-truth identities (done)
- **Size:** S · **Depends on:** — · **Spec:** §2.1
- **Scope:** Element/Text/Comment nodes, attribute order preserved, clone, walk, text content, truth identity invisible to matchers.
- **Done when:** Mutations and the runner can carry identities through deep clones.
- **Test:** `tests/gen.test.ts`

### TB-103 · Full named character reference table
- **Size:** S · **Depends on:** TB-101 · **Spec:** §2.2.4
- **Scope:** Complete named-entity table, including legacy forms without a trailing semicolon in text and the attribute-value exception.
- **Done when:** Decoding matches the reference table for every entity; legacy cases behave as browsers do.
- **Test:** `tests/dom-entities.test.ts`

### TB-104 · Table and formatting tree-construction rules
- **Size:** L · **Depends on:** TB-101 · **Spec:** §2.3
- **Scope:** Foster parenting of misplaced table content, the formatting-element reconstruction and adoption steps, so mis-nested markup produces browser-shaped trees.
- **Done when:** A corpus of 300 hand-written mis-nested snippets produces the expected trees (stored as fixtures).
- **Test:** `tests/dom-treebuilder.test.ts`

### TB-105 · Templates, foreign content and shadow roots
- **Size:** L · **Depends on:** TB-104 · **Spec:** §2.4
- **Scope:** Template contents as a separate fragment; svg and math namespaces with case-sensitive attributes; declarative shadow roots kept as a distinct subtree type the matcher can see into.
- **Done when:** Fixtures with svg icons, templates and declarative shadow roots parse into the expected shape.
- **Test:** `tests/dom-foreign.test.ts`

### TB-106 · Streaming parse for large pages
- **Size:** M · **Depends on:** TB-101 · **Spec:** §2.5
- **Scope:** Incremental parser API that accepts chunks, so 5 MB pages parse without building one giant string; bounded memory per open element.
- **Done when:** A 20 MB generated page parses in under 400 ms with peak heap growth under 3x the input size.
- **Test:** `tests/dom-stream.test.ts`

### TB-107 · Compact DOM storage for the accuracy runner
- **Size:** L · **Depends on:** TB-102 · **Spec:** §2.6
- **Scope:** Struct-of-arrays page representation (tag ids, attribute pools, child ranges) with interned strings, used by the runner and engine hot paths; the object DOM remains for editing.
- **Done when:** Converting either way is lossless on 100k pages; the runner's per-page allocation drops by at least 5x.
- **Test:** `tests/dom-compact.test.ts`

### TB-108 · Selector language subset
- **Size:** M · **Depends on:** TB-101 · **Spec:** §2.7
- **Scope:** Parse and evaluate CSS selectors: type, class, id, attribute operators, descendant/child/sibling combinators, :nth-child/of-type, :not, :has. Used for explicit fallbacks and for tests.
- **Done when:** Behaviour matches a table of 400 selector/expected-match cases.
- **Test:** `tests/dom-selectors.test.ts`

### TB-109 · Accessibility tree derivation
- **Size:** L · **Depends on:** TB-105 · **Spec:** §2.8
- **Scope:** Compute role, accessible name and description for every element using the naming rules (aria-labelledby, aria-label, label, title, content), with role inference for native elements.
- **Done when:** Names and roles match 250 hand-checked fixtures; the engine can use them as signals.
- **Test:** `tests/dom-a11y.test.ts`

### TB-110 · Visibility and hidden-state model
- **Size:** M · **Depends on:** TB-109 · **Spec:** §2.9
- **Scope:** Decide whether an element is perceivable from markup alone: hidden attribute, aria-hidden, inert, display-none inline styles, closed details, inactive tabs. Live pages refine this with layout data (TB-306).
- **Done when:** Visibility verdicts match fixtures; hidden decoys are never returned by the engine.
- **Test:** `tests/dom-visibility.test.ts`

<a id="m2"></a>
## M2. Page generator and mutation operators

The corpus the accuracy bar is measured on. Pages are regenerated from seeds, never stored.

### TB-200 · Seeded page generator, first four archetypes (done)
- **Size:** M · **Depends on:** TB-102 · **Spec:** §5.2
- **Scope:** Login, table, catalog and settings pages with headers, footers, labelled inputs and ground-truth tagging of interactive elements.
- **Done when:** Pages are a pure function of (seed, index); every page has at least three targets.
- **Test:** `tests/gen.test.ts`

### TB-201 · Remaining page archetypes
- **Size:** L · **Depends on:** TB-200 · **Spec:** §5.2
- **Scope:** Checkout, dashboard with widgets, multi-step wizard, inbox with threads, calendar grid, kanban board, report with nested tables, admin list with bulk actions and per-row menus. Each archetype has its own realistic structure and density.
- **Done when:** Twelve archetypes, evenly mixed; per-archetype element counts and depth match the distributions in SPEC §5.2.
- **Test:** `tests/gen-archetypes.test.ts`

### TB-202 · Component library layer
- **Size:** L · **Depends on:** TB-201 · **Spec:** §5.3
- **Scope:** Generate pages from reusable component templates (buttons, menus, modals, data grids, date pickers, comboboxes) with several markup styles each, imitating different front-end frameworks' output.
- **Done when:** At least 30 components in three markup styles; the same logical page renders in every style.
- **Test:** `tests/gen-components.test.ts`

### TB-203 · Density and size controls
- **Size:** M · **Depends on:** TB-201 · **Spec:** §5.4
- **Scope:** Generator knobs for page size (200 to 20,000 elements), nesting depth, repetition (lists of 1 to 2,000 rows) and look-alike density.
- **Done when:** Size distribution of a 100k-page sample matches the target histogram in SPEC §5.4.
- **Test:** `tests/gen-density.test.ts`

### TB-204 · Look-alike pressure
- **Size:** L · **Depends on:** TB-202 · **Spec:** §5.5
- **Scope:** Deliberately place near-identical elements: many 'Edit' buttons per table row, repeated cards, duplicated forms, sticky headers repeating nav links, so text alone never identifies a target.
- **Done when:** At least 40% of targets have three or more same-text siblings in the page; tracked by a corpus statistic.
- **Test:** `tests/gen-lookalike.test.ts`

### TB-205 · Generator corpus statistics
- **Size:** S · **Depends on:** TB-203 · **Spec:** §5.6
- **Scope:** Report generator distributions (archetype mix, element counts, targets per page, ambiguity ratio) for any seed range.
- **Done when:** `npm run gen -- --stats` prints the table in SPEC §5.6 for 100k pages in under a minute.
- **Test:** `tests/gen-stats.test.ts`

### TB-210 · First mutation operators (M01 to M05) (done)
- **Size:** M · **Depends on:** TB-200 · **Spec:** §6.2
- **Scope:** Class hashing, wrapper insertion, sibling reordering, rewording, id churn; all keep targets alive.
- **Done when:** Operators change at least 90% of pages and never lose a target.
- **Test:** `tests/gen.test.ts`

### TB-211 · M06 look-alike duplicate
- **Size:** M · **Depends on:** TB-204 · **Spec:** §6.2
- **Scope:** Insert a near copy of the target's neighbourhood (same text, classes and shape) elsewhere on the page, sometimes before the original.
- **Done when:** Duplicates differ from the original only in position and context; ground truth stays on the original.
- **Test:** `tests/mut-m06.test.ts`

### TB-212 · M07 shadow nesting
- **Size:** L · **Depends on:** TB-105 · **Spec:** §6.2
- **Scope:** Move a component subtree into a shadow-root container, changing paths and scoping, as web-component migrations do.
- **Done when:** Targets inside moved subtrees remain addressable through the shadow boundary.
- **Test:** `tests/mut-m07.test.ts`

### TB-213 · M10 attribute churn
- **Size:** S · **Depends on:** TB-210 · **Spec:** §6.2
- **Scope:** Rename or drop data-* and aria attributes, change attribute order, add tracking attributes.
- **Done when:** Distribution of churn matches SPEC §6.2.10.
- **Test:** `tests/mut-m10.test.ts`

### TB-214 · M11 table column reorder
- **Size:** M · **Depends on:** TB-201 · **Spec:** §6.2
- **Scope:** Reorder, add and remove table columns, keeping row action buttons in their rows but moving their cell positions.
- **Done when:** Row-level targets survive; their column index changes in at least 70% of applications.
- **Test:** `tests/mut-m11.test.ts`

### TB-215 · M08 language swap
- **Size:** L · **Depends on:** TB-210 · **Spec:** §6.2
- **Scope:** Translate visible copy into one of several languages using the vocabulary tables (extended to 500 phrases per language), including direction changes for one right-to-left language.
- **Done when:** Text signals become unusable for swapped pages; structure is unchanged.
- **Test:** `tests/mut-m08.test.ts`

### TB-216 · M09 layout shift
- **Size:** L · **Depends on:** TB-306 · **Spec:** §6.2
- **Scope:** Change synthetic layout boxes: column count, responsive breakpoints, element sizes; only meaningful once geometry signals exist.
- **Done when:** Geometry signal distances move by the configured amounts; DOM order may also change.
- **Test:** `tests/mut-m09.test.ts`

### TB-217 · M12 text split
- **Size:** S · **Depends on:** TB-210 · **Spec:** §6.2
- **Scope:** Split text across inline spans, add icons and badges inside buttons, insert zero-width and non-breaking spaces.
- **Done when:** Normalised text is unchanged; raw text nodes differ.
- **Test:** `tests/mut-m12.test.ts`

### TB-218 · M13 icon-only replacement
- **Size:** M · **Depends on:** TB-217 · **Spec:** §6.2
- **Scope:** Replace a button's text with an icon element, moving the words to aria-label or title only, or dropping them.
- **Done when:** Engine must rely on accessible name or context; dropped-name cases are labelled for abstention scoring.
- **Test:** `tests/mut-m13.test.ts`

### TB-219 · M14 element retag
- **Size:** M · **Depends on:** TB-210 · **Spec:** §6.2
- **Scope:** Turn buttons into links with role=button, divs with click handlers, or inputs of type submit; links into buttons.
- **Done when:** Tag changes without behaviour change; role inference (TB-109) recovers the role.
- **Test:** `tests/mut-m14.test.ts`

### TB-220 · M15 modal overlay
- **Size:** M · **Depends on:** TB-202 · **Spec:** §6.2
- **Scope:** Move a form or confirmation into a dialog container appended at the end of body, as portal-based components do.
- **Done when:** Targets inside the dialog keep their truth; path and ancestors change completely.
- **Test:** `tests/mut-m15.test.ts`

### TB-221 · M16 pagination shift
- **Size:** L · **Depends on:** TB-201 · **Spec:** §6.2
- **Scope:** Rows move between pages or sort orders change, so the recorded row is now at a different index, or absent and expected to be absent.
- **Done when:** Scenario labels say whether the target should be found or the engine should abstain.
- **Test:** `tests/mut-m16.test.ts`

### TB-222 · M17 list virtualisation
- **Size:** L · **Depends on:** TB-221 · **Spec:** §6.2
- **Scope:** Only a window of a long list is rendered, with spacer elements, and the window position differs from recording time.
- **Done when:** Out-of-window targets are labelled 'must abstain'; in-window targets must be found.
- **Test:** `tests/mut-m17.test.ts`

### TB-223 · M18 framework re-render
- **Size:** S · **Depends on:** TB-202 · **Spec:** §6.2
- **Scope:** Insert hydration comments, change attribute order and generated ids, add wrapper fragments, as a framework upgrade does.
- **Done when:** Changes are cosmetic; a good engine should be unaffected.
- **Test:** `tests/mut-m18.test.ts`

### TB-224 · M19 form restructure
- **Size:** M · **Depends on:** TB-202 · **Spec:** §6.2
- **Scope:** Move labels before, after or around inputs, regroup fields into fieldsets, switch label[for] to aria-labelledby.
- **Done when:** Label association is preserved in meaning; markup differs.
- **Test:** `tests/mut-m19.test.ts`

### TB-225 · M20 content insertion
- **Size:** S · **Depends on:** TB-210 · **Spec:** §6.2
- **Scope:** Insert banners, cookie notices, promo blocks and extra navigation at various depths.
- **Done when:** Inserted content pushes structural positions; sometimes contains decoy buttons with target-like text.
- **Test:** `tests/mut-m20.test.ts`

### TB-226 · M21 target removed
- **Size:** M · **Depends on:** TB-221 · **Spec:** §6.2
- **Scope:** Remove the target (and sometimes leave a similar element), recording that the correct answer is to abstain.
- **Done when:** The runner scores any answer on these targets as wrong and abstention as correct.
- **Test:** `tests/mut-m21.test.ts`

### TB-227 · M22 near-duplicate row
- **Size:** M · **Depends on:** TB-211 · **Spec:** §6.2
- **Scope:** Insert a row identical to the target's row directly above or below it.
- **Done when:** Only order distinguishes the rows; tests the engine's ordinal and context reasoning.
- **Test:** `tests/mut-m22.test.ts`

### TB-228 · M23 responsive collapse
- **Size:** M · **Depends on:** TB-216 · **Spec:** §6.2
- **Scope:** Collapse navigation into a menu button with hidden items, duplicate nav for mobile and desktop with one hidden.
- **Done when:** Hidden duplicates must never be chosen when a visible equivalent exists.
- **Test:** `tests/mut-m23.test.ts`

### TB-229 · M24 compound release
- **Size:** L · **Depends on:** TB-211,TB-212,TB-215,TB-220,TB-224 · **Spec:** §6.3
- **Scope:** Apply five to nine operators together with correlated parameters, modelling a redesign rather than a tweak.
- **Done when:** Compound pages are a fixed share of the certified corpus (SPEC §6.3).
- **Test:** `tests/mut-m24.test.ts`

### TB-230 · Accuracy runner (done)
- **Size:** M · **Depends on:** TB-210 · **Spec:** §7
- **Scope:** Generate, fingerprint, mutate, re-find and score; per-operator and per-archetype tallies; bars and blockers in the report.
- **Done when:** `npm run accuracy` reports correct/wrong/not-found against the 95%/1% bars.
- **Test:** `tests/match.test.ts`

### TB-231 · Mutation levels and corpus recipe
- **Size:** M · **Depends on:** TB-229 · **Spec:** §6.3
- **Scope:** Named levels (light, release, redesign, hostile) controlling operator mix; the certified corpus recipe fixed in a versioned file.
- **Done when:** Recipe file versioned; changing it changes the corpus hash printed in reports.
- **Test:** `tests/corpus-recipe.test.ts`

### TB-232 · Expected-absent labelling in the runner
- **Size:** S · **Depends on:** TB-226 · **Spec:** §7.3
- **Scope:** Support targets whose correct answer is abstention; score them separately and fold them into the bars as SPEC §7.3 describes.
- **Done when:** Reports show must-find and must-abstain tallies separately.
- **Test:** `tests/accuracy-absent.test.ts`

### TB-233 · Hostile operator search
- **Size:** XL · **Depends on:** TB-229,TB-322 · **Spec:** §6.4
- **Scope:** A search over operator parameters that looks for page changes where the engine answers wrongly with high confidence, and adds the worst cases to a regression set.
- **Done when:** Search finds at least 200 distinct failing cases against an early engine; cases are minimised and stored as fixtures.
- **Test:** `tests/hostile-search.test.ts`

### TB-234 · Failure explorer output
- **Size:** M · **Depends on:** TB-230 · **Spec:** §7.5
- **Scope:** For each wrong or missed target, write the original and mutated neighbourhoods, the fingerprint and the engine's top candidates with per-signal scores.
- **Done when:** `--explain N` writes N inspectable HTML reports; the run viewer (TB-812) can open them.
- **Test:** `tests/accuracy-explain.test.ts`

### TB-235 · Real-page fixture set
- **Size:** M · **Depends on:** TB-104 · **Spec:** §7.6
- **Scope:** A small hand-made set of pages written to resemble real admin tools and storefronts (not copied from any site), with hand-labelled before and after versions.
- **Done when:** At least 60 page pairs, 600 labelled targets; runner reports them as a separate suite.
- **Test:** `tests/accuracy-handmade.test.ts`

<a id="m3"></a>
## M3. Fingerprints and the selector engine

The core of the project: re-find the recorded element after the page changed, or refuse.

### TB-300 · Fingerprint capture, DOM signals (done)
- **Size:** M · **Depends on:** TB-102 · **Spec:** §3
- **Scope:** Tag, id, name, type, role, classes, text, label, placeholder, stable attributes, path, ancestors, sibling context, nearest heading, shape hash.
- **Done when:** Fingerprints round-trip through JSON and are captured for every target in the runner.
- **Test:** `tests/match.test.ts`

### TB-301 · Candidate index and generation
- **Size:** L · **Depends on:** TB-300,TB-107 · **Spec:** §4.3
- **Scope:** Per-page inverted indexes (tag, role, text tokens, attribute values, class tokens) and a candidate generator that returns a bounded, recall-oriented set for each fingerprint.
- **Done when:** On the certified corpus the true element is in the candidate set for at least 99.7% of must-find targets, with at most 2,000 candidates scored.
- **Test:** `tests/engine-candidates.test.ts`

### TB-302 · Text similarity signal
- **Size:** M · **Depends on:** TB-301 · **Spec:** §4.4.1
- **Scope:** Normalised token and character n-gram similarity of own text, tolerant of splitting, case, punctuation and added badges; synonym-aware via the vocabulary.
- **Done when:** Signal ranks the true element first among same-tag candidates in 90% of reworded cases.
- **Test:** `tests/signal-text.test.ts`

### TB-303 · Label and accessible-name signal
- **Size:** M · **Depends on:** TB-109,TB-302 · **Spec:** §4.4.2
- **Scope:** Compare recorded label/accessible name with each candidate's derived name.
- **Done when:** Recovers icon-only and restructured-form cases where text is gone.
- **Test:** `tests/signal-label.test.ts`

### TB-304 · Attribute signal
- **Size:** M · **Depends on:** TB-301 · **Spec:** §4.4.3
- **Scope:** Weighted comparison of stable attributes (name, type, data-*, href pattern, value) with per-attribute volatility estimates.
- **Done when:** Volatile attributes (generated ids, hashed classes) receive near-zero weight automatically (see TB-320).
- **Test:** `tests/signal-attrs.test.ts`

### TB-305 · Class-token signal
- **Size:** S · **Depends on:** TB-301 · **Spec:** §4.4.4
- **Scope:** Class similarity robust to hashing: semantic tokens compared directly, hashed-looking tokens ignored.
- **Done when:** Hashed-class pages neither help nor mislead the score.
- **Test:** `tests/signal-class.test.ts`

### TB-306 · Visual signals from live pages
- **Size:** L · **Depends on:** TB-601 · **Spec:** §3.7
- **Scope:** Capture box, visibility, colour and font size in the recorder and robots; relative position to labelled landmarks.
- **Done when:** Box and visibility are captured for 100% of recorded targets in the browser tests.
- **Test:** `tests/signal-visual.test.ts`

### TB-307 · Geometry signal
- **Size:** M · **Depends on:** TB-306 · **Spec:** §4.4.5
- **Scope:** Compare relative position (quadrant, distance to nearest label/heading, alignment with siblings) rather than absolute coordinates.
- **Done when:** Survives layout shifts that preserve relative arrangement.
- **Test:** `tests/signal-geometry.test.ts`

### TB-308 · Ancestor-chain signal
- **Size:** M · **Depends on:** TB-301 · **Spec:** §4.4.6
- **Scope:** Align recorded ancestor signatures against each candidate's ancestors allowing inserted and removed wrappers.
- **Done when:** Wrapper insertion and removal cost little; reparenting into a different region costs a lot.
- **Test:** `tests/signal-ancestors.test.ts`

### TB-309 · Neighbourhood signal
- **Size:** M · **Depends on:** TB-301 · **Spec:** §4.4.7
- **Scope:** Compare sibling texts, nearest heading, row context (other cells in the same row) and section titles.
- **Done when:** Distinguishes per-row 'Edit' buttons by their row content.
- **Test:** `tests/signal-neighbourhood.test.ts`

### TB-310 · Ordinal signal
- **Size:** S · **Depends on:** TB-309 · **Spec:** §4.4.8
- **Scope:** Position among look-alikes (third 'Edit' in its table), used only when nothing better separates candidates.
- **Done when:** Near-duplicate-row cases resolve by order where SPEC §4.4.8 says they should.
- **Test:** `tests/signal-ordinal.test.ts`

### TB-311 · Structural alignment by tree edit distance
- **Size:** XL · **Depends on:** TB-107,TB-308 · **Spec:** §4.5
- **Scope:** Record a bounded neighbourhood subtree at capture time; at match time compute an ordered tree edit distance (with a fast lower bound and a pruned exact computation) between it and each surviving candidate's neighbourhood, and map the recorded target node through the alignment.
- **Done when:** Exact distance matches a brute-force reference on 5,000 small tree pairs; median cost per candidate under 60 µs on the certified corpus.
- **Test:** `tests/engine-ted.test.ts`

### TB-312 · Neighbourhood capture format
- **Size:** M · **Depends on:** TB-311 · **Spec:** §3.6
- **Scope:** Serialise a capped neighbourhood (depth, breadth, text clipped) into the fingerprint, version 2, with migration from version 1.
- **Done when:** Version 1 workflows load and are upgraded on first successful match.
- **Test:** `tests/fingerprint-v2.test.ts`

### TB-313 · Anchor landmarks
- **Size:** L · **Depends on:** TB-309 · **Spec:** §4.6
- **Scope:** Pick a few stable anchors near the target at capture (headings, labels, unique texts); at match time locate anchors first and score candidates by their relation to anchors.
- **Done when:** Anchors improve correct rate on compound releases by a measured margin, recorded in the report.
- **Test:** `tests/engine-anchors.test.ts`

### TB-314 · Shadow-boundary aware matching
- **Size:** M · **Depends on:** TB-105,TB-212 · **Spec:** §4.7
- **Scope:** Candidates and signals see through shadow roots with boundary-crossing costs.
- **Done when:** M07 pages reach the same accuracy as non-shadow pages within two points.
- **Test:** `tests/engine-shadow.test.ts`

### TB-315 · Hidden-decoy rejection
- **Size:** S · **Depends on:** TB-110 · **Spec:** §4.8
- **Scope:** Exclude or heavily penalise hidden and inert candidates when a visible one competes.
- **Done when:** Responsive-collapse pages never return hidden duplicates.
- **Test:** `tests/engine-hidden.test.ts`

### TB-320 · Signal combination with learned reliabilities
- **Size:** L · **Depends on:** TB-302,TB-303,TB-304,TB-305,TB-308,TB-309 · **Spec:** §4.9
- **Scope:** Combine per-signal scores as weighted log-odds; estimate weights and volatility per signal and per context from generated training seeds (disjoint from evaluation seeds) by simple counting and coordinate search, no external libraries.
- **Done when:** Weights are reproducible from seed; evaluation corpus is never used for fitting (checked).
- **Test:** `tests/engine-combine.test.ts`

### TB-321 · Confidence calibration
- **Size:** M · **Depends on:** TB-320 · **Spec:** §4.10
- **Scope:** Map combined scores to probabilities with isotonic regression implemented in the project; report calibration error per bucket.
- **Done when:** Expected calibration error below 2% on held-out seeds.
- **Test:** `tests/engine-calibration.test.ts`

### TB-322 · Abstention rule
- **Size:** M · **Depends on:** TB-321 · **Spec:** §4.11
- **Scope:** Answer only when calibrated probability and margin over the runner-up pass thresholds chosen to hold wrong-element at or below 1%; threshold selection is part of the build.
- **Done when:** On held-out seeds the chosen thresholds give wrong <= 1% with correct as high as possible; both reported.
- **Test:** `tests/engine-abstain.test.ts`

### TB-323 · Ambiguity report
- **Size:** S · **Depends on:** TB-322 · **Spec:** §4.11.3
- **Scope:** When abstaining, return the top candidates and the reason (ambiguous, low confidence, missing), for the run log and the editor's repair flow.
- **Done when:** Every abstention carries a reason code and up to three candidates.
- **Test:** `tests/engine-ambiguity.test.ts`

### TB-324 · Fingerprint refresh after success
- **Size:** M · **Depends on:** TB-322 · **Spec:** §3.8
- **Scope:** After a confident match, merge the new observation into the stored fingerprint (keeping history) so slow drift is absorbed.
- **Done when:** A target that changes a little on each of 20 successive versions is still found at version 20.
- **Test:** `tests/engine-refresh.test.ts`

### TB-325 · Multi-page context
- **Size:** M · **Depends on:** TB-301 · **Spec:** §4.12
- **Scope:** Use URL pattern, page title and landmark presence to check that the robot is on the expected kind of page before matching.
- **Done when:** Wrong-page situations abstain with reason 'unexpected page'.
- **Test:** `tests/engine-page-check.test.ts`

### TB-326 · Explicit fallbacks
- **Size:** S · **Depends on:** TB-108 · **Spec:** §4.13
- **Scope:** Optional user-written selectors per step, used as a signal and as a hard override when present and unique.
- **Done when:** Overrides are honoured; conflicts with the engine are logged.
- **Test:** `tests/engine-fallback.test.ts`

### TB-327 · Engine determinism
- **Size:** S · **Depends on:** TB-320 · **Spec:** §4.14
- **Scope:** Same fingerprint and page give the same answer and scores bit for bit, independent of candidate ordering or worker.
- **Done when:** Shuffled-candidate test passes across 10,000 matches.
- **Test:** `tests/engine-determinism.test.ts`

### TB-328 · Signal ablation report
- **Size:** M · **Depends on:** TB-320 · **Spec:** §7.7
- **Scope:** Runner option that disables one signal at a time and reports the accuracy change, to justify each signal.
- **Done when:** Ablation table generated for the full signal set.
- **Test:** `tests/accuracy-ablation.test.ts`

### TB-329 · Matcher micro-benchmarks
- **Size:** S · **Depends on:** TB-301 · **Spec:** §14.2
- **Scope:** Per-match latency distribution and candidate counts on the corpus, against budgets.json.
- **Done when:** p50 and p99 per match reported and compared with budgets.
- **Test:** `tests/bench-matcher.test.ts`

### TB-330 · Accuracy gate
- **Size:** S · **Depends on:** TB-322,TB-229 · **Spec:** §7.4
- **Scope:** Turn the runner into a gate: non-zero exit when the certified run misses either bar.
- **Done when:** CI-style script fails on regression and passes on the certified corpus.
- **Test:** `tests/accuracy-gate.test.ts`

### TB-331 · Certified million-page run
- **Size:** L · **Depends on:** TB-330,TB-340 · **Spec:** §7.4
- **Scope:** Run the certified corpus (one million pages, all operators, recipe version pinned) and publish the report in the repository.
- **Done when:** Report shows correct >= 95%, wrong <= 1%, within the time budget on 4 cores.
- **Test:** `scripts: accuracy:full`

### TB-340 · Parallel runner on worker threads
- **Size:** L · **Depends on:** TB-230,TB-107 · **Spec:** §7.8
- **Scope:** Shard pages across worker threads with deterministic merging, shared read-only vocabulary, and transferable compact pages.
- **Done when:** Four workers give at least 3.3x the single-thread throughput; results are identical to the single-thread run.
- **Test:** `tests/accuracy-parallel.test.ts`

### TB-341 · Streaming report and resumable runs
- **Size:** M · **Depends on:** TB-340 · **Spec:** §7.8
- **Scope:** Write partial tallies periodically so a million-page run can resume after interruption without changing the result.
- **Done when:** Killed and resumed runs produce byte-identical final reports.
- **Test:** `tests/accuracy-resume.test.ts`

### TB-342 · Corpus hashing
- **Size:** S · **Depends on:** TB-231 · **Spec:** §7.9
- **Scope:** Hash of generator version, recipe and seed range printed in every report so results are comparable.
- **Done when:** Any generator change alters the hash; identical runs share it.
- **Test:** `tests/corpus-hash.test.ts`

### TB-343 · Engine memory budget
- **Size:** M · **Depends on:** TB-301 · **Spec:** §14.3
- **Scope:** Bound per-page index memory; reuse buffers across pages in the runner and across steps in robots.
- **Done when:** Runner RSS stays under 1.5 GB per worker over a million pages.
- **Test:** `tests/bench-memory.test.ts`

<a id="m4"></a>
## M4. Durable queue and crash safety

Exactly-once effect for a million jobs and a hundred robots, through robot deaths and queue crashes.

### TB-400 · Crash simulator, first version (done)
- **Size:** M · **Depends on:** — · **Spec:** §11
- **Scope:** Virtual clock, robots, non-idempotent effect sink, faults (robot kill, kill after effect, dropped ack, queue crash), invariants I1 to I4, scenario list.
- **Done when:** Fault-free scenarios pass on the naive queue; fault scenarios fail with clear violations.
- **Test:** `tests/crash.test.ts`

### TB-401 · Journal record format and append path
- **Size:** L · **Depends on:** — · **Spec:** §10.4
- **Scope:** Length-prefixed, checksummed records for enqueue, lease, heartbeat, complete, fail, dead-letter; append through a single writer.
- **Done when:** Records round-trip; a corrupted checksum is detected on read.
- **Test:** `tests/queue-journal.test.ts`

### TB-402 · Group commit
- **Size:** M · **Depends on:** TB-401 · **Spec:** §10.4.3
- **Scope:** Batch appends and fsync once per batch; acknowledge callers only after their record is durable.
- **Done when:** Throughput >= 20,000 enqueues/s with durability preserved under the simulated filesystem.
- **Test:** `tests/queue-groupcommit.test.ts`

### TB-403 · Recovery: snapshot plus journal replay
- **Size:** L · **Depends on:** TB-401,TB-408 · **Spec:** §10.6
- **Scope:** Rebuild the queue index from the latest valid snapshot and the journal tail; stop at the first torn or corrupt record; truncate safely.
- **Done when:** C06 to C08 pass; recovery of a million-job queue completes in under 10 s.
- **Test:** `crash: C06 C07 C08`

### TB-404 · Leasing with fencing tokens
- **Size:** M · **Depends on:** TB-401 · **Spec:** §10.5
- **Scope:** Lease the next runnable job with a monotonically increasing token; order by priority then age; per-workflow concurrency limits.
- **Done when:** C01 and C02 pass against the journal queue.
- **Test:** `crash: C01 C02`

### TB-405 · Heartbeats and lease expiry
- **Size:** M · **Depends on:** TB-404 · **Spec:** §10.5.2
- **Scope:** Expired leases return jobs to pending; heartbeats extend leases; expiry is evaluated on the queue clock only.
- **Done when:** C03 and C09 pass.
- **Test:** `crash: C03 C09`

### TB-406 · Fenced completion
- **Size:** S · **Depends on:** TB-404 · **Spec:** §10.5.3
- **Scope:** Completion and failure must present the current token; stale tokens are rejected and logged.
- **Done when:** Invariant I4 tests pass; a robot resurrected after expiry cannot complete.
- **Test:** `tests/queue-fencing.test.ts`

### TB-407 · Retry, backoff and dead-letter
- **Size:** M · **Depends on:** TB-406 · **Spec:** §10.5.4
- **Scope:** Attempt counting, exponential backoff with jitter from a seeded source, dead-letter after max attempts, manual requeue.
- **Done when:** Poison jobs land in dead-letter after the configured attempts; others complete.
- **Test:** `tests/queue-retry.test.ts`

### TB-408 · Snapshots and compaction
- **Size:** L · **Depends on:** TB-401 · **Spec:** §10.6.2
- **Scope:** Write consistent snapshots of the index without stopping appends; delete journal segments covered by a snapshot.
- **Done when:** Disk usage stays bounded over a 10-million-job soak; recovery uses the latest snapshot.
- **Test:** `tests/queue-snapshot.test.ts`

### TB-409 · Queue statistics and state lookup
- **Size:** S · **Depends on:** TB-404 · **Spec:** §10.8
- **Scope:** Counts by state, oldest pending age, per-workflow depth, lease ages.
- **Done when:** Stats agree with a full scan in randomised tests.
- **Test:** `tests/queue-stats.test.ts`

### TB-410 · Simulated filesystem
- **Size:** L · **Depends on:** — · **Spec:** §11.2
- **Scope:** An in-memory filesystem that models what survives a crash: unsynced writes may be lost, torn at sector boundaries or reordered, renames are atomic only after directory fsync.
- **Done when:** Model behaviour matches the cases in SPEC §11.2; the journal queue runs on it in the simulator.
- **Test:** `tests/simfs.test.ts`

### TB-411 · Queue crash hook on the simulated filesystem
- **Size:** S · **Depends on:** TB-410 · **Spec:** §11.2
- **Scope:** `crash()` discards unsynced state according to the filesystem model; `recover()` reopens from what survived.
- **Done when:** C06 to C08 exercise real loss patterns, not a cleared map.
- **Test:** `crash: C06`

### TB-412 · Torn and lost writes
- **Size:** M · **Depends on:** TB-410 · **Spec:** §11.2.3
- **Scope:** Inject torn records and acknowledged-but-lost fsyncs at chosen points; recovery must never resurrect a half-written job or lose an acknowledged one.
- **Done when:** C11 and C12 pass.
- **Test:** `crash: C11 C12`

### TB-413 · Disk-full handling
- **Size:** M · **Depends on:** TB-402 · **Spec:** §11.2.4
- **Scope:** Appends fail cleanly when space runs out; callers get an error, nothing is acknowledged that is not durable, and the queue resumes when space returns.
- **Done when:** C13 passes.
- **Test:** `crash: C13`

### TB-414 · Clock skew
- **Size:** M · **Depends on:** TB-405 · **Spec:** §11.4
- **Scope:** Robots with skewed clocks; lease logic must depend only on the queue's clock.
- **Done when:** C14 passes.
- **Test:** `crash: C14`

### TB-415 · Network partition
- **Size:** M · **Depends on:** TB-405 · **Spec:** §11.4
- **Scope:** A partitioned robot keeps working past its lease; its later completion must be fenced off and its effect must not double-apply.
- **Done when:** C15 passes.
- **Test:** `crash: C15`

### TB-416 · Slow robots and late heartbeats
- **Size:** S · **Depends on:** TB-405 · **Spec:** §11.4
- **Scope:** Robots whose steps take longer than the lease; adaptive lease extension within limits.
- **Done when:** C16 passes.
- **Test:** `crash: C16`

### TB-417 · Process-level crash runs
- **Size:** L · **Depends on:** TB-418,TB-601 · **Spec:** §11.5
- **Scope:** Run the queue and robots as real child processes and kill them with SIGKILL at random points; same invariants checked from the effect sink.
- **Done when:** 200 random kill runs with 10,000 jobs each show no loss and no duplicate.
- **Test:** `scripts: crash -- --processes`

### TB-418 · Queue server process and protocol
- **Size:** L · **Depends on:** TB-404 · **Spec:** §10.9
- **Scope:** Run the queue as its own process with a small length-prefixed protocol over a local socket; robots and the server talk to it.
- **Done when:** Protocol fuzzing finds no crash; latency p99 under 5 ms at 2,000 leases/s.
- **Test:** `tests/queue-protocol.test.ts`

### TB-419 · PostgreSQL backend
- **Size:** L · **Depends on:** TB-404 · **Spec:** §10.10
- **Scope:** Second implementation of the queue on PostgreSQL using row locks and skip-locked leasing; same contract and test suite.
- **Done when:** The full crash suite (except filesystem-level faults) passes against a local PostgreSQL.
- **Test:** `tests/queue-postgres.test.ts`

### TB-420 · Idempotency keys end to end
- **Size:** M · **Depends on:** TB-406 · **Spec:** §10.7
- **Scope:** Every external effect a workflow performs carries the job's idempotency key plus step number; the effect sink contract is documented.
- **Done when:** Keys are present on 100% of effects in the simulator.
- **Test:** `tests/queue-idempotency.test.ts`

### TB-421 · Effect outbox protocol
- **Size:** L · **Depends on:** TB-420 · **Spec:** §10.7.2
- **Scope:** Robots record intent before an effect and confirmation after; a re-leased job resumes after the last confirmed effect instead of repeating it.
- **Done when:** C04, C05 and C10 pass.
- **Test:** `crash: C04 C05 C10`

### TB-422 · Checkpointed workflow state
- **Size:** M · **Depends on:** TB-421,TB-501 · **Spec:** §10.7.3
- **Scope:** Variables and loop positions checkpointed at each confirmed effect so a resumed job continues mid-loop.
- **Done when:** A job killed at iteration 37 of 50 resumes at 38 with identical variables.
- **Test:** `tests/queue-checkpoint.test.ts`

### TB-423 · Job cancellation
- **Size:** S · **Depends on:** TB-406 · **Spec:** §10.5.5
- **Scope:** Cancel pending or running jobs; running robots see cancellation on their next heartbeat and stop at a safe point.
- **Done when:** Cancelled jobs never apply effects after the cancel is acknowledged.
- **Test:** `tests/queue-cancel.test.ts`

### TB-424 · Scheduled and recurring jobs
- **Size:** M · **Depends on:** TB-404 · **Spec:** §10.5.6
- **Scope:** Not-before times and cron-like schedules, with exactly-once enqueue per schedule tick across restarts.
- **Done when:** No schedule tick is missed or doubled across 100 simulated restarts.
- **Test:** `tests/queue-schedule.test.ts`

### TB-430 · Mixed-fault soak at ten thousand jobs
- **Size:** M · **Depends on:** TB-403,TB-405,TB-421 · **Spec:** §11.3
- **Scope:** C17: a hundred robots with random kills, dropped acks and queue crashes.
- **Done when:** C17 passes for 50 different seeds.
- **Test:** `crash: C17`

### TB-431 · Mixed-fault soak at one million jobs
- **Size:** L · **Depends on:** TB-430,TB-412 · **Spec:** §11.3
- **Scope:** C18: every fault kind at a million jobs.
- **Done when:** C18 passes within the time limit in SPEC §11.3.
- **Test:** `crash: C18 --heavy`

### TB-432 · Million-job throughput
- **Size:** M · **Depends on:** TB-402,TB-404 · **Spec:** §14.4
- **Scope:** C19: a hundred robots drain a million jobs with no faults.
- **Done when:** Drain completes within the budget in fixtures/budgets.json.
- **Test:** `crash: C19 --heavy`

### TB-433 · Crash suite gate
- **Size:** S · **Depends on:** TB-431 · **Spec:** §11.6
- **Scope:** Non-zero exit when any scenario fails or is blocked.
- **Done when:** Gate passes on main.
- **Test:** `scripts: crash`

<a id="m5"></a>
## M5. Workflow language and interpreter

What a recorded or hand-edited automation means, and how it runs.

### TB-500 · Workflow format and structural validation (done)
- **Size:** S · **Depends on:** — · **Spec:** §8
- **Scope:** Version 1 JSON shape, step kinds, targets, variables, structural validator.
- **Done when:** Sample workflow validates; malformed cases are rejected with paths.
- **Test:** `tests/workflow.test.ts`

### TB-501 · Interpreter core
- **Size:** L · **Depends on:** TB-500,TB-503 · **Spec:** §8.5
- **Scope:** Execute steps against a page driver: control flow, variables, sub-workflow calls with arguments and returns, per-step timeouts.
- **Done when:** A suite of 120 workflows runs against a fake driver with exact expected traces.
- **Test:** `tests/interp-core.test.ts`

### TB-502 · Fake page driver
- **Size:** M · **Depends on:** TB-101 · **Spec:** §8.6
- **Scope:** A driver over the project DOM that simulates clicks, typing, navigation and simple form semantics, for fast interpreter tests without a browser.
- **Done when:** Interpreter suite runs in under 5 s with no browser.
- **Test:** `tests/driver-fake.test.ts`

### TB-503 · Expression language
- **Size:** L · **Depends on:** TB-500 · **Spec:** §8.4
- **Scope:** Lexer, parser and evaluator for expressions: literals, variables, member access, arithmetic, comparison, boolean logic, string functions, list and table helpers, string templates.
- **Done when:** 300 expression cases with exact results and error messages.
- **Test:** `tests/expr.test.ts`

### TB-504 · Static type checking of workflows
- **Size:** L · **Depends on:** TB-503 · **Spec:** §8.4.5
- **Scope:** Infer and check expression types against declared variables, extracted values and sub-workflow signatures; report errors with step paths.
- **Done when:** Type-checker suite of 200 workflows produces exactly the expected diagnostics.
- **Test:** `tests/typecheck.test.ts`

### TB-505 · Data extraction
- **Size:** M · **Depends on:** TB-501 · **Spec:** §8.7
- **Scope:** Extract text, values, attributes and whole tables (header detection, merged cells, pagination follow) into typed variables.
- **Done when:** Table extraction matches expected records on 50 generated tables, including multi-page ones.
- **Test:** `tests/extract.test.ts`

### TB-506 · Waiting semantics
- **Size:** M · **Depends on:** TB-501 · **Spec:** §8.8
- **Scope:** Auto-wait for targets to appear and become actionable; explicit waits on conditions; network-idle heuristics in the browser driver.
- **Done when:** No fixed sleeps anywhere in the runtime; timing tests pass under artificial delays.
- **Test:** `tests/interp-wait.test.ts`

### TB-507 · Error handling and retries in workflows
- **Size:** M · **Depends on:** TB-501 · **Spec:** §8.9
- **Scope:** try/catch blocks, retry counts with backoff, error classification (target missing, ambiguous, page error, timeout).
- **Done when:** Error classes are reported in run logs and drive retries correctly.
- **Test:** `tests/interp-errors.test.ts`

### TB-508 · Loop safety
- **Size:** S · **Depends on:** TB-501 · **Spec:** §8.5.3
- **Scope:** Iteration caps, cycle detection for repeated identical page states, and clean cancellation inside loops.
- **Done when:** Runaway loops stop at the cap with a clear error.
- **Test:** `tests/interp-loops.test.ts`

### TB-509 · Input and secret parameters
- **Size:** S · **Depends on:** TB-501 · **Spec:** §8.10
- **Scope:** Workflow inputs with types and defaults; values marked sensitive are masked in logs and screenshots.
- **Done when:** Masked values never appear in run logs or reports.
- **Test:** `tests/interp-inputs.test.ts`

### TB-510 · Workflow migration
- **Size:** S · **Depends on:** TB-312 · **Spec:** §8.11
- **Scope:** Load older workflow and fingerprint versions and upgrade them on save.
- **Done when:** Version 1 fixtures upgrade and still validate.
- **Test:** `tests/workflow-migrate.test.ts`

### TB-511 · Workflow diff and merge
- **Size:** M · **Depends on:** TB-500 · **Spec:** §8.12
- **Scope:** Structural diff between two workflow versions for review and three-way merge of non-conflicting edits.
- **Done when:** Diff output matches fixtures; merges are correct on 40 cases.
- **Test:** `tests/workflow-diff.test.ts`

### TB-512 · Step repair flow
- **Size:** M · **Depends on:** TB-323,TB-501 · **Spec:** §8.13
- **Scope:** When a step abstains, pause the job in a 'needs repair' state with candidates; an operator picks one, the fingerprint is updated and the job resumes.
- **Done when:** Repair round-trip works in the fake driver and in the editor.
- **Test:** `tests/interp-repair.test.ts`

<a id="m6"></a>
## M6. Robot runtime

Many isolated browser contexts running leased jobs in parallel on one machine.

### TB-601 · Robot pool start-up and context allocation
- **Size:** L · **Depends on:** TB-418 · **Spec:** §9.2
- **Scope:** Start a few browser processes and allocate up to 100 isolated contexts across them; health checks; graceful shutdown.
- **Done when:** Pool of 100 contexts starts in under 30 s and stays within the memory budget.
- **Test:** `tests/robot-pool.test.ts`

### TB-602 · Browser page driver
- **Size:** L · **Depends on:** TB-601,TB-502 · **Spec:** §9.3
- **Scope:** Implement the driver interface over real pages: snapshot the DOM into the project model, resolve targets with the engine, act, capture screenshots.
- **Done when:** Interpreter suite passes against real pages served locally.
- **Test:** `tests/driver-browser.test.ts`

### TB-603 · Robot main loop
- **Size:** M · **Depends on:** TB-602,TB-404 · **Spec:** §9.4
- **Scope:** Lease, run, heartbeat, complete or fail; per-job timeouts; context reset between jobs.
- **Done when:** Robots drain 10,000 local jobs with no leaks.
- **Test:** `tests/robot-loop.test.ts`

### TB-604 · Context recycling and leak control
- **Size:** M · **Depends on:** TB-603 · **Spec:** §9.5
- **Scope:** Recycle contexts after N jobs or memory growth; restart crashed browser processes and re-home their contexts.
- **Done when:** A 6-hour soak shows flat memory and no stuck robots.
- **Test:** `tests/robot-soak.test.ts`

### TB-605 · Local test site server
- **Size:** M · **Depends on:** TB-201 · **Spec:** §9.6
- **Scope:** Serve generated pages and mutated versions over HTTP with simple form handling and fake back-end state, so robots have something real to automate offline.
- **Done when:** Every archetype is servable and interactive.
- **Test:** `tests/testsite.test.ts`

### TB-606 · Effect sink for robots
- **Size:** S · **Depends on:** TB-420,TB-605 · **Spec:** §9.7
- **Scope:** The test site records every effect with its idempotency key, exposing counts for the crash checks.
- **Done when:** Process-level crash runs read loss and duplicate counts from the sink.
- **Test:** `tests/testsite-sink.test.ts`

### TB-607 · Run logs
- **Size:** M · **Depends on:** TB-603 · **Spec:** §9.8
- **Scope:** Structured per-step log: step, target resolution with candidates and confidence, timing, errors; written to disk in a compact format.
- **Done when:** Logs are complete for every step of every run; viewer can read them.
- **Test:** `tests/runlog.test.ts`

### TB-608 · Screenshots and DOM snapshots per step
- **Size:** M · **Depends on:** TB-607 · **Spec:** §9.8.2
- **Scope:** Capture screenshots and DOM snapshots before and after each step, with deduplication and retention limits.
- **Done when:** Storage per 10,000 runs stays within the configured cap.
- **Test:** `tests/runlog-media.test.ts`

### TB-609 · Throttling and politeness
- **Size:** S · **Depends on:** TB-603 · **Spec:** §9.9
- **Scope:** Per-site concurrency limits and pacing so 100 robots do not overload one target site.
- **Done when:** Limits are respected under load tests.
- **Test:** `tests/robot-throttle.test.ts`

### TB-610 · Robot scaling benchmark
- **Size:** M · **Depends on:** TB-604 · **Spec:** §14.5
- **Scope:** Measure aggregate steps per second with 25, 50 and 100 contexts on 4 cores.
- **Done when:** Meets the steps-per-second budget at 100 contexts.
- **Test:** `scripts: bench:robots`

### TB-611 · Robot fault injection
- **Size:** M · **Depends on:** TB-603 · **Spec:** §11.5
- **Scope:** Kill contexts and browser processes mid-step on purpose; verify recovery and exactly-once effects.
- **Done when:** No loss or duplicate across 1,000 injected faults.
- **Test:** `tests/robot-faults.test.ts`

<a id="m7"></a>
## M7. Recorder

Capture a workflow by doing the task once in the browser.

### TB-701 · Injected recording script
- **Size:** L · **Depends on:** TB-300,TB-306 · **Spec:** §12.2
- **Scope:** Script injected into recorded pages that listens to input events, captures fingerprints (with visual signals) and posts them to the recorder.
- **Done when:** Clicks, typing, selects and navigation on all archetypes produce events with complete fingerprints.
- **Test:** `tests/recorder-inject.test.ts`

### TB-702 · Coalescing events into steps
- **Size:** M · **Depends on:** TB-701 · **Spec:** §12.3
- **Scope:** Merge keystrokes into type steps, detect navigations caused by clicks, drop noise (focus churn, accidental double clicks).
- **Done when:** Recorded sessions of 40 scripted tasks produce the expected step lists.
- **Test:** `tests/recorder-coalesce.test.ts`

### TB-703 · Recorder session control
- **Size:** M · **Depends on:** TB-702,TB-801 · **Spec:** §12.4
- **Scope:** Start, pause, stop recording from the editor; open a recorder window; save as a new workflow.
- **Done when:** Full record-save-replay round trip works on the test site.
- **Test:** `tests/recorder-session.test.ts`

### TB-704 · Extraction by example
- **Size:** M · **Depends on:** TB-702,TB-505 · **Spec:** §12.5
- **Scope:** Select an element or table while recording to create an extract step with a variable name.
- **Done when:** Extraction steps recorded this way replay with identical results.
- **Test:** `tests/recorder-extract.test.ts`

### TB-705 · Recording through frames and shadow roots
- **Size:** M · **Depends on:** TB-701,TB-314 · **Spec:** §12.6
- **Scope:** Capture targets inside iframes and shadow roots with the right context path.
- **Done when:** Recorded steps inside frames and shadow roots replay correctly.
- **Test:** `tests/recorder-frames.test.ts`

<a id="m8"></a>
## M8. Server, editor and run viewer

The web interface people use every day.

### TB-800 · Server shell and UI skeleton (done)
- **Size:** S · **Depends on:** — · **Spec:** §13
- **Scope:** Static server, health endpoint, placeholder UI listing a sample workflow.
- **Done when:** `npm run serve` serves the shell.
- **Test:** `manual`

### TB-801 · Workflow API
- **Size:** M · **Depends on:** TB-500 · **Spec:** §13.2
- **Scope:** CRUD for workflows with validation, versions and history stored on disk.
- **Done when:** API tests cover every endpoint and error case.
- **Test:** `tests/api-workflows.test.ts`

### TB-802 · Visual workflow editor
- **Size:** XL · **Depends on:** TB-801,TB-504 · **Spec:** §13.3
- **Scope:** Canvas editor for steps: drag to reorder, nested blocks for if/loops/try, inline expression editing with type errors, target thumbnails, undo/redo.
- **Done when:** Editor tests in the browser cover editing every step kind; type errors show inline.
- **Test:** `tests/ui-editor.spec.ts`

### TB-803 · Target inspector
- **Size:** M · **Depends on:** TB-802,TB-323 · **Spec:** §13.4
- **Scope:** Show a target's fingerprint, its last match with per-signal scores, and alternatives; re-pick a target on a live page.
- **Done when:** Re-picking updates the fingerprint and the step.
- **Test:** `tests/ui-inspector.spec.ts`

### TB-804 · Run from editor
- **Size:** M · **Depends on:** TB-802,TB-603 · **Spec:** §13.5
- **Scope:** Run a workflow on one robot with live step highlighting, pausing and stepping.
- **Done when:** Live run view stays in sync with the robot's progress.
- **Test:** `tests/ui-run.spec.ts`

### TB-805 · Runs API and run viewer
- **Size:** L · **Depends on:** TB-607,TB-608 · **Spec:** §13.6
- **Scope:** List runs with filters; open a run to see each step, screenshots before and after, the resolution decision and errors.
- **Done when:** Viewer opens runs of 500 steps in under a second.
- **Test:** `tests/ui-runs.spec.ts`

### TB-806 · Queue dashboard
- **Size:** M · **Depends on:** TB-409 · **Spec:** §13.7
- **Scope:** Live counts, depth per workflow, dead-letter list with requeue, job search.
- **Done when:** Numbers match queue stats during a load test.
- **Test:** `tests/ui-queue.spec.ts`

### TB-807 · Robot dashboard
- **Size:** M · **Depends on:** TB-603 · **Spec:** §13.8
- **Scope:** Robot list with current job, step, memory and health; drain and restart controls.
- **Done when:** Controls work during a live run of 100 robots.
- **Test:** `tests/ui-robots.spec.ts`

### TB-808 · Repair queue UI
- **Size:** M · **Depends on:** TB-512 · **Spec:** §13.9
- **Scope:** List jobs waiting for repair, show the page with candidates highlighted, accept a choice and resume.
- **Done when:** Repair from the UI resumes the job and updates the workflow.
- **Test:** `tests/ui-repair.spec.ts`

### TB-809 · Schedules UI
- **Size:** S · **Depends on:** TB-424 · **Spec:** §13.10
- **Scope:** Create and edit schedules for workflows with input sets.
- **Done when:** Schedules created in the UI fire as configured.
- **Test:** `tests/ui-schedules.spec.ts`

### TB-810 · Accuracy report viewer
- **Size:** M · **Depends on:** TB-234 · **Spec:** §13.11
- **Scope:** Open accuracy reports, filter by operator and archetype, drill into explained failures.
- **Done when:** Viewer loads a million-page report summary instantly and individual failures on demand.
- **Test:** `tests/ui-accuracy.spec.ts`

### TB-811 · Browser end-to-end tests
- **Size:** M · **Depends on:** TB-802,TB-805 · **Spec:** §13.12
- **Scope:** A browser test suite covering record, edit, run, inspect and repair flows.
- **Done when:** Suite passes headless on the target machine.
- **Test:** `tests/e2e/*.spec.ts`

<a id="m9"></a>
## M9. Performance and hardening

Hold the budgets at full scale on 4 cores.

### TB-901 · Engine hot-path optimisation
- **Size:** L · **Depends on:** TB-311,TB-329 · **Spec:** §14.2
- **Scope:** Profile and optimise candidate generation, signal scoring and alignment; avoid allocations in the inner loop.
- **Done when:** Matcher p50 and p99 inside budgets.json on the certified corpus.
- **Test:** `tests/bench-matcher.test.ts`

### TB-902 · Generator throughput
- **Size:** M · **Depends on:** TB-201,TB-107 · **Spec:** §14.1
- **Scope:** Generate compact pages directly without building the object DOM.
- **Done when:** Generation is under 20% of runner time.
- **Test:** `scripts: accuracy`

### TB-903 · Million-page run within budget
- **Size:** M · **Depends on:** TB-340,TB-901 · **Spec:** §14.1
- **Scope:** Full certified run completes within the minutes budget on 4 cores.
- **Done when:** Measured and recorded in the report.
- **Test:** `scripts: accuracy:full`

### TB-904 · Queue performance
- **Size:** M · **Depends on:** TB-402,TB-418 · **Spec:** §14.4
- **Scope:** Hold enqueue and lease-complete throughput budgets with durability on.
- **Done when:** Budgets met in the queue benchmark.
- **Test:** `scripts: bench:queue`

### TB-905 · Memory budget for 100 robots
- **Size:** M · **Depends on:** TB-604 · **Spec:** §14.5
- **Scope:** Keep total memory for 100 contexts, server and queue under the budget on a 16 GB machine.
- **Done when:** Peak RSS under budget in the scaling benchmark.
- **Test:** `scripts: bench:robots`

### TB-906 · Input hardening
- **Size:** S · **Depends on:** TB-101 · **Spec:** §2.10
- **Scope:** Bound parser work on hostile input: deep nesting, huge attributes, pathological entity sequences.
- **Done when:** Fuzzed inputs never exceed time or memory limits.
- **Test:** `tests/dom-fuzz.test.ts`

### TB-907 · Release checklist and versioning
- **Size:** S · **Depends on:** TB-330,TB-433 · **Spec:** §15
- **Scope:** Version scheme, changelog, compatibility notes for workflow and fingerprint formats.
- **Done when:** Checklist in docs and enforced by a script.
- **Test:** `manual`
