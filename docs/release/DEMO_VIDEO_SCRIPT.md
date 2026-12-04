# Demo video script (final narrative, DRAFT until recorded)

**What this is:** the shot-by-shot script for the public demo video, built as one guided
experiment in four moves: (1) ask a question, (2) see the actual consequences of an intervention,
(3) explore the uncertainty, (4) search for a decision within a budget.
**Status:** DRAFT, 4 Dec 2026, about 12:15 UTC. Nothing is recorded. Written by Claude Code
(release lead); roles named in the project are AI-simulated.

**What exists today, which decides what may be recorded:**

| Part of the story | Engine (branch `claude/core-completion`) | In the app, seen in a browser |
|---|---|---|
| Load the example, graph, interventions, compare | Tested | Reported by the studio branch's own browser tests; branch not merged |
| Uncertainty (seeded Monte Carlo) | Tested | **No.** The screen says "unavailable" today |
| Search within a budget (optimiser) | Tested | **No.** The screen says "unavailable" today |

**Rule for recording:** a scene is recorded only when the real, deployed app does it on screen.
If scenes 4 or 5 are not connected by recording time, use the cut in section 4. Never show
numbers from this document, a terminal or a mock-up as if they were the app.

Rules of the competition (read 4 Dec 2026): the video "should be less than three (3) minutes",
shows "the Project functioning on the device for which it was built", is "publicly visible on
YouTube", and uses no third-party trademarks or copyrighted music. The project "must function as
depicted in the video".

## 1. Timing

- Target 2:35 to 2:50. Hard cap 2:55.
- Voice-over below: about 370 words including the figures read from the screen (count again with
  `wc -w` after the figures are filled in). At 150 words a minute that is about 2:30 of speech,
  which leaves little silence. **Do a timed read-through first.** If it runs past 2:50, cut in
  this order: the last sentence of scene 3; "Nobody drew this graph." in scene 2; scene 6 down
  to its first two sentences. Never cut the limits in scenes 2, 4, 5 and 7.

## 2. Script

Stage names are the app's own. "Check" is what the engine gave for this synthetic model in the
release lead's Node run (`CORE_CHECKPOINT_REVIEW_CP3.md`); it is there so the narrator can tell
at once if the screen disagrees. **Say the number on the screen, in the unit the screen shows.**
If the screen disagrees with the check, stop and report it; do not record.

| # | Time | On screen (real app only) | Voice-over (exact words) | Check before recording |
|---|---|---|---|---|
| 1 | 0:00-0:18 | Landing page. Click "Open the example scenario" | "A small online shop is heading into its Halloween rush. The owner asks one question: should we spend more on advertising? Butterfly Effect lets you run that as an experiment on a model, before spending anything. The shop is fictional and every figure is synthetic." | Example loads, badge says valid |
| 2 | 0:18-0:40 | Web of Fate: dependency graph; hover one node; show a previous-day edge | "The model is a set of equations: visits, orders, stock, pickers, backlog, profit. Nobody drew this graph. Each arrow means one equation refers to another quantity. It shows how the model is wired. It is not proof of cause and effect in the real world." | 49 variables; edges of two kinds |
| 3 | 0:40-1:15 | Parallel Realities: switch on "double advertising, all 14 days"; baseline and intervention lines; point at backlog, then profit | "First experiment: double the advertising for the whole fortnight. More visitors arrive, orders outrun picking capacity, and the backlog grows. The extra spend is not earned back: in this model, profit at day fourteen goes from [READ FROM SCREEN] to [READ FROM SCREEN]. One change, and its consequences travel through the model's equations. That is the butterfly effect we mean." | Baseline 626,964 cents; with the intervention 487,953.76. Peak backlog 31 orders at baseline, 86 with the intervention (rounded; `CORE_CHECKPOINT_REVIEW_CP3.md` section 3). **Confirm on screen that backlog rises before saying so** |
| 4 | 1:15-1:50 | Thousand Futures: seed and run count visible; run; range chart appears | "Four inputs are given ranges instead of single values, such as how strong the peak is and how many visitors buy. So we run the model a thousand times from a fixed seed. Run it again with the same seed: the same result. The band is the simulated 5th to 95th percentile range under the model's assumptions. It describes the model, not the future." | Seed 42, 1,000 runs, baseline profit: range 365,884 to 773,802, all runs valid. Run it twice: identical |
| 5 | 1:50-2:25 | Fate Weaver: budget shown; run; table of candidates with rejected ones; frontier chart | "Last move: a decision. Seven possible actions, one budget. The engine tries every combination, here [READ FROM SCREEN] of them, rejects the ones over budget, and reports the best among the enumerated candidates. Not double advertising all fortnight: double advertising on the four peak days, plus temporary pickers. The score is day-fourteen profit as the model counts it; the listed cost of each action counts only against the budget." | Nominal inputs, budget 300,000: 128 combinations, 52 over budget, first: peak advertising + temporary pickers, 686,589.60. **If the screen runs the search under uncertainty, the first-ranked set may differ (it did for seed 42); then say what the screen shows and add: "with this seed, a different set ranks first"** |
| 6 | 2:25-2:40 | Editor or repository page: `.kiro/specs/computational-core/`, `.kiro/steering/`, then commit `8a2dc24`. If a test run is shown, caption it "full engine: Kiro and Claude Code" | "We built this with Kiro and Claude Code. Kiro drafted the first specification and steering files, and built most of the deterministic engine and its first tests, before its monthly limit. Claude Code corrected and completed that engine, and wrote the uncertainty layer, the search and this interface." | Matches `KIRO_CONTRIBUTION_REGISTER.md` |
| 7 | 2:40-2:50 | The Ledger: assumptions and limits visible; then the logo | "Every result you saw in the app was computed in the browser, from the model's equations. It is a scenario explorer, not a predictor, and it has not been checked against a real shop. Butterfly Effect: one decision, many modelled outcomes." | Limits text visible |

