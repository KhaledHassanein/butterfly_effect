# QA browser report (C1 studio, production build)

Role: AI-simulated QA engineer, independent of the people who wrote the app. Not a human credential.
Scope: real Chromium browser tests against the production build. Synthetic model only
(Pumpkin & Co., a fictional shop). Everything below is conditional on that model's stated
assumptions. No result here is a real-world prediction, and a dependency graph is not proof of causation.

## What was tested

| Spec file (`tests/smoke/`) | Covers |
|---|---|
| `core-journey.spec.ts` | Landing, example, Valid badge, fingerprint `efb1b603`, 49 variables, graph canvas and text list, 24 hidden parameters, baseline 626,964, the three suggested selections, chart paths, 14-row table, variable picker, difference toggle, all six stages |
| `conflict-honesty.spec.ts` | `E_INTERVENTION_CONFLICT` with no numbers, Thousand Futures and Fate Weaver unavailable (no numbers, no chart, run button disabled), "Engine partly ready" badge, Ledger capability table |
| `parameter-editing.spec.ts` | Edit `list_price`: new fingerprint, still Valid, baseline changes, edit back restores `efb1b603ae0d`; value -5, min above max and 1e300 give honest errors, never stale numbers |
| `import-malformed.spec.ts` | Good file by chooser and paste; 13 malformed inputs by file and paste (empty, whitespace, text, truncated, binary, `[]`, `{}`, `null`, number, string, missing fields, wrong version, cycle); over 1 MB; 900,000 bytes; 2,000-level nesting; 100 and 5,000-level equations |
| `persistence-export.spec.ts` | Reload, localStorage holds no result numbers, saved copy, corrupted session, CSV and JSON downloads parsed, model export re-imports to the same fingerprint (original and edited) |
| `keyboard.spec.ts` | Full journey by keyboard, keyboard parameter edit, file chooser by keyboard, skip link, focus indicator on every Tab stop of every screen |
| `accessibility.spec.ts` | One h1, accessible names, alt text, no positive tabindex, landmarks, `lang`, title, duplicate ids, chart labels, table captions, live regions, reduced motion |
| `responsive.spec.ts` | 390x844, 768x1024, 1366x900: no sideways scroll on all six stages plus landing, chart and graph size, graph not cropped |

`fixtures.ts` makes every test fail on any `console.error` or uncaught page error, and starts each
browser with empty storage. Config: `playwright.config.ts` (Chromium only, `npm run build` then
`vite preview` on port 4179, no retries, traces and screenshots on failure only).

## Commands and results

```
npm run smoke      ->  115 passed (111 pass, 4 expected-fail), 0 skipped, 0 flaky   (1.1 to 1.4 min; run 3 times, same result)
npx tsc -b         ->  exit 0
npx oxlint         ->  exit 0
npx tsc --ignoreConfig --noEmit --strict ... playwright.config.ts  ->  exit 0 (the root config is not in any tsconfig, so I checked it by hand)
```

Playwright counts an expected failure (`test.fail`) as passed. The 4 expected failures each carry a
defect id. When a defect is fixed its test will start failing with "expected to fail"; delete the
`test.fail` line then. No assertion was weakened and no expected number was changed.

Audited numbers confirmed in the browser: baseline profit 626,964 cents; baseline peak backlog 31.2
orders; ads plus temp pickers +59,625.6; temp pickers alone -42,240; ads days 4 to 7 alone +3,770.76
(the UI keeps 6 significant digits, so it prints 3,770.76 in full); 49 variables; 24 parameters hidden
by default; fingerprint starts `efb1b603`; conflict gives `E_INTERVENTION_CONFLICT` and no tiles.

## Defects

