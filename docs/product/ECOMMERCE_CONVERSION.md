# Pumpkin & Co.: conversion record (milestone C1)

Source: `docs/research/ECOMMERCE_MODEL.md` section 8 (research spelling, audited). Target: the normative schema (`MATHEMATICAL_SPECIFICATION.md` section 11, binding via `SCIENTIFIC_FOUNDATION.md` section 3). Every number in the model is an illustrative assumption about an invented shop, not calibrated. Results are conditional on those assumptions.

Reproduce: `node docs/product/tools/convert-ecommerce.mjs` (reads the section 8 block, rewrites `src/examples/pumpkin-co.model.json`; running it twice gives identical output).

## Files
- `src/examples/pumpkin-co.model.json` (model), `src/examples/pumpkin-co.study.json` (study defaults), `src/app/strings/pumpkinCo.ts` (copy).

## Field mapping (old spelling to normative)
| Old | Normative |
|---|---|
| `schemaVersion: "0.1"` | `"1.0"` |
| `id: "halloween-flash-sale"` (hyphen breaks the id pattern) | `pumpkin_co_halloween` |
| `timeStep {unit, size}` | `timeStep {value, unit}` (1 day) |
| `{"lit": n}` / `{"ref": x}` / `{"prev": x}` | `{op:"lit", value}` / `{op:"ref", id}` / `{op:"prev", id}` |
| `gte`, `lte` | `ge`, `le` |
| `expression` | `expr` |
| `assumption` (string) | `source: {kind:"assumption", note}` |
| parameter `initial` (nominal) | `distribution`: `{kind:"fixed", value}` for fixed ones; random ones use only `distribution` (the nominal is derived: midpoint or mode) |
| `distribution.type` | `distribution.kind` |
| intervention `startTick` | `start` |
| `constraints: {budgetCents}` | `constraints: [{kind:"budget", maxCents: 300000}]` |
| objective `label` | dropped (not in the schema); ids, variables, aggregates, directions unchanged |

## Audit M2: `receipts` rewrite
Before: `if(eq(ref(tick), add(1, ref(restock_lead))), ref(restock_qty), 0)`
After: `if(ge(ref(tick), 1 + restock_lead), if(lt(tick - 1, 1 + restock_lead), restock_qty, 0), 0)` (structure as in the audit). Stock now arrives once, on tick ceil(1 + lead). For integer leads the values are identical to before.

## Tick decision
Kept the counter state `tick` (`prev(tick) + 1`, initial 0). It is the smallest change: the `receipts` and `season_factor` formulas stay as audited and the count stays at 49. The `time` leaf would give identical values and drop `tick`, making 48 variables; not done. Only the note text on `tick` changed (the old note said the engine has no time function, which is outdated). Nothing about numbers or count changed.

## Moved, dropped, added
- Moved: breach threshold (P(max backlog > 60)) to the study file, `op: "gt"` explicit (foundation item 23).
- Dropped: objective labels; the phrase "a 2-4% shop range is commonly quoted but NOT verified here" in the `base_conv` note (an unsourced statistic; removed so no industry figure sits in the model).
- Added (not in the source, no effect on any nominal number): `source.note` prefix "Illustrative assumption, fictional, not calibrated" on every variable; `bounds` on parameters and on the states `on_hand` and `backlog` (min 0), including `pick_cap_base` min 1 and `ad_cpc` min 1 so a division by zero cannot be created by an intervention (audit m8). Bounds on `restock_lead` is min 1.
- Not changed: `lost_stock` is still read by nothing, so the load-phase warning `W_UNUSED_VARIABLE` (audit) will fire; per foundation item 26 warnings do not reject candidates.
- Not changed: the `iv_ads_peak` and `iv_ads_always` overlap on `ad_spend`; this is valid in the model and rejected only inside a selection (foundation item 13).
- The `defaultSeed` 12345 is the seed named in the source for its private generator. It is reused only as a default label; the old Monte Carlo table is not reproducible and is not quoted anywhere.

## Counts
49 variables: 24 parameters, 4 states (`tick`, `on_hand`, `backlog`, `cum_profit`), 21 derived. 7 interventions, 2 objectives, 1 constraint. Unchanged from the audited model.

