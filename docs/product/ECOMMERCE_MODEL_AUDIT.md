# Pumpkin & Co. model: independent mathematical audit (milestone C1)

Auditor: independent mathematical auditor (an AI-simulated role, not a licensed professional). Date: 4 Dec 2026.
Material: `src/examples/pumpkin-co.model.json`, `src/examples/pumpkin-co.study.json`,
`src/app/strings/pumpkinCo.ts`, `docs/product/ECOMMERCE_CONVERSION.md`, `docs/product/tools/convert-ecommerce.mjs`.
Authorities: `SCIENTIFIC_FOUNDATION.md` (F), `MATHEMATICAL_SPECIFICATION.md` (MS), `VERIFICATION_BENCHMARKS.md`,
`.kiro/specs/computational-core/design.md`, `ECOMMERCE_MODEL.md` (EC), `SCIENTIFIC_AUDIT.md`.

**Where the numbers come from.** Every number below comes from the auditor's own throwaway interpreter. It was
written from MS sections 1, 2, 5, 8, 9 and 11 and F section 3, and it is kept outside the repository. It is **not
the engine**, which has never run this model. The results depend on the model's invented assumptions. They do not
predict anything about a real shop, and a graph edge here is not evidence of cause and effect.

## Verdict: PASS WITH REQUIRED FIXES

The conversion matches the audited source. The recomputed headline numbers match to floating-point precision. The
model loads with the single warning the audit expected. No admissible parameter or intervention value can raise
an error or `W_BOUND_VIOLATION`. Two major findings must be settled before the engine work in K3: one expression
is written in non-normative argument order (F-1), and the default run count would exceed the optimiser work cap
(F-2).

## Findings

