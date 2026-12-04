# Halloween Flash-Sale Week: a fictional ecommerce model for Butterfly Effect

Status: design proposal, 2026-12-04. Candidate primary demo scenario. Every number is an **ILLUSTRATIVE ASSUMPTION** about an invented shop. Nothing here is calibrated to real data and nothing is an industry fact. All computed numbers come from a throwaway Node script (section 7), not from the Butterfly Effect engine.

## 1. Narrative and decision problem

"Pumpkin & Co." is an invented small online shop selling one bestselling Halloween costume kit. It runs a 14-day window (ticks are days) that contains a 3-day flash sale (days 5-7). Traffic comes from a little organic reach plus paid ads. Ad clicks have diminishing returns: past a daily spend of 300.00 each extra cent buys fewer visitors. A fraction of visitors buy. Orders can only be accepted while stock lasts; an unfilled order is a lost sale. A restock order placed on day 1 arrives on day 6. Accepted orders join a warehouse picking queue with a fixed daily capacity. When the queue is long, the delivery promise slips, shoppers see it, and conversion falls (a balancing loop). Orders still waiting at the end of a day cost a small voucher.

The owner asks: **with a limited budget, which small set of moves maximises 14-day cumulative profit, and which "obvious" move (spend more on ads) quietly makes things worse?** Secondary question: how likely is the warehouse backlog to exceed 60 orders when traffic and conversion are uncertain?

Why it makes a good demo: the intuitive lever (more marketing) is the bottleneck-blind one. The model shows it making profit worse until capacity is added, and the two moves only pay off together.

## 2. Variables

Counts: **49 variables = 24 parameters + 4 states + 21 derived**. This exceeds the 20-30 target. The graph core (states + derived) is 25 nodes; the UI can collapse parameter nodes into one group. Candidates to cut if a smaller graph is needed: `peak_start`, `peak_end`, `ad_eff_after_knee`, `price_elast`, `picks_per_temp`, `holding_cost` (fold into literals, at the cost of "no magic numbers").

Money is in **cents**; time is **days (1 tick = 1 day)**. Orders and units are real-valued (continuous approximation: 28.0 orders, 50.4 orders). Model values are not rounded to integer cents; only intervention costs are integer cents.

### 2.1 Parameters (all fixed unless a distribution is given; interventions may override)

For uncertain parameters, `initial` in the JSON is the nominal value used for the deterministic baseline (mode for triangular, midpoint for uniform).

| id | label | unit | value (nominal) / distribution | assumption / source |
|---|---|---|---|---|
| `ad_spend` | Daily ad spend | cents/day | 20000 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): $200/day |
| `organic_visits` | Organic visits (non-peak) | visits/day | 300 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated) |
| `ad_cpc` | Cost per paid visit | cents/visit | 50 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): $0.50 |
| `ad_knee` | Ad saturation knee | cents/day | 30000 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): above this spend each cent buys fewer visits |
| `ad_eff_after_knee` | Efficiency beyond knee | ratio | 0.4 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): piecewise-linear diminishing returns, not a fitted curve |
| `peak_start` | Peak window start | tick | 5 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): flash sale first day |
| `peak_end` | Peak window end | tick | 7 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): flash sale last day |
| `season_peak` | Peak traffic multiplier | ratio | 1.8 nominal; triangular(1.4, 1.8, 2.6) | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): uncertain |
| `base_conv` | Base conversion rate | orders/visit | 0.04 nominal; triangular(0.025, 0.04, 0.055) | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): uncertain; a 2-4% shop range is commonly quoted but NOT verified here |
| `delay_sens` | Conversion loss per extra day of lead time | 1/day | 0.15 nominal; uniform(0.05, 0.25) | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): uncertain; models shoppers abandoning when delivery promise slips |
| `discount_rate` | Price discount | ratio | 0 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): 0 = full price |
| `price_elast` | Conversion lift per unit discount | ratio | 2.5 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): 20% discount -> +50% conversion; linear |
| `list_price` | List price | cents/unit | 4500 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): $45 |
| `order_cap` | Daily order cap | orders/day | 100000 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): effectively no cap by default |
| `restock_qty` | Restock quantity | units | 300 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): one standard supplier order placed on tick 1 |
| `restock_lead` | Restock lead time | ticks | 5 nominal; triangular(4, 5, 8) | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): arrives on tick 1+lead |
| `pick_cap_base` | Warehouse picking capacity | orders/day | 40 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated) |
| `temp_pickers` | Temp pickers hired | people | 0 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated) |
| `picks_per_temp` | Orders picked per temp picker | orders/day/person | 15 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated) |
| `unit_cost` | Cost of goods per unit | cents/unit | 2000 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): $20 |
| `labour_base` | Base labour cost | cents/day | 15000 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated) |
| `temp_wage` | Temp picker daily cost | cents/day/person | 6000 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated) |
| `holding_cost` | Holding cost per unit-day | cents/unit/day | 5 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated) |
| `refund_per_wait` | Compensation per order waiting at end of day | cents/order/day | 200 | ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): voucher for late order |


None of these values were verified against a real source. Typical ranges quoted for shop conversion rates, ad costs or warehouse throughput were deliberately not used as facts (see section 10).

### 2.2 States and derived variables

AST notation here is compact: `ref(x)` current tick, `prev(x)` end of previous tick, operators by name. The exact JSON is in section 8.