## Verification (specialist throwaway script, NOT engine output)
Command: `node <scratch>/ecom/verify.mjs` (an AST interpreter written for this check; kept outside the repo). All checks passed.
- Baseline cumulative profit 626,964.0000 cents. Scenario figures versus the section 7 table: max absolute difference 0.40 cents. The document prints rounded integers, the interpreter gives unrounded values (for example 686,589.6 versus 686,590), so the difference is rounding only. Doubled ads 487,953.76 (487,954), peak ads alone +3,771, temps alone -42,240, both +59,626 (all after rounding).
- `receipts` equals the original for leads 2, 4, 5 and 8. For lead 5.3 the restock arrives once, on tick 7, quantity 300.
- Structure: counts as above; every `ref` and `prev` resolves; `prev` only on states; no current-tick cycle; all ids match the pattern; interventions target parameters, values sit within bounds, costs are non-negative integers; distributions valid and inside bounds; no bound violation in four sample runs; the nominal rule (midpoint, mode, value) reproduces the source `initial` of all 24 parameters.
- Not run: any Monte Carlo, any engine run, the schema validator in `src/core` (not touched).

## Open questions for the independent mathematical auditor
1. Is 49 variables acceptable now that the default graph hides parameters (foundation section 4)?
2. Are the added bounds acceptable, or should the model carry none beyond `pick_cap_base` and `ad_cpc`? Does the engine require a distribution to lie within its `bounds`?
3. `restock_lead` bounds min 1 forbids an intervention below 1 day; confirm intended (the model's own expedite uses 2).
4. With `lead` non-integer, stock arrives at the whole tick after the fractional arrival (tick 7 for 5.3); confirm that rounding up is the intended meaning.
5. Audit m5 (price applied on the shipment day, discount drives conversion on the order day) is unchanged and still undocumented in the UI copy.

## Audit follow-up (independent mathematical audit, 4 Dec 2026)
Verdict was PASS WITH REQUIRED FIXES. All numbers below are from throwaway scripts, not the engine.

| Finding | Done | Left open |
|---|---|---|
| F-1 (major) `clamp` order | Converter now emits `clamp(lit 0.4, x, lit 1)` for `delay_factor` and fails if any clamp is not `(x, literal lo, literal hi)` in the source. It is the only `clamp` in the model. Model regenerated from the converter; the diff against the previous file shows the swapped argument order plus the note and label edits listed here, nothing else. Values are unchanged for every admissible input (the auditor measured max difference 0). | Nothing. |
| F-2 (major) optimiser run count | `optimizerRuns: 300` added to the study file; `defaultRuns: 500` stays for Monte Carlo. By the auditor's count: 76 x 300 x 14 x 142 = 45,326,400, under 5e7. | The 5e7 cap and the engine's own node count are `not verified`. The optimiser must read `optimizerRuns`, never `defaultRuns`. |
| F-3 (minor) arrival skew | `restock_lead` note rewritten: stock arrives on the first whole tick at or after 1 + lead. Limitation: the deterministic baseline (lead 5, tick 6) is the earliest common arrival, not the middle case. For triangular(4, 5, 8) the auditor's shares are tick 6: 25%, 7: 41.7%, 8: 25%, 9: 8.3%. Any Monte Carlo explanation of restock effects must state this skew. | Whether to keep rounding up is the director's call (matches audit M2). |
| F-4 (minor) windowed `restock_lead` override | Documented in the `restock_lead` note: overrides must cover the whole horizon, otherwise stock can arrive 0 times (lead 2 from tick 4) or 2 times (lead 8 from tick 7). `iv_expedite` covers the whole horizon and delivers once, on tick 3. | A test for this belongs to K3 (not mine). A once-only state flag would be a structure change, so not done. |
| F-5 (minor) discount timing | `revenue` note and the `discount_alone` selection copy now say: the discount lifts conversion on the order day, but each order is priced on its shipment day, so orders shipped after the sale pay full price. | Moving the price onto accepted orders would change the 577,267 figure: director's decision. |
| F-6 (minor) wording | (a) decision string now reads "...and does any obvious move make it worse?". (b) Label is now "Expedite restock (lead -> 2 days)" with an arrow character, and the `restock_lead` note says the nominal 5 days is random in Monte Carlo. | (c) Model labels are English text in the JSON, outside the string catalogue: open for the director (catalogue keys or data). |
| F-7 (note) | Note says `ceil(1 + lead)` evaluated in binary64. Limitation: `lead = 7.000000000000001` arrives on tick 8, not 9, and still fires once. | None. |
| F-10 (note) | The `tick` note no longer contains process text. | Marking identities as "model structure" instead of "Illustrative assumption": cosmetic, not done. |
| F-8, F-9 | Kiro K3 items, not in my files. | Open for K3. |

Re-verification (specialist script, not engine): baseline 626,964.0000 (diff 0); doubled ads 487,953.7630; peak ads alone +3,771; temps alone -42,240; both +59,626; max absolute difference against the printed section 7 figures 0.40 cents (rounding). Structural and receipts checks all passed.