| Id | Severity | What | Evidence | Required action | Owner |
|---|---|---|---|---|---|
| F-1 | major | `delay_factor` is `clamp(sub(1, …), 0.4, 1)`, the source's `(x, lo, hi)` order copied as is. The normative order is `clamp(lo, x, hi)` (F item 1, MS §11), so as written the formula becomes the lower bound and 0.4 becomes the value. The converter copies `args` without reordering, and the conversion record does not mention it. | Same values for every admissible input: `min(max(0.4, x), 1) = max(0.4, x)` whenever `x ≤ 1`, and `x ≤ 1` holds because `delay_sens ≥ 0`. Committed vs normative order over 185,220 values (5 selections × `delay_sens` 0 to 5 × corner values of `season_peak` and `base_conv`): max difference 0. It is latent: without the `delay_sens` bound, `delay_sens = −0.1` raises `E_CLAMP_RANGE` at tick 7 in the committed form, while the normative form returns 1. | In the converter, emit `clamp(lit 0.4, x, lit 1)` for this node. Regenerate the model and re-run the checks. Add a note in the conversion record. | Claude Code (ecommerce specialist, C1) |
| F-2 | major (conditional) | `defaultRuns: 500` is safe for Monte Carlo but too high for an optimiser run under uncertainty over all 7 interventions. | Total AST nodes 142 (expression nodes, auditor's count; the engine's count is `not verified`). Monte Carlo, 6 scenarios: 6 × 500 × 14 × 142 = 5,964,000 ≤ 5×10^7. Optimiser: 76 evaluated × 500 × 14 × 142 = 75,544,000 > 5×10^7, which would give `E_LIMIT_EXCEEDED (optimizerWork)`. The largest run count that fits is 330. | Add a separate optimiser run count of 300 or less to the study file, or state that the optimiser runs deterministically. Never pass `defaultRuns` to the optimiser as it stands. The 5×10^7 cap itself is an unmeasured assumption (F item 29). | Claude Code (app/study, C1–C2) |
| F-3 | minor | The M2 arrival rule `ceil(1 + lead)` makes the deterministic baseline the earliest typical arrival, not the middle case. The `restock_lead` note still says "arrives on tick 1+lead". | For `lead ~ triangular(4, 5, 8)`, inverse CDF on a 10^6-point u-grid gives arrival shares tick 6: 0.2500, 7: 0.4167, 8: 0.2500, 9: 0.0833. Mean arrival tick 7.17, against a real-valued mean of 1 + lead = 6.67. The nominal run (mode 5) arrives on tick 6, which only 25% of draws match. | Correct the `restock_lead` note to "first whole tick at or after 1 + lead". State this skew wherever Monte Carlo restock effects are explained. Whether to keep it is the director's call (it matches audit M2). | Claude Code (ecommerce specialist) |
| F-4 | minor | `receipts` assumes `restock_lead` stays constant for the whole run. A windowed override would deliver the restock 0 or 2 times. | Hypothetical interventions, not in the model: lead 2 from tick 4 gives no delivery; lead 8 from tick 7 gives deliveries on ticks 6 and 9. The shipped `iv_expedite` covers the whole horizon and delivers once, on tick 3, for base leads 4, 5.3 and 8. | Note in the model or the conversion record that overrides of `restock_lead` must cover the whole horizon, and add a test. Optionally use a once-only state flag. | Claude Code (ecommerce specialist) |
| F-5 | minor | Audit m5 (the discount is priced on the shipment day but lifts conversion on the order day) is still undocumented, yet `discount_alone` is a featured selection. | `discount` scenario: shipped 512 against accepted 512.23, and final backlog 0.23087. Orders accepted on day 7 and shipped later pay full price. | Explain the timing in the UI copy or in the `revenue` note before showing `discount_alone`. Moving the price onto accepted orders would change the 577,267 benchmark (director's decision). | Claude Code (copy) / director |
| F-6 | minor | Wording. (a) `example.pumpkin.decision` assumes an answer ("which obvious move quietly makes it worse?") before the engine has computed one. (b) The intervention label "Expedite restock (lead 5 -> 2 days)" states the nominal lead as fact, although the lead is random under Monte Carlo. (c) Variable and intervention labels are English text inside the model JSON, outside the string catalogue. | Read from the files. | (a) Rephrase, for example "…and does any obvious move make it worse?". (b) "lead → 2 days". (c) Decide whether model labels are catalogue keys or data (localisation rule in CLAUDE.md). | Claude Code (copy/UI) |
| F-7 | note | The claim "arrives on tick ceil(1 + lead)" holds in floating point as `ceil(fl(1 + lead))`. It differs for one double in the support. | `lead = 7.000000000000001` (the next double above 7): `1 + lead` rounds to 8.0, so arrival is on tick 8 where real arithmetic gives 9. It still fires exactly once. The probability is negligible. | Word it as `ceil(1 + lead)` evaluated in binary64. No model change. | Claude Code (docs) |
| F-8 | note | The ecommerce benchmarks in VERIFICATION_BENCHMARKS §4.1 are rounded. Several exact values are not integers, so tests written as exact integer equality would fail. | Exact values: 487,953.76300637086; 630,734.7625741; 686,589.6000000002; 577,266.623109. Baseline 626,964 and temps 584,724 are exact integers. | K3 tests use the unrounded values with the F item 32 relative tolerance. | Kiro (K3) |
| F-9 | note | The conflict rule is never exercised at the model's budget. | Of 128 subsets, 52 are over budget, 0 reach the conflict check (`iv_ads_peak` + `iv_ads_always` costs 360,000), and 76 are feasible. | A conflict-rejection test needs a budget of at least 360,000. | Kiro (K3) |
| F-10 | note | Every variable's note starts "Illustrative assumption", including accounting identities (`cum_profit`, `load`). The `tick` note contains process text ("so the variable count stays 49"). | Read from the file. | Optional: mark identities as "model structure". Cosmetic. | Claude Code |

**Checks that passed (auditor interpreter):**
- **Schema (MS §11, F item 1).** Zero load errors. Ids, required fields, `expr`, `kind`, `start`, `costCents`, arities, `prev` only on states (5 links), no current-tick cycle, all distributions valid, every support inside its bounds, and every nominal and intervention value inside the added bounds. The one exception is the F-1 argument order, which no validator can detect.
- **Limits.** 49 of 200 variables, 7 of 32 interventions, at most 17 nodes per expression (`receipts`), depth at most 6, 142 nodes in total, largest literal 100,000.
- **Load-time warnings.** Exactly one: `W_UNUSED_VARIABLE` on `lost_stock`. It is non-rejecting (F item 26).
- **Error-proof bounds.** `E_DIV_ZERO` cannot occur (`capacity ≥ pick_cap_base ≥ 1`, `ad_cpc ≥ 1`), and `E_CLAMP_RANGE` cannot occur while `delay_sens ≥ 0`.
- **No bound warnings.** `W_BOUND_VIOLATION` on `on_hand` and `backlog` is impossible, because both are `a − min(b, a) ≥ 0` in binary64. Confirmed by 14,553 support-corner simulations with 0 errors and 0 warnings.
- **Semantic equivalence.** 48 of 49 expressions are structurally identical to EC §8 after normalisation; `receipts` is the intended M2 rewrite. Maximum difference against the source AST is 0, over 12 scenarios × 14 ticks × 49 series. Maximum difference against the auditor's direct equations from EC §2.2 is 0. Interventions, objectives (labels dropped), the budget and the horizon all match.
- **Units.** Every equation is dimensionally consistent with 1 tick = 1 day. Money stays in cents throughout; dollars appear in notes only and are never used in arithmetic.
- **Converter.** Two runs to a scratch path were byte-identical to each other and to the committed model.

## Recomputed numbers (auditor interpreter, nominal values, horizon 14)

| Quantity | Expected (source) | Obtained | Difference |
|---|---|---|---|
| Baseline cum_profit | 626,964 | 626,964 (exact) | 0 |
| Baseline profit ticks 1–5 | 33,890 / 34,030 / 34,170 / 34,310 / 62,482 | same | 0 |
| Doubled ads 14 days (`iv_ads_always`) | 487,954 | 487,953.763006 | 0.24 (rounding) |
| Peak ads alone, Δ vs baseline | +3,771 | +3,770.762574 | 0.24 (rounding) |
| Temps alone, Δ | −42,240 | −42,240 | 0 |
| Both together, Δ | +59,626 | +59,625.600000 | 0.40 (rounding) |
| Interaction term | +98,095 | +98,094.837426 | 0.16 (rounding) |
| Feasible subsets (budget 300,000, conflicts excluded) | 76 | 76 (128 enumerated, 52 over budget, 0 conflicts) | 0 |
| Best subset | `iv_ads_peak` + `iv_temps`, 686,589.6, cost 100,000 | same: 686,589.600000, cost 100,000, peak backlog 1.68 | 0 |
| Runner-up | ads_peak + discount + restock_qty + temps, 686,029.58 | same: 686,029.583126, cost 115,000, peak backlog 107.139 | 0.003 (rounding) |
| Gap, best minus runner-up | 560 | 560.016874 | rounding |
| Other EC §7.2 rows (temps, ads_peak, expedite, qty600, cap45, discount, ads_always+temps, pair+qty, pair+discount) | as printed | all match after rounding; largest difference 0.49 (discount refunds 94,085.51 vs 94,086) | ≤ 0.5 |
| Pareto frontier (cost, profit) | — | 0: 626,964 → 80,000: 630,734.8 → 100,000: 686,589.6 | — |
| `obj_backlog` optimum | — | `iv_temps`, peak backlog 0, cost 20,000 | — |

**Conservation identities (EC §6).** Checked on baseline, `iv_ads_always`, the best pair, `iv_discount`, `iv_cap`,
pair + discount and `iv_expedite`: stock, orders, demand split (cap and stock), cumulative profit and per-tick
profit. Largest residual 1.14e-13, against a tolerance of at least 4.4e-7 (`1e-9 × max(1, Σ|inputs|)`), so all pass.
Non-negativity and `served ≤ min(load, capacity)` hold on every tick.

**`receipts` (M2) proof.** Write `x = fl(1 + lead)`; `tick` equals t exactly and `t − 1` is exact. The condition
`t ≥ x ∧ t − 1 < x` therefore picks the integers in `[x, x + 1)`, and there is exactly one: `ceil(x)`. It fires
inside the horizon if and only if `0 < x ≤ H`.
- Grid of 400,001 leads over [4, 8]: 0 mismatches against "once, on ceil(1 + lead), quantity 300".
- Integer leads 1 to 20: every series is identical to the original `eq` form.
- With the bound `min 1`, arrival is on tick 2 or later. Leads 12.5 and 13 arrive on tick 14. A lead above 13
  never arrives: profit falls to 120,936, and this is not an error, which is correct.
- `iv_expedite` (whole horizon) always delivers on tick 3.
- Exceptions: windowed overrides (F-4) and one floating-point double (F-7).

## Answers to the converter's open questions
1. **49 variables.** Acceptable. That is within the MS §9 limit of 200, and F §4 only asks for parameters to be hidden by default; `graphHiddenByDefault: ["parameter"]` leaves 25 nodes. Whether the UI honours this flag is `not verified`, because no code reads it yet.
2. **Bounds.** Acceptable, and harmless to every number: no nominal, support or intervention value sits outside them, and computed-variable bounds never change values (MS §10 P11). Yes, the engine requires a distribution's support to lie inside its bounds: MS §4.3 and §5.2 (`E_INVALID_DISTRIBUTION`, "support outside bounds"), with sampled values covered by `E_PARAM_OUT_OF_BOUNDS`. All four supports comply. Keep `pick_cap_base ≥ 1` and `ad_cpc ≥ 1`; they are what make `E_DIV_ZERO` impossible.
3. **`restock_lead ≥ 1`.** A valid, conservative domain choice. The arithmetic would accept any `lead > −1`, and a minimum of 0 would also be sound. It is consistent with `iv_expedite = 2`.
4. **Rounding up.** Intended: audit M2 says continuous leads arrive on tick ⌈1 + lead⌉. Disclose the skew described in F-3.
5. **Audit m5.** Still open; see F-5.

## Not verified
- The real engine (`src/core`) has not loaded, validated or simulated this model. Every number above comes from the auditor's interpreter: `not verified` on the engine.
- No Monte Carlo figure exists for this model under the engine's `fmix32-chain-v1` streams. Breach probability, percentile ranges and the stability of the best pair against the runner-up under uncertainty (gap 560 cents; runner-up peak backlog 107) are all `not verified`. The EC §5 table must not be quoted.
- The engine's own `totalAstNodes` count and the 5×10^7 work cap timing: `not verified` (F-2 uses the auditor's count of 142).
- Fingerprint, canonical JSON, Kahn order as computed by the engine, the study-file schema (no normative schema exists for it), and UI use of `featuredSelections` and `graphHiddenByDefault`: `not verified`.

## Commands run
```
node <scratch>/audit/audit.mjs <repo>
node <scratch>/audit/clamp.mjs <repo>
node <scratch>/audit/arrival.mjs
node docs/product/tools/convert-ecommerce.mjs <scratch>/conv1.json   (and conv2.json; compared with cmp to each other and to the committed model)
```