Notes:

- Scene 3 is about **this** intervention only. Do not generalise to "advertising lowers profit":
  in the same model, advertising on the peak days alone raises it slightly.
- Scene 5: "seven actions" and the winning pair are true for the example model as published on
  the studio branch. Recount if the model changes (the fingerprint on screen should begin
  `efb1b603`).
- Scene 5: inside the model's profit, advertising spend and picker wages are charged, but the pickers' 20,000 fee, the faster-restock fee and the larger order are not (they are listed costs, counted against the budget only). The sentence about the score must stay in.
- Scene 5 closing lines describe the model's result. Keep "in this model" audible in scene 3 and
  visible on screen in scene 5; never say "the right decision" or "optimal".
- Scene 6: wording fixed by the second red-team pass (RT2-01); do not strengthen Kiro's part. Do not
  show Claude Code running inside the Kiro window as Kiro. No hook is shown: none exists.
- No scene says or implies that the model was validated, that percentages are real-world
  probabilities, or that the tool uses live AI.

## 3. Why this order (for the Presentation criterion)

The rules ask the video to show the project "working end-to-end" and to say "what problem is
solved, who it's for, and why it matters". Scene 1 gives the person and the problem; scenes 3 to
5 are one continuous experiment whose answer changes as the method deepens (a blunt change
backfires, uncertainty widens the picture, a search finds a better-timed plan); scene 7 states
the limits.

## 4. Cuts if integration is not finished

| Situation at recording time | Cut |
|---|---|
| Thousand Futures and Fate Weaver both connected | Full script |
| Only one of them connected | Drop the other scene and its words entirely; lengthen scene 3 by showing a second intervention (temporary pickers alone: check 584,724) |
| Neither connected | **About 1:45.** Scenes 1, 2, 3, then in Parallel Realities switch on "peak advertising + temporary pickers" by hand and read its profit from the screen (check 686,589.60) with the words: "Trying a second plan by hand: advertising on the peak days only, plus temporary pickers. In this model it ends higher than the baseline." Then scenes 6 and 7. In scene 6 say "the uncertainty and search libraries are in the repository with their tests; they are not yet in this interface" (say "on a branch of the repository" if the engine branch is not merged by then). Close with "one decision, its modelled consequences" Say nothing else about them |

In every cut the Devpost text must match what the video shows (`DEVPOST_DRAFT.md` tags).

## 5. Recording checklist

- [ ] Recorded from the public URL (or the production build if the URL is not live yet).
- [ ] 1080p, 16:9, browser zoom so that figures are readable; fresh browser profile; no other
      tabs, bookmarks, notifications, user names or file paths in view.
- [ ] Seed and run count visible in scenes 4 and 5.
- [ ] Own voice; original sound or none. No third-party music, logos or trademarks.
- [ ] Every spoken figure was on screen at that moment.
- [ ] Length of the exported file under 2:55.
- [ ] YouTube, set to **Public**; link opened while logged out.
- [ ] Operator's go-ahead before publishing (`CLAUDE.md` hard rule 7).

## 6. Wording check before publishing

Read the final voice-over against `SCIENTIFIC_CLAIMS_REGISTER.md` section 3.

- [ ] None of: prediction, forecast, confidence interval, causes, drives, proves, guarantees,
      validated, realistic, optimal, AI-powered; no "risk" or "probability" without "under the
      model's assumptions".
- [ ] Percentile wording exactly "simulated 5th to 95th percentile range under the model's
      assumptions"; search wording "best among the enumerated candidates".
- [ ] Kiro sentence matches the register on the day.