| Id | Severity | What the user sees | Steps | Suspected file | Kind |
|---|---|---|---|---|---|
| D-01 | Medium | A model with a dependency loop is refused with `E_CYCLE`, but the details name the wrong variables: `cycle ["accepted","accepted"]`. The loop I created was `season_factor` and `paid_visits`. The user is told to break a loop that is not there | Import a copy of the example where `season_factor` reads `paid_visits` and `paid_visits` reads `season_factor`. Checked directly against `validateModel` too | `src/core/order.ts` (`findCycle` reports from the whole leftover set, not the loop) | Engine |
| D-02 | Low | Equation nested 5,000 levels deep: "The calculation engine stopped unexpectedly ... extremely deep nesting", code `X_ENGINE_FAILURE`, detail "Maximum call stack size exceeded". Readable and no crash (the studio catches it), but the engine throws instead of returning `E_LIMIT_EXCEEDED`. 100 levels gives a proper coded error | Import a model whose `season_factor` equation is 5,000 nested `add` nodes | `src/core` expression validation (depth check runs after a recursive walk) | Engine |
| D-03 | Medium | After a reload the model comes back but the chosen interventions do not. The page shows "No intervention selected" | Load example, pick a suggested selection, reload | `src/app/state/StudioProvider.tsx`: `saveSession` is called only inside `installDocument`, never when the selection, study settings or optimiser settings change. Code reading only for study and optimiser settings (not tested) | App |
| D-04 | Low | At 390 px wide the dependency graph is drawn wider than its box: nodes are cut off at the left and right edges, and "Fit the graph to the view" does not fix it. Fine at 768 and 1366. The text list under it still gives the same information | Open the example at 390x844, Web of Fate, Dependency graph tab. Measured by reading drawn pixels in the outer 3 columns of the graph canvases (phone: 123 left, 47 right; others 0) | `src/components/graph/DependencyGraphView.tsx`, `layout.ts` (fit or minimum zoom) | App |
| D-05 | Low | The engine badge and the Ledger table say "Selection checking" and "Simulation" are "Not available", yet Parallel Realities simulates and rejects a conflicting selection correctly. The labels understate what works | Open the Ledger and read the capability table | `src/app/engine/port.ts` `CAPABILITY_REQUIREMENTS` asks for `checkSelection` and `computeMetric`, which `src/core/index.ts` does not export | App (capability map), not a calculation error |

Observations, not defects:
- O-1: the upload check allows 1 MiB (1,048,576 bytes) but the engine limit is 1,000,000 bytes. A file between the two gets a readable `E_LIMIT_EXCEEDED` instead of the "larger than 1 MB" message. Harmless, slightly inconsistent.
- O-2: `vite preview` in Vite 8 refuses to start while another preview runs in the same project folder (one was running here). The config uses `--bypass-lock`. Without it `npm run smoke` fails on a machine with a preview already open.
- O-3: a 2,000-level nested array and a 2,000-level nested object field are handled cleanly (`E_SCHEMA`, and accepted-and-ignored, respectively). The "engine throws on deep nesting" case only shows up in equations at 5,000 levels (D-02).
- O-4: `docs/product/C1_STATUS.md` shows as modified in this worktree. I did not touch it.
- `test-results/` is git-ignored (checked).

## Keyboard findings

- The whole core journey works with the keyboard only: open the example (Enter), variable table (one Tab stop, arrows, Enter), tabs (arrows), graph text list (Space), stage navigation, suggested selections, intervention checkboxes (Space), variable picker (arrows), difference toggle, table disclosure, CSV download, parameter edit, file chooser, skip link. Focus moves to the main region after a stage change.
- Not possible by keyboard: the graph canvas itself (nodes cannot be selected or panned). The text list of "X reads: ..." buttons next to it is the keyboard route and does select a variable. The zoom and fit buttons are reachable.
- Every Tab stop on the landing page and on all six studio screens shows an outline or box shadow (computed style). I did not inspect each ring visually or measure its contrast.
- The hidden file input is correctly skipped (`tabindex -1`); the "Choose a file" button replaces it.

## Responsive findings

- No horizontal scroll at 390x844, 768x1024 or 1366x900 on the landing page and all six stages (example loaded, selection active).
- Stage navigation is reachable at every size (a bottom bar on the phone, a side list on the laptop; I screenshotted phone and laptop views).
- The time-series chart has a real size and fits at all three sizes. The graph has a real size at all three; it is cropped on the phone (D-04).

## Not verified

- Other browsers (Firefox, WebKit, Safari, mobile Chrome): only Chromium on Windows was run.
- Screen readers (NVDA, VoiceOver, TalkBack): names and roles were checked by script, not by listening.
- Right-to-left layout and other languages: the app has only the English catalogue.
- Real phones and tablets, touch gestures, pinch zoom on the graph.
- Colour contrast, 200% browser zoom, forced-colours mode.
- Thousand Futures and Fate Weaver results: not published by the engine, so only the honest unavailable state was tested.
- The dev server (by design) and any hosted deployment.
- Performance on slow devices. Whether an exported CSV opens correctly in a spreadsheet.
- That session restore also loses study and optimiser settings (D-03, from reading code, not run).