| id | label | type | unit | initial | maths | AST notation |
|---|---|---|---|---|---|---|
| `tick` | Day counter | state | tick | 0 | `tick(t) = tick(t-1) + 1` | `add(prev(tick), 1)` |
| `season_factor` | Seasonal traffic factor | derived | ratio | - | `if peak_start <= tick <= peak_end then season_peak else 1` | `if(gte(ref(tick), ref(peak_start)), if(lte(ref(tick), ref(peak_end)), ref(season_peak), 1), 1)` |
| `paid_visits` | Paid visits | derived | visits/day | - | `min(ad_spend, ad_knee)/ad_cpc + ad_eff_after_knee * max(0, ad_spend - ad_knee)/ad_cpc` | `add(div(min(ref(ad_spend), ref(ad_knee)), ref(ad_cpc)), mul(ref(ad_eff_after_knee), div(max(0, sub(ref(ad_spend), ref(ad_knee))), ref(ad_cpc))))` |
| `visits` | Site visits | derived | visits/day | - | `(organic_visits + paid_visits) * season_factor` | `mul(add(ref(organic_visits), ref(paid_visits)), ref(season_factor))` |
| `lead_time` | Delivery lead time (yesterday) | derived | days | - | `prev(backlog) / capacity` | `div(prev(backlog), ref(capacity))` |
| `delay_factor` | Conversion delay factor | derived | ratio | - | `clamp(1 - delay_sens * max(0, lead_time - 1), 0.4, 1)` | `clamp(sub(1, mul(ref(delay_sens), max(0, sub(ref(lead_time), 1)))), 0.4, 1)` |
| `conv` | Conversion rate | derived | orders/visit | - | `base_conv * (1 + price_elast * discount_rate) * delay_factor` | `mul(mul(ref(base_conv), add(1, mul(ref(price_elast), ref(discount_rate)))), ref(delay_factor))` |
| `demand` | Orders demanded | derived | orders/day | - | `visits * conv` | `mul(ref(visits), ref(conv))` |
| `demand_capped` | Orders after cap | derived | orders/day | - | `min(demand, order_cap)` | `min(ref(demand), ref(order_cap))` |
| `receipts` | Stock received | derived | units/day | - | `if tick == 1 + restock_lead then restock_qty else 0` | `if(eq(ref(tick), add(1, ref(restock_lead))), ref(restock_qty), 0)` |
| `stock_avail` | Stock available | derived | units | - | `prev(on_hand) + receipts` | `add(prev(on_hand), ref(receipts))` |
| `accepted` | Orders accepted | derived | orders/day | - | `min(demand_capped, stock_avail)` | `min(ref(demand_capped), ref(stock_avail))` |
| `lost_stock` | Sales lost to stockout | derived | orders/day | - | `demand_capped - accepted` | `sub(ref(demand_capped), ref(accepted))` |
| `on_hand` | Stock on hand (end of day) | state | units | 250 | `stock_avail - accepted` | `sub(ref(stock_avail), ref(accepted))` |
| `load` | Fulfilment load | derived | orders | - | `prev(backlog) + accepted` | `add(prev(backlog), ref(accepted))` |
| `capacity` | Picking capacity | derived | orders/day | - | `pick_cap_base + temp_pickers * picks_per_temp` | `add(ref(pick_cap_base), mul(ref(temp_pickers), ref(picks_per_temp)))` |
| `served` | Orders shipped | derived | orders/day | - | `min(load, capacity)` | `min(ref(load), ref(capacity))` |
| `backlog` | Unshipped backlog (end of day) | state | orders | 0 | `load - served` | `sub(ref(load), ref(served))` |
| `revenue` | Revenue (on shipment) | derived | cents/day | - | `served * list_price * (1 - discount_rate)` | `mul(ref(served), mul(ref(list_price), sub(1, ref(discount_rate))))` |
| `cogs` | Cost of goods shipped | derived | cents/day | - | `served * unit_cost` | `mul(ref(served), ref(unit_cost))` |
| `labour_cost` | Labour cost | derived | cents/day | - | `labour_base + temp_pickers * temp_wage` | `add(ref(labour_base), mul(ref(temp_pickers), ref(temp_wage)))` |
| `holding_total` | Holding cost | derived | cents/day | - | `on_hand * holding_cost` | `mul(ref(on_hand), ref(holding_cost))` |
| `refunds` | Late-delivery compensation | derived | cents/day | - | `backlog * refund_per_wait` | `mul(ref(backlog), ref(refund_per_wait))` |
| `profit` | Daily profit | derived | cents/day | - | `revenue - cogs - ad_spend - labour_cost - holding_total - refunds` | `sub(sub(sub(sub(sub(ref(revenue), ref(cogs)), ref(ad_spend)), ref(labour_cost)), ref(holding_total)), ref(refunds))` |
| `cum_profit` | Cumulative profit | state | cents | 0 | `prev(cum_profit) + profit` | `add(prev(cum_profit), ref(profit))` |


### 2.3 Unit consistency (per tick = 1 day)

- `paid_visits`: cents/day divided by cents/visit gives visits/day. `visits` = visits/day times a dimensionless factor.
- `demand` = visits/day times orders/visit gives orders/day. `accepted`, `lost_stock`, `served` are orders/day; 1 order = 1 unit.
- `lead_time` = orders divided by (orders/day) gives days. `delay_sens` (1/day) times days is dimensionless, as `delay_factor` requires.
- `backlog`, `load`, `on_hand` are stocks (orders, units); `load = prev(backlog) + accepted` adds a stock and one day of flow, valid because the tick is exactly 1 day.
- `revenue`, `cogs`, `labour_cost`, `holding_total`, `refunds`, `profit` are cents/day. `holding_total` = units times cents/unit/day. `refunds` = orders times cents/order/day (one day waited).
- `cum_profit` accumulates cents/day over 1-day ticks, giving cents.

## 3. Dependency structure

