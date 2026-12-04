# Demo video script (DRAFT)

What this is: the shot-by-shot script for the public demo video. Status: DRAFT, 4 Dec 2026.
Written by an AI-simulated technical documentation specialist role, not a human producer.

Nothing below has been recorded. On 4 Dec 2026, about 11:30 UTC, the deterministic engine is on
`main` (commit `8a2dc24`); Monte Carlo, the optimiser and the studio are not. Every row is **[PENDING VERIFICATION]** until its gate passes and someone has watched the
real app do it. Do not record a row whose gate has not passed.

Rules source: https://kiroween.devpost.com/rules, read by the lead on 4 Dec 2026. The video
"should be less than three (3) minutes" (judges need not watch beyond that), must show "the
Project functioning on the device for which it was built", must be "publicly visible on YouTube",
and must not include third-party trademarks or copyrighted music without permission. The
Presentation criterion (20%) asks whether the video shows the project "working end-to-end" and
says "what problem is solved, who it's for, and why it matters".

## Timing and word count

- Target 2:40 to 2:55; hard cap 2:55. Never go over 2:55.
- Voice-over: 274 words, counted with `wc -w` on the exact text in the table (including the
  `[FILL ...]` slots, which will add a few words once real figures are read aloud). Limit 400.
- At a calm 140 to 150 words a minute that is about 1:55 of speech; the rest is silence while
  the real app works on screen. If the final cut is under 2:20, add screen time, not words.

## Script

| Time | On screen (real app only, no mock-ups) | Voice-over (exact words) | Engine feature shown | Depends on gate |
|---|---|---|---|---|
| 0:00-0:15 | Landing page, then the empty studio | "Every team makes decisions about systems it cannot fully see. If we double the advertising budget, what happens next, and to what?" | None (framing) | G7, G8 |
| 0:15-0:35 | Click the Halloween flash-sale example once; model loads | "This is Butterfly Effect, a studio that runs a system model written as equations. Here is a fictional Halloween flash-sale shop. One click loads it." | Model import and validation | G3, G7 |
| 0:35-1:00 | Dependency graph; hover a node, point at a dashed arrow | "This graph is not drawn by hand. Each arrow comes from a reference inside the model's own equations. Dashed arrows are links to the previous time step. A dependency graph shows what the equations use. It is not proof of causation." | Graph derived from the expression AST, current vs previous-step edges | G6, G7 |
| 1:00-1:30 | Pick "double advertising"; baseline and intervention lines side by side; read the two profit figures off the screen | "Now an intervention: double advertising for all fourteen days. In the model, cumulative profit moves from [FILL: engine output] to [FILL: engine output]. [FILL only if visible on screen: what the backlog line does.] Under these assumptions, this particular change lowers profit. The engine reports it either way." | Baseline vs intervention comparison, cascade over time | G2, G7 |
| 1:30-1:55 | Run Monte Carlo; seed visible; percentile band chart | "Some inputs are uncertain, so we run the model many times from one fixed seed, shown here. Same model, same seed, same answer. The chart shows the simulated 5th to 95th percentile range under the model's assumptions. It is not a real-world probability." | Seeded Monte Carlo, p05/p50/p95 | G4, G7 |
| 1:55-2:20 | Set a budget; run the optimiser; show selected and rejected candidates | "Next, a budget. The optimiser tries every candidate set of interventions within the limit and reports the best among the enumerated candidates, with the rejected ones beside it." | Budget-constrained exhaustive search | G5, G7 |
| 2:20-2:40 | Terminal or editor: `.kiro/specs/computational-core/`, `.kiro/steering/`, then `npm test` output. Hook only if it fired | "Kiro drafted the first specification and steering files; we reconciled them with our research. Kiro then built the deterministic engine from that specification, with its tests. Here they are in the repository, and here is the test run. The uncertainty layer, the optimiser and this interface were written with Claude Code." | Real Kiro evidence | K2, K3 (test run: G2) |
| 2:40-2:55 | Studio with the limitations notice visible, then logo | "Every model result you saw was computed in your browser by the engine. The data is synthetic, the results depend on the model's assumptions, and this is a scenario explorer, not a tool that tells you the future. Butterfly Effect: one decision, many modelled outcomes." | None (limitations, close) | G8 |

Notes on the table:
- The two profit figures are read from the screen at recording time. Do not write the research
  documents' numbers here; they are not engine output.
- If the negative result does not appear in the real engine output, change the scene to whatever
  the engine actually shows and say so truthfully. Do not force it.
- The voice-over was edited after the red-team review; recount the words before recording.
- The intervention shown must be the 14-day doubling. Do not generalise to "more advertising":
  in the research audit, doubling during the peak only raised profit.
- Kiro line: say only what `KIRO_CONTRIBUTION_REGISTER.md` records on the day. Today: the K1
  specification and steering, and the deterministic engine with 109 tests (commit `8a2dc24`). No
  hook has run, so none is shown. On screen: the `.kiro/` folder, the commit, and `npm test`
  running for real. If recovered Kiro work is confirmed in the register, add one clause for it;
  otherwise say nothing about it.

## Fallback cut, 90 seconds (use if the optimiser or Monte Carlo UI is not ready)

Order: problem (0:00-0:10) -> one-click example (0:10-0:25) -> graph from equations (0:25-0:45) ->
intervention and negative result (0:45-1:10) -> Kiro evidence (1:10-1:20) -> limitations and close
(1:20-1:30). Drop the Monte Carlo and optimiser rows, and drop their sentences from the voice-over.
Say nothing about a feature that is not on screen. Triage order: `BUILD_HANDOFF.md` section 10.

## Recording checklist

- [ ] 1080p, 16:9, browser zoom set so text is readable.
- [ ] Sound: own voice, or original music or none. No third-party music. The project's synthesized
      cues in `assets/audio/` are original and optional.
- [ ] Fresh browser profile: no extensions, bookmarks, history or saved models.
- [ ] No personal data, no other tabs, no notifications, no file paths with a user name visible.
- [ ] The seed is visible on screen during the Monte Carlo and optimiser scenes.
- [ ] Recorded from the public URL if live, otherwise from the production build (`npm run build`).
- [ ] Total length checked on the exported file: under 2:55.
- [ ] Spoken and on-screen text in English (required). Captions are not mentioned in the rules; optional.
- [ ] No third-party logos or trademarks on screen beyond what the app itself needs (rules).
- [ ] Uploaded to YouTube and set to Public (not Unlisted); open the link while logged out.

## Pre-publish check against the claims register

Before publishing, read the voice-over line by line against table 3 of
`docs/release/SCIENTIFIC_CLAIMS_REGISTER.md`. Every sentence must either state what the app did
on screen, or be worded as conditional on the model's assumptions.

- [ ] No word from table 3 of the register (prediction, forecast, confidence interval, causes,
      drives, proves, guarantees, validated, realistic, optimal, risk or probability without
      "under the model's assumptions", AI-powered).
- [ ] Percentile wording is exactly "simulated 5th to 95th percentile range under the model's assumptions".
- [ ] Optimiser wording is "best among the enumerated candidates".
- [ ] No claim of chaos theory; the name is a metaphor.
- [ ] No claim of live AI. Specialist roles used in the build are AI-simulated, not human experts.
- [ ] Kiro statements match `docs/KIRO_USAGE.md` on the day.
