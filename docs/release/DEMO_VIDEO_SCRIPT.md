# Demo video script (final narrative, DRAFT until recorded)

**What this is:** the shot-by-shot script for the public demo video, built as one guided
experiment in four moves: (1) ask a question, (2) see the actual consequences of an intervention,
(3) explore the uncertainty, (4) search for a decision within a budget.
**Status:** DRAFT, 4 Dec 2026, about 12:30 UTC, for engine commit `43f819a`. Nothing is recorded.
Written by Claude Code (release lead); roles named in the project are AI-simulated.

**PROVISIONAL (director's decision, 4 Dec 2026):** the shop model's objective is being corrected
to charge three fees inside profit. Every shop figure, every ranking and every statement below
about which fees sit outside profit comes from the **uncorrected** model and will be recomputed.
Do not record or submit any of it. This file is updated once, when the corrected model and the
integrated app are published.
Scene 5 version A may be recorded only if the two rankings still differ after the recomputation.

**What changed in this version:** the release lead's check of the final engine
(`CORE_CHECKPOINT_REVIEW_FINAL.md` section 3) found that, in the shop model, the plan ranked first
at nominal inputs has a *lower* mean profit than doing nothing once the uncertain inputs are
sampled (seed 42), and the search under uncertainty ranks a different plan first. Scene 5 and the
cuts no longer present one plan as "the answer". The story is now: the same model gives two
different first places, one for a single best guess of the inputs and one for the average over
sampled inputs, and the tool shows both openly. This is the strongest honest point the demo has;
do not hide it. A second red-team pass (`RED_TEAM_REVIEW.md`, S01 to S14) corrected the wording:
never say "expected value" for the single run (it uses the most likely value of each range,
which is not the average for a lopsided range), and never say "the answer".

**What exists today, which decides what may be recorded:**

| Part of the story | Engine (branch `claude/core-completion`) | In the app, seen in a browser |
|---|---|---|
| Load the example, graph, interventions, compare | Tested | Reported by the studio branch's own browser tests; branch not merged |
| Uncertainty (seeded Monte Carlo) | Tested (404 tests in 24 files at `43f819a`) | **No.** On the published studio branch (`966f9e1`) the screen says "unavailable". Integration was authorised on 4 Dec and is in progress in another session; no evidence yet |
| Search within a budget (optimiser) | Tested (same run) | **No.** Same position |

**Rule for recording:** a scene is recorded only when the real, deployed app does it on screen.
If scenes 4 or 5 are not connected by recording time, use the cut in section 4. Never show
numbers from this document, a terminal or a mock-up as if they were the app.

Rules of the competition (read 4 Dec 2026): the video "should be less than three (3) minutes",
shows "the Project functioning on the device for which it was built", is "publicly visible on
YouTube", and uses no third-party trademarks or copyrighted music. The project "must function as
depicted in the video".

## 1. Timing

- Target 2:35 to 2:50. Hard cap 2:55.
- Voice-over below: about 375 words (red team's hand count; recount with `wc -w`) in the full version with scene 5 version A, including the
  figures read from the screen. At 145 words a minute that is about 2:35 of speech, which leaves
  little room under the 2:55 cap once the runs wait on screen: if a take runs long, cut scene 2's
  last two sentences first, never the limits in scenes 4 and 7. Do not add words; if short, let the app work
  on screen in silence.

## 2. Script

Stage names are the app's own (they may change with the "Living Observatory" interaction design;
use whatever the released app shows). "Check" is what the engine gave for this synthetic model in
the release lead's Node run at `43f819a` (`CORE_CHECKPOINT_REVIEW_FINAL.md`); it is there so the narrator can tell
at once if the screen disagrees. **Say the number on the screen, in the unit the screen shows.**
If the screen disagrees with the check, stop and report it; do not record.

| # | Time | On screen (real app only) | Voice-over (exact words) | Check before recording |
|---|---|---|---|---|
| 1 | 0:00-0:18 | Landing page. Click "Open the example scenario" | "A small online shop is heading into its Halloween rush. The owner asks one question: should we spend more on advertising? Butterfly Effect lets you run that as an experiment on a model, before spending anything. The shop is fictional and every figure is synthetic." | Example loads, badge says valid |
| 2 | 0:18-0:40 | Web of Fate: dependency graph; hover one node; show a previous-day edge | "The model is a set of equations: visits, orders, stock, pickers, backlog, profit. Nobody drew this graph. Each arrow means one equation refers to another quantity. It shows how the model is wired. It is not proof of cause and effect in the real world." | 49 variables; edges of two kinds |
| 3 | 0:40-1:15 | Parallel Realities: switch on "double advertising, all 14 days"; baseline and intervention lines; point at backlog, then profit | "First experiment: double the advertising for the whole fortnight. In this model, more visitors arrive, orders rise, and the warehouse cannot keep up, so the backlog grows. Profit at day fourteen goes from [READ FROM SCREEN] to [READ FROM SCREEN]. One change, and its consequences travel through the model. That is the butterfly effect we mean." | Baseline 626,964 cents; with the intervention 487,953.76. Peak backlog 31 orders at baseline, 86 with the intervention (rounded). **Confirm on screen that backlog rises before saying so** |
| 4 | 1:15-1:45 | Thousand Futures: seed and run count visible; run; range chart appears | "Four inputs are given ranges instead of single values, such as how strong the peak is and how many visitors buy. So we run the model a thousand times from a fixed seed. Same model, same seed, same result when we run it again. The band is the simulated 5th to 95th percentile range under the model's assumptions. It describes the model, not the future." | Seed 42, 1,000 runs, baseline profit: range 365,884 to 773,802, all runs valid. Run it twice on camera or before: identical. The two guesses named are real uncertain inputs of the example (peak traffic multiplier, base conversion rate; two more exist: delay sensitivity, restock lead time). Allow for the run's waiting time on screen |
| 5 | 1:45-2:20 | Fate Weaver: budget shown; run; table of candidates with rejected ones; frontier chart. **Version A** (the app can search both at nominal inputs and under uncertainty): run both, show the two first-ranked rows | **Version A:** "Last move: a decision. Seven possible actions, one budget. The engine tries every combination, here [READ FROM SCREEN] of them, rejects the ones over budget, and ranks the rest by modelled profit. With every uncertain input fixed at a single best guess, the first-ranked plan is [READ FROM SCREEN]. Averaged over [READ FROM SCREEN] sampled runs from this seed, a different plan ranks first: [READ FROM SCREEN]. Same model, two questions, two different first places. Each is the best among the enumerated candidates, under this model's assumptions." | Budget 300,000: 128 combinations, 52 over budget, 76 ranked. Nominal first: peak advertising + temporary pickers, 686,589.60, cost 100,000. Under uncertainty (seed 42, 200 runs per candidate) first: peak advertising + temporary pickers + faster restock + larger restock, mean 684,272, cost 145,000; the same set ranked first for seeds 42, 43 and 7 at 300 runs. **Say what the screen shows.** The work limit allows at most about 320 runs per candidate here, so this scene cannot use the 1,000 runs of scene 4: show the run count in both scenes. **Required caption on screen:** "Ranked by mean over [N] runs, seed [S]. Intervention costs are checked against the budget, not subtracted from profit." |
| 5 | (same slot) | **Version B** (the app searches at nominal inputs only) | **Version B:** "Last move: a decision. Seven possible actions, one budget. The engine tries every combination, here [READ FROM SCREEN] of them, rejects the ones over budget, and reports the best among the enumerated candidates with every uncertain input fixed at a single best guess: [READ FROM SCREEN]. That ranking holds for those inputs only. When the uncertain inputs are sampled, it can change." | As above, nominal row. **Do not say** "better-timed advertising" or call this plan the answer: in the release lead's run its mean under uncertainty was below the baseline's (570,274 against 604,986, seed 42) |
| 6 | 2:20-2:36 | Editor or repository page: `.kiro/specs/computational-core/`, `.kiro/steering/`, then commit `8a2dc24`. If a test run is shown, caption it "full engine: Kiro and Claude Code" | "We built this with Kiro and Claude Code. Kiro drafted the first specification and steering files, and built most of the deterministic engine and its first tests, before its monthly limit. Claude Code corrected and completed that engine, and wrote the uncertainty layer, the search and this interface." | Matches `KIRO_CONTRIBUTION_REGISTER.md` (wording agreed by both second red-team passes: RT2-01, S07; do not strengthen Kiro's part) |
| 7 | 2:36-2:50 | The Ledger: assumptions and limits visible; then the logo | "Every result you saw was computed in the browser, from the model's equations. A scenario explorer, not a predictor, and never checked against a real shop. Butterfly Effect: one decision, many modelled outcomes." | Limits text visible |

Notes:

- Scene 3 is about **this** intervention only. Do not generalise to "advertising lowers profit":
  in the same model, advertising on the peak days alone raises it slightly.
- Scene 5: "seven actions" and the winning pair are true for the example model as published on
  the studio branch. Recount if the model changes (the fingerprint on screen should begin
  `efb1b603`).
- Scene 5: inside the model's profit, advertising spend and picker wages are charged, but the pickers' 20,000 fee, the faster-restock fee and the larger order are not (they are listed costs, counted against the budget only). The on-screen caption about cost must say exactly which costs are inside profit; rewrite it from the corrected model, not from this note.
- Scene 5 closing lines describe the model's result. Keep "in this model" audible in scene 3 and
  visible on screen in scene 5; never say "the right decision" or "optimal".
- Scene 5 gives no reason **why** the two rankings differ. Nobody has examined which uncertain
  input is responsible, so no mechanism may be narrated. "Two questions, two different first
  places" is all that is known.
- Never show or say the first-ranked mean under uncertainty (684,272) beside the baseline mean
  (604,986): different run counts, not paired, and 65,000 of that plan's costs sit outside profit.
- If scene 4 can also show a chosen plan against the baseline (paired runs), it may be shown in
  silence. Check for seed 42, 1,000 runs: peak advertising + temporary pickers, mean difference
  from baseline −34,713 (standard error 2,188). Call the range "the sampling error of the
  difference for this seed and run count", never a confidence interval for the outcome.
- Scene 6: do not
  show Claude Code running inside the Kiro window as Kiro. No hook is shown: none exists.
- No scene says or implies that the model was validated, that percentages are real-world
  probabilities, or that the tool uses live AI.

## 3. Why this order (for the Presentation criterion)

The rules ask the video to show the project "working end-to-end" and to say "what problem is
solved, who it's for, and why it matters". Scene 1 gives the person and the problem; scenes 3 to
5 are one continuous experiment whose answer changes as the method deepens (a blunt change
backfires, uncertainty widens the picture, a search within the budget ranks the options, and the
first-ranked plan differs between the two searches, for the seeds tried); scene 7 states the limits.

## 4. Cuts if integration is not finished

| Situation at recording time | Cut |
|---|---|
| Thousand Futures and Fate Weaver both connected | Full script, scene 5 version A if the search can run under uncertainty, otherwise version B |
| Only Fate Weaver connected | Drop scene 4 and its words; scene 5 version B; lengthen scene 3 by showing a second intervention, temporary pickers alone (check 584,724, below the baseline), with the words: "A second experiment: temporary pickers alone. In this model, profit ends [READ FROM SCREEN: lower or higher] than the baseline." |
| Only Thousand Futures connected | Drop scene 5 and its words; lengthen scene 3 the same way |
| Neither connected | **About 1:45.** Scenes 1, 2, 3, then in Parallel Realities switch on "peak advertising + temporary pickers" by hand and read its profit from the screen (check 686,589.60) with the words: "Trying a second plan by hand: advertising on the peak days only, plus temporary pickers. In this model, with every uncertain input fixed at a single best guess, it ends higher than the baseline. That is one setting of the guesses, not an average over them." Then scenes 6 and 7. In scene 6 say "the uncertainty and search libraries are in the repository with their tests; they are not yet in this interface" (say "on a branch of the repository" if the engine branch is not merged by then). Close with "one decision, its modelled consequences". Say nothing else about them |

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