**Current-tick (instantaneous) links, a DAG:**
`ad_spend -> paid_visits -> visits -> demand`; `tick -> season_factor -> visits`; `lead_time, delay_sens -> delay_factor -> conv -> demand`; `discount_rate, price_elast, base_conv -> conv`; `demand, order_cap -> demand_capped`; `tick, restock_lead, restock_qty -> receipts -> stock_avail`; `demand_capped, stock_avail -> accepted -> lost_stock, on_hand, load`; `capacity -> served, lead_time`; `load -> served -> backlog, revenue, cogs`; `backlog -> refunds`; and revenue, cogs, ad_spend, labour_cost, holding_total, refunds all feed `profit -> cum_profit`. Evaluation order exists (the script's AST check performs a topological sort and finds no cycle).

**Previous-tick links (`prev`), exactly five:** `prev(tick) -> tick`, `prev(backlog) -> lead_time`, `prev(backlog) -> load`, `prev(on_hand) -> stock_avail`, `prev(cum_profit) -> cum_profit`.

**Feedback loops:**
1. **B1, balancing (the headline loop):** backlog up -> lead_time up -> delay_factor down -> conv down -> demand down -> accepted down -> load down -> backlog down. It runs through `prev(backlog)`, so there is a one-day delay. It protects the warehouse but costs sales and can oscillate in principle.
2. **B2, balancing (queue):** a larger backlog raises `load`, so `served` rises toward `capacity`, which shrinks `backlog`. Once `load` exceeds `capacity` this stops helping and backlog grows.
3. **B3, constraint (stock):** `accepted = min(demand_capped, stock_avail)`, so depleting stock caps further depletion; it moves excess demand into `lost_stock`, which is lost, not queued.
4. **No reinforcing loop exists in this version.** `cum_profit` and `tick` are plain accumulators. A reinforcing loop could be added (for example `ad_spend` proportional to `prev(cum_profit)`), but it was left out to keep the demo explainable.

Graph edges are model equations, not demonstrated causal effects (section 9).

## 4. Interventions, objectives, constraints

Convention proposed for the engine (open question 1): `costCents` is the up-front outlay used **only** for the budget check. It is NOT added to profit again, because the model already charges running costs through the overridden parameter (wages via `temp_wage`, ads via `ad_spend`). For `iv_ads_*`, `costCents` equals the incremental ad spend; for `iv_temps` it is onboarding and equipment (wages are in the model); for `iv_expedite` and `iv_restock_qty` it is a handling premium (goods are charged as `cogs` on shipment).

| id | label | target | value | cost (cents) | start | duration |
|---|---|---|---|---|---|---|
| `iv_temps` | Hire 2 temp pickers for the flash sale (+30 orders/day, days 5-9) | `temp_pickers` | 2 | 20000 | 5 | 5 |
| `iv_ads_peak` | Double ad spend during pre-peak and peak (days 4-7) | `ad_spend` | 40000 | 80000 | 4 | 4 |
| `iv_ads_always` | Double ad spend for the whole 14 days | `ad_spend` | 40000 | 280000 | 1 | 14 |
| `iv_expedite` | Expedite restock (lead 5 -> 2 days) | `restock_lead` | 2 | 30000 | - | - |
| `iv_restock_qty` | Order 600 units instead of 300 | `restock_qty` | 600 | 15000 | - | - |
| `iv_cap` | Cap orders at 45/day | `order_cap` | 45 | 0 | - | - |
| `iv_discount` | 20% flash discount on days 5-7 | `discount_rate` | 0.2 | 0 | 5 | 3 |

`iv_ads_peak` and `iv_ads_always` share a target and are mutually exclusive (the optimizer needs a same-target rule; see DSL gaps).

- **Objectives:** `obj_profit` maximise `cum_profit` (final); `obj_backlog` minimise `backlog` (max over ticks).
- **Constraints:** budget 300,000 cents (3,000.00). `iv_ads_always` (280,000) fits the budget alone, so the damaging option is feasible and the optimizer must reject it on merit. No bounds are set.
- **Makes the objective worse (measured in section 7):** `iv_ads_always`. Doubling ads for 14 days with no extra capacity: cumulative profit 487,954 vs 626,964 baseline (-139,010 cents), peak backlog 86.1 vs 31.2, 60.4 lost orders from stockout, 109,551 cents of vouchers.
- **Two that only pay off together:** `iv_ads_peak` alone +3,771 cents vs baseline; `iv_temps` alone -42,240 cents; together +59,626 cents. The interaction term is +98,095 cents (59,626 - (3,771 - 42,240)).
- **Instructive extras:** `iv_discount` alone is worse than baseline (577,267; peak backlog 98.0) because conversion lift floods the unchanged queue. `iv_cap` trims backlog (15.0) at a profit cost. `iv_restock_qty` and `iv_expedite` do nothing useful in the nominal case (stock never binds without extra demand), but may hedge a late restock; this hedge was **not verified** (never tested under uncertainty).

## 5. Uncertain parameters and a threshold question

| parameter | distribution | meaning |
|---|---|---|
| `season_peak` | triangular(1.4, 1.8, 2.6) | how big the flash-sale traffic spike is |
| `base_conv` | triangular(0.025, 0.04, 0.055) | baseline conversion |
| `delay_sens` | uniform(0.05, 0.25) | how fast shoppers abandon on slow delivery |
| `restock_lead` | triangular(4, 5, 8) | supplier delay in days (must be an integer for the `eq` test; see DSL gaps) |

**Threshold question:** P(max over ticks of `backlog` > 60 orders). Illustrative result from the throwaway script (1000 runs, seed 12345, same draws for every scenario, fixed LCG generator, NOT the engine's RNG): baseline 17.8%; `iv_ads_always` 54.1%; best pair 7.1%; temps alone 0.1%. These are conditional on the invented assumptions and show the pipeline works, not real-world risk.

Monte Carlo (1000 runs, seed 12345):

| scenario | max backlog p05 / p50 / p95 | P(max backlog > 60) | cum_profit p05 / p50 / p95 (cents) |
|---|---|---|---|
| baseline | 0 / 32.999 / 77.381 | 0.178 | 350708 / 616552 / 775330 |
| worse_ads_always | 30.303 / 62.311 / 131.674 | 0.541 | 353129 / 478234 / 534334 |
| best_pair_ads_peak_temps | 0 / 6.567 / 69.718 | 0.071 | 333782 / 625387 / 728516 |
| temps | 0 / 0 / 3.076 | 0.001 | 291226 / 571792 / 815535 |

## 6. Conservation identities (testable)

1. **Stock:** `initial on_hand + sum(receipts) = sum(accepted) + final on_hand`. Baseline: 250 + 300 = 459.2 + 90.8 = 550.
2. **Orders:** `sum(accepted) = sum(served) + final backlog` (starting backlog 0). Baseline: 459.2 = 459.2 + 0. Worse case: 550 = 550 + 0.
3. **Demand split:** `sum(demand) = sum(demand_capped) + sum(order rejected by cap) ` and `sum(demand_capped) = sum(accepted) + sum(lost_stock)`.
4. **Profit:** `cum_profit(final) = sum(profit)`; and each tick `profit = revenue - cogs - ad_spend - labour_cost - holding_total - refunds`.
5. **Non-negativity:** `on_hand >= 0`, `backlog >= 0`, `lost_stock >= 0`, `served <= capacity`, `served <= load`.

## 7. Worked numerical example (all numbers from the throwaway script)

Script: `C:\Users\slash\AppData\Local\Temp\claude\e8c6fd95a9b79e02\752016fa-1b8a-4cf3-9cf8-eb44c3a3d61b\scratchpad\ecom\sim.js` (equations written directly), plus `model.js` (builds the section-8 JSON). The script also runs a tiny AST interpreter over the JSON of section 8 and compares it with the direct equations for 12 scenarios x 14 ticks: **maximum absolute difference 0**. So the JSON in section 8 reproduces the numbers below. Nominal parameters are used (`delay_sens` 0.15, `restock_lead` 5, `season_peak` 1.8, `base_conv` 0.04).

### 7.1 Baseline, ticks 1-5

Flow variables (orders and units):

| tick | visits | delay_factor | conv | demand | receipts | accepted | lost_stock | on_hand | load | capacity | served | backlog |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 700 | 1 | 0.04 | 28 | 0 | 28 | 0 | 222 | 28 | 40 | 28 | 0 |
| 2 | 700 | 1 | 0.04 | 28 | 0 | 28 | 0 | 194 | 28 | 40 | 28 | 0 |
| 3 | 700 | 1 | 0.04 | 28 | 0 | 28 | 0 | 166 | 28 | 40 | 28 | 0 |
| 4 | 700 | 1 | 0.04 | 28 | 0 | 28 | 0 | 138 | 28 | 40 | 28 | 0 |
| 5 | 1260 | 1 | 0.04 | 50.4 | 0 | 50.4 | 0 | 87.6 | 50.4 | 40 | 40 | 10.4 |

Money variables (cents):

| tick | revenue | cogs | labour_cost | holding_total | refunds | profit | cum_profit |
|---|---|---|---|---|---|---|---|
| 1 | 126000 | 56000 | 15000 | 1110 | 0 | 33890 | 33890 |
| 2 | 126000 | 56000 | 15000 | 970 | 0 | 34030 | 67920 |
| 3 | 126000 | 56000 | 15000 | 830 | 0 | 34170 | 102090 |
| 4 | 126000 | 56000 | 15000 | 690 | 0 | 34310 | 136400 |
| 5 | 180000 | 80000 | 15000 | 438 | 2080 | 62482 | 198882 |

**Hand check, tick 1.** `tick = 0 + 1 = 1`; `season_factor = 1` (1 < peak_start 5). `paid_visits = min(20000, 30000)/50 + 0.4 * max(0, 20000 - 30000)/50 = 400 + 0 = 400`. `visits = (300 + 400) * 1 = 700`. `capacity = 40 + 0*15 = 40`. `lead_time = prev(backlog)/capacity = 0/40 = 0`; `delay_factor = clamp(1 - 0.15 * max(0, 0 - 1), 0.4, 1) = 1`. `conv = 0.04 * (1 + 2.5*0) * 1 = 0.04`. `demand = 700 * 0.04 = 28`; `demand_capped = min(28, 100000) = 28`. `receipts = 0` (tick 1 != 1 + 5). `stock_avail = 250 + 0 = 250`; `accepted = min(28, 250) = 28`; `lost_stock = 0`; `on_hand = 222`. `load = 0 + 28 = 28`; `served = min(28, 40) = 28`; `backlog = 0`. `revenue = 28 * 4500 * 1 = 126,000`; `cogs = 28 * 2000 = 56,000`; `labour = 15,000`; `holding = 222 * 5 = 1,110`; `refunds = 0`. `profit = 126,000 - 56,000 - 20,000 - 15,000 - 1,110 - 0 = 33,890`. `cum_profit = 0 + 33,890`. Matches the table.

**Hand check, tick 2.** `prev(on_hand) = 222`, `prev(backlog) = 0`. Same traffic, `demand = 28`, `accepted = 28`, `on_hand = 222 - 28 = 194`, `served = 28`, `backlog = 0`. `holding = 194 * 5 = 970`. `profit = 126,000 - 56,000 - 20,000 - 15,000 - 970 = 34,030`. `cum_profit = 33,890 + 34,030 = 67,920`. Matches the table.

**Tick 5 (first peak day, the queue starts).** `season_factor = 1.8` (5 <= tick <= 7), `visits = 700 * 1.8 = 1,260`, `demand = 50.4`. `load = 0 + 50.4 = 50.4` but `capacity = 40`, so `served = 40` and `backlog = 10.4`; `refunds = 10.4 * 200 = 2,080`. `profit = 180,000 - 80,000 - 20,000 - 15,000 - 438 - 2,080 = 62,482`. Matches.

### 7.2 14-tick summary metrics (cents; orders/units)

| scenario | cum_profit | max_backlog | final_backlog | lost_stock | refunds | accepted | shipped | received | final_stock |
|---|---|---|---|---|---|---|---|---|---|
| baseline | 626964 | 31.2 | 0 | 0 | 17760 | 459.2 | 459.2 | 300 | 90.8 |
| worse_ads_always | 487954 | 86.092 | 0 | 60.409 | 109551 | 550 | 550 | 300 | 0 |
| temps | 584724 | 0 | 0 | 0 | 0 | 459.2 | 459.2 | 300 | 90.8 |
| ads_peak | 630735 | 86.092 | 0 | 0 | 78351 | 515.819 | 515.819 | 300 | 34.181 |
| best_pair_ads_peak_temps | 686590 | 1.68 | 0 | 0 | 672 | 530.88 | 530.88 | 300 | 19.12 |
| expedite | 622464 | 31.2 | 0 | 0 | 17760 | 459.2 | 459.2 | 300 | 90.8 |
| qty600 | 613464 | 31.2 | 0 | 0 | 17760 | 459.2 | 459.2 | 600 | 390.8 |
| cap45 | 596895 | 15 | 0 | 0 | 6600 | 443 | 443 | 300 | 107 |
| discount | 577267 | 97.955 | 0.231 | 0 | 94086 | 512.231 | 512 | 300 | 37.769 |
| ads_always_plus_temps | 537336 | 1.68 | 0 | 92.88 | 672 | 550 | 550 | 300 | 0 |
| pair_plus_qty | 673090 | 1.68 | 0 | 0 | 672 | 530.88 | 530.88 | 600 | 319.12 |
| pair_plus_discount | 488411 | 107.139 | 0 | 84.111 | 61478 | 550 | 550 | 300 | 0 |

Scenario names: `baseline` = no intervention; `worse_ads_always` = `iv_ads_always`; `best_pair_ads_peak_temps` = `iv_ads_peak` + `iv_temps` (cost 100,000, inside the 300,000 budget); `pair_plus_discount` shows adding a third lever to the pair breaks it again (stockout and queue return).

Headline: baseline 626,964; worse 487,954; best pair 686,590 cents. Best pair vs baseline +59,626; worse vs baseline -139,010. The best pair was found by trying the combinations in this table and a few more during design (a few dozen scenarios); it is the best **among those tried**, not a proven optimum.

### 7.3 Full 14-tick tables

Worse case (`iv_ads_always`): backlog builds to 86.1, `delay_factor` falls to 0.83, then stock runs out on tick 13 and sales are lost (ticks 13-14).

| tick | delay_factor | demand | accepted | lost_stock | on_hand | served | backlog | refunds | profit | cum_profit |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 39.2 | 39.2 | 0 | 210.8 | 39.2 | 0 | 0 | 41946 | 41946 |
| 2 | 1 | 39.2 | 39.2 | 0 | 171.6 | 39.2 | 0 | 0 | 42142 | 84088 |
| 3 | 1 | 39.2 | 39.2 | 0 | 132.4 | 39.2 | 0 | 0 | 42338 | 126426 |
| 4 | 1 | 39.2 | 39.2 | 0 | 93.2 | 39.2 | 0 | 0 | 42534 | 168960 |
| 5 | 1 | 70.56 | 70.56 | 0 | 22.64 | 40 | 30.56 | 6112 | 38775 | 207735 |
| 6 | 1 | 70.56 | 70.56 | 0 | 252.08 | 40 | 61.12 | 12224 | 31516 | 239250 |
| 7 | 0.921 | 64.972 | 64.972 | 0 | 187.108 | 40 | 86.092 | 17218 | 26846 | 266097 |
| 8 | 0.827 | 32.425 | 32.425 | 0 | 154.684 | 40 | 78.516 | 15703 | 28523 | 294620 |
| 9 | 0.856 | 33.538 | 33.538 | 0 | 121.146 | 40 | 72.054 | 14411 | 29983 | 324603 |
| 10 | 0.88 | 34.488 | 34.488 | 0 | 86.658 | 40 | 66.542 | 13308 | 31258 | 355862 |
| 11 | 0.9 | 35.298 | 35.298 | 0 | 51.359 | 40 | 61.841 | 12368 | 32375 | 388237 |
| 12 | 0.918 | 35.989 | 35.989 | 0 | 15.37 | 40 | 57.83 | 11566 | 33357 | 421594 |
| 13 | 0.933 | 36.579 | 15.37 | 21.209 | 0 | 40 | 33.2 | 6640 | 38360 | 459954 |
| 14 | 1 | 39.2 | 0 | 39.2 | 0 | 33.2 | 0 | 0 | 28000 | 487954 |

Best pair (`iv_ads_peak` ticks 4-7, `iv_temps` ticks 5-9): queue never exceeds 1.68, and nothing is lost.

| tick | demand | accepted | lost_stock | on_hand | served | backlog | refunds | profit | cum_profit |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 28 | 28 | 0 | 222 | 28 | 0 | 0 | 33890 | 33890 |
| 2 | 28 | 28 | 0 | 194 | 28 | 0 | 0 | 34030 | 67920 |
| 3 | 28 | 28 | 0 | 166 | 28 | 0 | 0 | 34170 | 102090 |
| 4 | 39.2 | 39.2 | 0 | 126.8 | 39.2 | 0 | 0 | 42366 | 144456 |
| 5 | 70.56 | 70.56 | 0 | 56.24 | 70 | 0.56 | 112 | 107607 | 252063 |
| 6 | 70.56 | 70.56 | 0 | 285.68 | 70 | 1.12 | 224 | 106348 | 358410 |
| 7 | 70.56 | 70.56 | 0 | 215.12 | 70 | 1.68 | 336 | 106588 | 464999 |
| 8 | 28 | 28 | 0 | 187.12 | 29.68 | 0 | 0 | 26264 | 491263 |
| 9 | 28 | 28 | 0 | 159.12 | 28 | 0 | 0 | 22204 | 513468 |
| 10 | 28 | 28 | 0 | 131.12 | 28 | 0 | 0 | 34344 | 547812 |
| 11 | 28 | 28 | 0 | 103.12 | 28 | 0 | 0 | 34484 | 582296 |
| 12 | 28 | 28 | 0 | 75.12 | 28 | 0 | 0 | 34624 | 616921 |
| 13 | 28 | 28 | 0 | 47.12 | 28 | 0 | 0 | 34764 | 651685 |
| 14 | 28 | 28 | 0 | 19.12 | 28 | 0 | 0 | 34904 | 686590 |

## 8. Complete model JSON

Proposed shape (close to the handoff schema). Expression nodes: `{"lit":n}`, `{"ref":id}`, `{"prev":id}`, `{"op":name,"args":[...]}`. Uncertain parameters carry both `initial` (nominal, used for the deterministic baseline) and `distribution`. The engine may prefer the literal `{"op":..}` form for literals; adjust when the schema is fixed.

```json
{
  "schemaVersion": "0.1",
  "id": "halloween-flash-sale",
  "name": "Halloween flash-sale week (fictional shop)",
  "timeStep": {
    "unit": "day",
    "size": 1
  },
  "horizon": 14,
  "variables": [
    {
      "id": "ad_spend",
      "label": "Daily ad spend",
      "type": "parameter",
      "unit": "cents/day",
      "initial": 20000,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): $200/day"
    },
    {
      "id": "organic_visits",
      "label": "Organic visits (non-peak)",
      "type": "parameter",
      "unit": "visits/day",
      "initial": 300,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated)"
    },
    {
      "id": "ad_cpc",
      "label": "Cost per paid visit",
      "type": "parameter",
      "unit": "cents/visit",
      "initial": 50,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): $0.50"
    },
    {
      "id": "ad_knee",
      "label": "Ad saturation knee",
      "type": "parameter",
      "unit": "cents/day",
      "initial": 30000,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): above this spend each cent buys fewer visits"
    },
    {
      "id": "ad_eff_after_knee",
      "label": "Efficiency beyond knee",
      "type": "parameter",
      "unit": "ratio",
      "initial": 0.4,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): piecewise-linear diminishing returns, not a fitted curve"
    },
    {
      "id": "peak_start",
      "label": "Peak window start",
      "type": "parameter",
      "unit": "tick",
      "initial": 5,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): flash sale first day"
    },
    {
      "id": "peak_end",
      "label": "Peak window end",
      "type": "parameter",
      "unit": "tick",
      "initial": 7,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): flash sale last day"
    },
    {
      "id": "season_peak",
      "label": "Peak traffic multiplier",
      "type": "parameter",
      "unit": "ratio",
      "initial": 1.8,
      "distribution": {
        "type": "triangular",
        "min": 1.4,
        "mode": 1.8,
        "max": 2.6
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): uncertain"
    },
    {
      "id": "base_conv",
      "label": "Base conversion rate",
      "type": "parameter",
      "unit": "orders/visit",
      "initial": 0.04,
      "distribution": {
        "type": "triangular",
        "min": 0.025,
        "mode": 0.04,
        "max": 0.055
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): uncertain; a 2-4% shop range is commonly quoted but NOT verified here"
    },
    {
      "id": "delay_sens",
      "label": "Conversion loss per extra day of lead time",
      "type": "parameter",
      "unit": "1/day",
      "initial": 0.15,
      "distribution": {
        "type": "uniform",
        "min": 0.05,
        "max": 0.25
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): uncertain; models shoppers abandoning when delivery promise slips"
    },
    {
      "id": "discount_rate",
      "label": "Price discount",
      "type": "parameter",
      "unit": "ratio",
      "initial": 0,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): 0 = full price"
    },
    {
      "id": "price_elast",
      "label": "Conversion lift per unit discount",
      "type": "parameter",
      "unit": "ratio",
      "initial": 2.5,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): 20% discount -> +50% conversion; linear"
    },
    {
      "id": "list_price",
      "label": "List price",
      "type": "parameter",
      "unit": "cents/unit",
      "initial": 4500,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): $45"
    },
    {
      "id": "order_cap",
      "label": "Daily order cap",
      "type": "parameter",
      "unit": "orders/day",
      "initial": 100000,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): effectively no cap by default"
    },
    {
      "id": "restock_qty",
      "label": "Restock quantity",
      "type": "parameter",
      "unit": "units",
      "initial": 300,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): one standard supplier order placed on tick 1"
    },
    {
      "id": "restock_lead",
      "label": "Restock lead time",
      "type": "parameter",
      "unit": "ticks",
      "initial": 5,
      "distribution": {
        "type": "triangular",
        "min": 4,
        "mode": 5,
        "max": 8
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): arrives on tick 1+lead"
    },
    {
      "id": "pick_cap_base",
      "label": "Warehouse picking capacity",
      "type": "parameter",
      "unit": "orders/day",
      "initial": 40,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated)"
    },
    {
      "id": "temp_pickers",
      "label": "Temp pickers hired",
      "type": "parameter",
      "unit": "people",
      "initial": 0,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated)"
    },
    {
      "id": "picks_per_temp",
      "label": "Orders picked per temp picker",
      "type": "parameter",
      "unit": "orders/day/person",
      "initial": 15,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated)"
    },
    {
      "id": "unit_cost",
      "label": "Cost of goods per unit",
      "type": "parameter",
      "unit": "cents/unit",
      "initial": 2000,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): $20"
    },
    {
      "id": "labour_base",
      "label": "Base labour cost",
      "type": "parameter",
      "unit": "cents/day",
      "initial": 15000,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated)"
    },
    {
      "id": "temp_wage",
      "label": "Temp picker daily cost",
      "type": "parameter",
      "unit": "cents/day/person",
      "initial": 6000,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated)"
    },
    {
      "id": "holding_cost",
      "label": "Holding cost per unit-day",
      "type": "parameter",
      "unit": "cents/unit/day",
      "initial": 5,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated)"
    },
    {
      "id": "refund_per_wait",
      "label": "Compensation per order waiting at end of day",
      "type": "parameter",
      "unit": "cents/order/day",
      "initial": 200,
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): voucher for late order"
    },
    {
      "id": "tick",
      "label": "Day counter",
      "type": "state",
      "unit": "tick",
      "initial": 0,
      "expression": {
        "op": "add",
        "args": [
          {
            "prev": "tick"
          },
          {
            "lit": 1
          }
        ]
      },
      "assumption": "Engine has no time function; counter built from prev()."
    },
    {
      "id": "season_factor",
      "label": "Seasonal traffic factor",
      "type": "derived",
      "unit": "ratio",
      "expression": {
        "op": "if",
        "args": [
          {
            "op": "gte",
            "args": [
              {
                "ref": "tick"
              },
              {
                "ref": "peak_start"
              }
            ]
          },
          {
            "op": "if",
            "args": [
              {
                "op": "lte",
                "args": [
                  {
                    "ref": "tick"
                  },
                  {
                    "ref": "peak_end"
                  }
                ]
              },
              {
                "ref": "season_peak"
              },
              {
                "lit": 1
              }
            ]
          },
          {
            "lit": 1
          }
        ]
      },
      "assumption": "Step function of the day counter."
    },
    {
      "id": "paid_visits",
      "label": "Paid visits",
      "type": "derived",
      "unit": "visits/day",
      "expression": {
        "op": "add",
        "args": [
          {
            "op": "div",
            "args": [
              {
                "op": "min",
                "args": [
                  {
                    "ref": "ad_spend"
                  },
                  {
                    "ref": "ad_knee"
                  }
                ]
              },
              {
                "ref": "ad_cpc"
              }
            ]
          },
          {
            "op": "mul",
            "args": [
              {
                "ref": "ad_eff_after_knee"
              },
              {
                "op": "div",
                "args": [
                  {
                    "op": "max",
                    "args": [
                      {
                        "lit": 0
                      },
                      {
                        "op": "sub",
                        "args": [
                          {
                            "ref": "ad_spend"
                          },
                          {
                            "ref": "ad_knee"
                          }
                        ]
                      }
                    ]
                  },
                  {
                    "ref": "ad_cpc"
                  }
                ]
              }
            ]
          }
        ]
      },
      "assumption": "Piecewise-linear diminishing returns."
    },
    {
      "id": "visits",
      "label": "Site visits",
      "type": "derived",
      "unit": "visits/day",
      "expression": {
        "op": "mul",
        "args": [
          {
            "op": "add",
            "args": [
              {
                "ref": "organic_visits"
              },
              {
                "ref": "paid_visits"
              }
            ]
          },
          {
            "ref": "season_factor"
          }
        ]
      },
      "assumption": "Seasonal factor scales both channels."
    },
    {
      "id": "lead_time",
      "label": "Delivery lead time (yesterday)",
      "type": "derived",
      "unit": "days",
      "expression": {
        "op": "div",
        "args": [
          {
            "prev": "backlog"
          },
          {
            "ref": "capacity"
          }
        ]
      },
      "assumption": "Little-style estimate: waiting orders / daily throughput. Uses prev(backlog) => feedback."
    },
    {
      "id": "delay_factor",
      "label": "Conversion delay factor",
      "type": "derived",
      "unit": "ratio",
      "expression": {
        "op": "clamp",
        "args": [
          {
            "op": "sub",
            "args": [
              {
                "lit": 1
              },
              {
                "op": "mul",
                "args": [
                  {
                    "ref": "delay_sens"
                  },
                  {
                    "op": "max",
                    "args": [
                      {
                        "lit": 0
                      },
                      {
                        "op": "sub",
                        "args": [
                          {
                            "ref": "lead_time"
                          },
                          {
                            "lit": 1
                          }
                        ]
                      }
                    ]
                  }
                ]
              }
            ]
          },
          {
            "lit": 0.4
          },
          {
            "lit": 1
          }
        ]
      },
      "assumption": "Balancing feedback; floor 0.4 is an assumption."
    },
    {
      "id": "conv",
      "label": "Conversion rate",
      "type": "derived",
      "unit": "orders/visit",
      "expression": {
        "op": "mul",
        "args": [
          {
            "op": "mul",
            "args": [
              {
                "ref": "base_conv"
              },
              {
                "op": "add",
                "args": [
                  {
                    "lit": 1
                  },
                  {
                    "op": "mul",
                    "args": [
                      {
                        "ref": "price_elast"
                      },
                      {
                        "ref": "discount_rate"
                      }
                    ]
                  }
                ]
              }
            ]
          },
          {
            "ref": "delay_factor"
          }
        ]
      },
      "assumption": "Discount lift times delivery-delay penalty."
    },
    {
      "id": "demand",
      "label": "Orders demanded",
      "type": "derived",
      "unit": "orders/day",
      "expression": {
        "op": "mul",
        "args": [
          {
            "ref": "visits"
          },
          {
            "ref": "conv"
          }
        ]
      },
      "assumption": "Fractional orders allowed (continuous approximation)."
    },
    {
      "id": "demand_capped",
      "label": "Orders after cap",
      "type": "derived",
      "unit": "orders/day",
      "expression": {
        "op": "min",
        "args": [
          {
            "ref": "demand"
          },
          {
            "ref": "order_cap"
          }
        ]
      },
      "assumption": "Cap rejects excess at the door."
    },
    {
      "id": "receipts",
      "label": "Stock received",
      "type": "derived",
      "unit": "units/day",
      "expression": {
        "op": "if",
        "args": [
          {
            "op": "eq",
            "args": [
              {
                "ref": "tick"
              },
              {
                "op": "add",
                "args": [
                  {
                    "lit": 1
                  },
                  {
                    "ref": "restock_lead"
                  }
                ]
              }
            ]
          },
          {
            "ref": "restock_qty"
          },
          {
            "lit": 0
          }
        ]
      },
      "assumption": "Delayed arrival of the tick-1 supplier order."
    },
    {
      "id": "stock_avail",
      "label": "Stock available",
      "type": "derived",
      "unit": "units",
      "expression": {
        "op": "add",
        "args": [
          {
            "prev": "on_hand"
          },
          {
            "ref": "receipts"
          }
        ]
      },
      "assumption": "Opening stock plus receipts."
    },
    {
      "id": "accepted",
      "label": "Orders accepted",
      "type": "derived",
      "unit": "orders/day",
      "expression": {
        "op": "min",
        "args": [
          {
            "ref": "demand_capped"
          },
          {
            "ref": "stock_avail"
          }
        ]
      },
      "assumption": "1 order = 1 unit."
    },
    {
      "id": "lost_stock",
      "label": "Sales lost to stockout",
      "type": "derived",
      "unit": "orders/day",
      "expression": {
        "op": "sub",
        "args": [
          {
            "ref": "demand_capped"
          },
          {
            "ref": "accepted"
          }
        ]
      },
      "assumption": "Lost, not backlogged."
    },
    {
      "id": "on_hand",
      "label": "Stock on hand (end of day)",
      "type": "state",
      "unit": "units",
      "initial": 250,
      "expression": {
        "op": "sub",
        "args": [
          {
            "ref": "stock_avail"
          },
          {
            "ref": "accepted"
          }
        ]
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION (fictional, not calibrated): 250 units opening stock"
    },
    {
      "id": "load",
      "label": "Fulfilment load",
      "type": "derived",
      "unit": "orders",
      "expression": {
        "op": "add",
        "args": [
          {
            "prev": "backlog"
          },
          {
            "ref": "accepted"
          }
        ]
      },
      "assumption": "Canonical queue pattern."
    },
    {
      "id": "capacity",
      "label": "Picking capacity",
      "type": "derived",
      "unit": "orders/day",
      "expression": {
        "op": "add",
        "args": [
          {
            "ref": "pick_cap_base"
          },
          {
            "op": "mul",
            "args": [
              {
                "ref": "temp_pickers"
              },
              {
                "ref": "picks_per_temp"
              }
            ]
          }
        ]
      },
      "assumption": "Base plus temp staff."
    },
    {
      "id": "served",
      "label": "Orders shipped",
      "type": "derived",
      "unit": "orders/day",
      "expression": {
        "op": "min",
        "args": [
          {
            "ref": "load"
          },
          {
            "ref": "capacity"
          }
        ]
      },
      "assumption": "Canonical queue pattern."
    },
    {
      "id": "backlog",
      "label": "Unshipped backlog (end of day)",
      "type": "state",
      "unit": "orders",
      "initial": 0,
      "expression": {
        "op": "sub",
        "args": [
          {
            "ref": "load"
          },
          {
            "ref": "served"
          }
        ]
      },
      "assumption": "Canonical queue pattern."
    },
    {
      "id": "revenue",
      "label": "Revenue (on shipment)",
      "type": "derived",
      "unit": "cents/day",
      "expression": {
        "op": "mul",
        "args": [
          {
            "ref": "served"
          },
          {
            "op": "mul",
            "args": [
              {
                "ref": "list_price"
              },
              {
                "op": "sub",
                "args": [
                  {
                    "lit": 1
                  },
                  {
                    "ref": "discount_rate"
                  }
                ]
              }
            ]
          }
        ]
      },
      "assumption": "Recognised when shipped."
    },
    {
      "id": "cogs",
      "label": "Cost of goods shipped",
      "type": "derived",
      "unit": "cents/day",
      "expression": {
        "op": "mul",
        "args": [
          {
            "ref": "served"
          },
          {
            "ref": "unit_cost"
          }
        ]
      },
      "assumption": "Recognised when shipped."
    },
    {
      "id": "labour_cost",
      "label": "Labour cost",
      "type": "derived",
      "unit": "cents/day",
      "expression": {
        "op": "add",
        "args": [
          {
            "ref": "labour_base"
          },
          {
            "op": "mul",
            "args": [
              {
                "ref": "temp_pickers"
              },
              {
                "ref": "temp_wage"
              }
            ]
          }
        ]
      },
      "assumption": "Base crew plus temps."
    },
    {
      "id": "holding_total",
      "label": "Holding cost",
      "type": "derived",
      "unit": "cents/day",
      "expression": {
        "op": "mul",
        "args": [
          {
            "ref": "on_hand"
          },
          {
            "ref": "holding_cost"
          }
        ]
      },
      "assumption": "On end-of-day stock."
    },
    {
      "id": "refunds",
      "label": "Late-delivery compensation",
      "type": "derived",
      "unit": "cents/day",
      "expression": {
        "op": "mul",
        "args": [
          {
            "ref": "backlog"
          },
          {
            "ref": "refund_per_wait"
          }
        ]
      },
      "assumption": "Per order still waiting at end of day."
    },
    {
      "id": "profit",
      "label": "Daily profit",
      "type": "derived",
      "unit": "cents/day",
      "expression": {
        "op": "sub",
        "args": [
          {
            "op": "sub",
            "args": [
              {
                "op": "sub",
                "args": [
                  {
                    "op": "sub",
                    "args": [
                      {
                        "op": "sub",
                        "args": [
                          {
                            "ref": "revenue"
                          },
                          {
                            "ref": "cogs"
                          }
                        ]
                      },
                      {
                        "ref": "ad_spend"
                      }
                    ]
                  },
                  {
                    "ref": "labour_cost"
                  }
                ]
              },
              {
                "ref": "holding_total"
              }
            ]
          },
          {
            "ref": "refunds"
          }
        ]
      },
      "assumption": "Marketing = ad_spend."
    },
    {
      "id": "cum_profit",
      "label": "Cumulative profit",
      "type": "state",
      "unit": "cents",
      "initial": 0,
      "expression": {
        "op": "add",
        "args": [
          {
            "prev": "cum_profit"
          },
          {
            "ref": "profit"
          }
        ]
      },
      "assumption": "Running total."
    }
  ],
  "interventions": [
    {
      "id": "iv_temps",
      "label": "Hire 2 temp pickers for the flash sale (+30 orders/day, days 5-9)",
      "target": "temp_pickers",
      "value": 2,
      "costCents": 20000,
      "startTick": 5,
      "duration": 5
    },
    {
      "id": "iv_ads_peak",
      "label": "Double ad spend during pre-peak and peak (days 4-7)",
      "target": "ad_spend",
      "value": 40000,
      "costCents": 80000,
      "startTick": 4,
      "duration": 4
    },
    {
      "id": "iv_ads_always",
      "label": "Double ad spend for the whole 14 days",
      "target": "ad_spend",
      "value": 40000,
      "costCents": 280000,
      "startTick": 1,
      "duration": 14
    },
    {
      "id": "iv_expedite",
      "label": "Expedite restock (lead 5 -> 2 days)",
      "target": "restock_lead",
      "value": 2,
      "costCents": 30000
    },
    {
      "id": "iv_restock_qty",
      "label": "Order 600 units instead of 300",
      "target": "restock_qty",
      "value": 600,
      "costCents": 15000
    },
    {
      "id": "iv_cap",
      "label": "Cap orders at 45/day",
      "target": "order_cap",
      "value": 45,
      "costCents": 0
    },
    {
      "id": "iv_discount",
      "label": "20% flash discount on days 5-7",
      "target": "discount_rate",
      "value": 0.2,
      "costCents": 0,
      "startTick": 5,
      "duration": 3
    }
  ],
  "objectives": [
    {
      "id": "obj_profit",
      "label": "Maximise cumulative profit",
      "variable": "cum_profit",
      "aggregate": "final",
      "direction": "maximize"
    },
    {
      "id": "obj_backlog",
      "label": "Minimise peak backlog",
      "variable": "backlog",
      "aggregate": "max",
      "direction": "minimize"
    }
  ],
  "constraints": {
    "budgetCents": 300000
  }
}
```

## 9. Limitations and honest scope

- Fictional shop; every parameter is invented and uncalibrated. Results demonstrate that the engine computes cascading effects, not that real shops behave this way.
- Edges are model equations, not proven causal effects. The conversion-vs-delay link, the 0.4 floor, the linear discount lift and the piecewise ad curve are modelling choices.
- Orders and units are continuous (fractions of an order). A real system would round; this changes numbers slightly, not the story.
- Costs recognised at shipment; cash timing, returns, taxes, supplier payment terms and cannibalisation after the sale are not modelled.
- The Monte Carlo figures come from a small script with its own random generator (1000 runs); the engine will produce its own numbers with its own seeding.
- Search for the "best pair" was manual over a few dozen combinations, not an optimiser run.
- Intervention-cost semantics (budget only, not added to profit) is a proposal, not an engine rule.

## 10. DSL gaps found

The language is sufficient for this model. Friction points, none blocking:

1. **No `and`/`or`:** the peak window needs nested `if`. Works, but is verbose.
2. **No integer rounding or integer-valued distribution:** `receipts` uses `eq(tick, 1 + restock_lead)`, so a sampled `restock_lead` must be an integer. The script rounds outside the model. Fix: add a `floor` or `round` operator, or draw integer-valued distributions.
3. **No lag/delay operator or arrays:** a multi-order replenishment pipeline needs one parameter pair per order. A `delay(x, n)` operator would be natural but is not required.
4. **One intervention = one parameter:** "expedite and bigger order" is two interventions. The optimizer needs a rule that interventions with the same target are mutually exclusive (`iv_ads_peak` vs `iv_ads_always`), and a stated rule for overlapping windows on one target.
5. **Cost semantics undefined:** whether `costCents` also enters profit (this document assumes no).
6. **Threshold-breach query:** needs Monte Carlo output to count runs where an aggregate (max over ticks) exceeds a user threshold; the objective/constraint schema does not yet say where the threshold lives. Suggest `constraints.bounds: [{variable, aggregate, max}]` and report breach frequency.
7. **Interventions applying only during a window:** semantics of `startTick`/`duration` (inclusive start, `duration` ticks) were assumed as `start <= t < start + duration`.

## 11. Open questions

1. Is `costCents` budget-only (as assumed) or also a profit charge?
2. Do windows use `start <= t < start + duration`?
3. Is 49 variables acceptable for the graph, or should the parameter group be collapsed or trimmed (section 2)?
4. Should integers be enforced for `receipts` timing (add `floor`) or avoided (replace with a fixed-arrival parameter)?
5. Is the dependency-resilience scenario (the handoff's principal domain) the primary demo, with this as the optional commerce example? This model suits the secondary role if the principal domain is already built.

## 12. References

Only sources opened in this session are marked VERIFIED. No statistic or numeric range was taken from any source; they support concepts only.

- [VERIFIED - opened 2026-12-04] Wikipedia, "Little's law", https://en.wikipedia.org/wiki/Little%27s_law. Supports: L = lambda x W (items in a system = arrival rate x time in system); used to motivate `lead_time = backlog / throughput`. Classification: encyclopedia (secondary), none of primary/textbook/official/industry report.
- [VERIFIED - opened 2026-12-04] Wikipedia, "Diminishing returns", https://en.wikipedia.org/wiki/Diminishing_returns. Supports: the concept of falling marginal output per added input; used to motivate the piecewise-linear ad curve. Classification: encyclopedia (secondary).
- [UNVERIFIED - from memory] J. D. C. Little (1961), "A Proof for the Queuing Formula: L = lambda W", Operations Research. Primary scientific source for Little's law; not opened.
- [UNVERIFIED - from memory] J. D. Sterman, "Business Dynamics" (2000), McGraw-Hill. Textbook for stock-and-flow and balancing/reinforcing feedback loops, and delays; not opened.
- [UNVERIFIED - from memory] Hopp and Spearman, "Factory Physics". Textbook for queues, inventory and lead-time relationships; not opened.
- Not cited: any e-commerce conversion rate, cost-per-click, warehouse throughput or return-rate benchmark. None was verified, so none is used.
