# Healthcare operations model: fictional walk-in clinic (second example model)

Status: DRAFT design for the Butterfly Effect engine. Author role: AI-simulated healthcare operations specialist (not a human credential). Date: 2026-12-04.
All numbers are **ILLUSTRATIVE ASSUMPTIONS** invented for this fictional clinic unless a source is cited. Nothing here is a healthcare fact, benchmark or staffing recommendation.

## 1. Narrative and decision problem

"Corner Walk-In Clinic" is a made-up outpatient walk-in clinic open 08:00-20:00. One tick = one hour, 12 ticks (tick 1 = 08:00-09:00, tick 12 = 19:00-20:00). Patients arrive without appointments, with a midday rush (ticks 4-7, 11:00-15:00). Each patient passes two stages: (1) triage/registration by a nurse, (2) a consultation with a clinician in an exam room. The clinic has 3 clinicians, 2 triage nurses and 4 rooms. The waiting room is the queue before the clinician. When it gets long, some patients give up and leave (counted only as "left without being seen", an operational count).

Decision problem: with a small budget (60,000 cents = 600.00 in invented money) for temporary extra capacity, which changes shorten waiting and reduce walk-outs, and which are wasted because they do not touch the bottleneck?

> **What this model does NOT say**
> - No clinical claim of any kind: nothing about illness, severity, safety, harm, outcomes, diagnosis or treatment. Patients are interchangeable "units of flow".
> - "Left without being seen" is an operational count of people who left the queue in the model, not a measure of harm.
> - No real clinic, hospital, patient or wage data is used. Rates, wages and costs are invented.
> - It is not a prediction, a calibration or a staffing recommendation. Graph edges are model equations, not proven causal effects.

## 2. Variables (30: 15 parameters, 3 states, 12 derived)

Conventions: tick t = 1..12; `ref(x)` = value in tick t (for a state: its end-of-tick value, see open question Q1); `prev(x)` = end of tick t-1 (at t=1 the initial value). Flows are per tick (1 hour). Every number below is an ILLUSTRATIVE ASSUMPTION.

### 2.1 Parameters (all 15 are ILLUSTRATIVE ASSUMPTIONS, invented)

| id | label | unit | value / distribution | assumption / source |
|---|---|---|---|---|
| base_arrival_rate | Off-peak arrival rate | patients/h | triangular(6.5, 8, 10.5); baseline 8 | ILLUSTRATIVE ASSUMPTION, invented |
| peak_multiplier | Midday peak multiplier | dimensionless | uniform(1.3, 1.9); baseline 1.6 | ILLUSTRATIVE ASSUMPTION, invented |
| peak_start | First peak tick | tick | 4 | ILLUSTRATIVE ASSUMPTION |
| peak_end | Last peak tick | tick | 7 | ILLUSTRATIVE ASSUMPTION |
| close_tick | Closing tick | tick | 12 | equals horizon (design choice) |
| triage_staff | Triage nurses | staff | 2 | ILLUSTRATIVE ASSUMPTION |
| triage_rate | Triage throughput | patients/staff-h | 7 | ILLUSTRATIVE ASSUMPTION; chosen so triage capacity (14) exceeds baseline peak arrivals (12.8) |
| clinicians | Clinicians | staff | 3 | ILLUSTRATIVE ASSUMPTION |
| consult_rate | Consultation throughput | patients/staff-h | triangular(2.8, 3.2, 3.6); baseline 3.2 | ILLUSTRATIVE ASSUMPTION, invented |
| rooms | Open exam rooms | rooms | 4 | ILLUSTRATIVE ASSUMPTION |
| room_rate | Room throughput | patients/room-h | 2.5 | ILLUSTRATIVE ASSUMPTION; room cap (10) just above clinician cap (9.6) |
| renege_tolerance | Waiting-room size where leaving starts | patients | 8 | ILLUSTRATIVE ASSUMPTION |
| renege_rate | Share of excess that leaves per hour | 1/tick | uniform(0.15, 0.45); baseline 0.3 | ILLUSTRATIVE ASSUMPTION, invented |
| clinician_wage_cents | Clinician cost | cents/staff-h | 9000 | ILLUSTRATIVE ASSUMPTION, not a real wage |
| nurse_wage_cents | Triage nurse cost | cents/staff-h | 4500 | ILLUSTRATIVE ASSUMPTION, not a real wage |

### 2.2 States and derived variables

| id | type | unit | initial | readable maths | AST-style |
|---|---|---|---|---|---|
| tick | state | tick | 0 | prev(tick) + 1 | add(prev tick, 1) |
| triage_queue | state | patients | 2 | triage_load - triaged | sub(ref triage_load, ref triaged) |
| consult_queue | state | patients | 3 | consult_backlog - lwbs | sub(ref consult_backlog, ref lwbs) |
| arrivals | derived | patients/tick | - | base_arrival_rate x (1 + inPeak x (peak_multiplier - 1)), inPeak = 1 if peak_start <= tick <= peak_end else 0 | mul(base, add(1, mul(if(gte(tick,ps), if(lte(tick,pe),1,0), 0), sub(mult,1)))) |
| triage_load | derived | patients | - | prev(triage_queue) + arrivals | add(prev triage_queue, ref arrivals) |
| triage_capacity | derived | patients/tick | - | triage_staff x triage_rate | mul |
| triaged | derived | patients/tick | - | min(triage_load, triage_capacity) | min |
| consult_load | derived | patients | - | prev(consult_queue) + triaged | add(prev consult_queue, ref triaged) |
| consult_capacity | derived | patients/tick | - | min(clinicians x consult_rate, rooms x room_rate) | min(mul, mul) |
| seen | derived | patients/tick | - | min(consult_load, consult_capacity) | min |
| consult_backlog | derived | patients | - | consult_load - seen | sub |
| lwbs | derived | patients/tick | - | renege_rate x max(0, consult_backlog - renege_tolerance) | mul(rate, max(0, sub(backlog, tol))) |
| total_waiting | derived | patients (= patient-h per tick) | - | triage_queue + consult_queue | add |
| overtime_hours | derived | staff-h/tick | - | if tick = close_tick: consult_queue / consult_rate, else 0 | if(eq(tick,close), div(queue, rate), 0) |
| operating_cost_cents | derived | cents/tick | - | clinicians x clinician_wage + triage_staff x nurse_wage + overtime_hours x clinician_wage | add(add(mul,mul),mul) |

Initial queues (2 and 3 patients) are ILLUSTRATIVE ASSUMPTIONS. `lwbs` is an operational count only. `total_waiting` over a 1-hour tick is an end-of-tick approximation of person-hours waiting. Overtime is paid at plain wage (no premium) and room running costs are excluded: both are simplifications.

## 3. Dependency structure

Current-tick links (a DAG, verified by a topological sort over all 15 expression variables): tick -> arrivals -> triage_load -> triaged -> (triage_queue; consult_load) -> seen -> consult_backlog -> lwbs -> consult_queue -> total_waiting, overtime_hours -> operating_cost_cents. Capacities (triage_capacity, consult_capacity) feed triaged and seen. consult_capacity is `min` of a clinician branch and a room branch, so only the smaller branch matters (bottleneck).

Previous-tick feedback (all through prev()):
1. **Triage queue carry-over (reinforcing while overloaded):** prev(triage_queue) -> triage_load -> triage_queue.
2. **Waiting-room carry-over (reinforcing while overloaded):** prev(consult_queue) -> consult_load -> seen/backlog -> consult_queue.
3. **Walk-out loop (balancing):** a long consult_queue raises next hour's backlog; once backlog exceeds renege_tolerance, lwbs removes a share of the excess, which lowers consult_queue and hence prev(consult_queue). Larger queue means more people leave, which caps the queue.
4. **Clock:** prev(tick) -> tick.

## 4. Interventions, budget and objectives

Intervention = override of one parameter in a tick window; costs in integer cents (ILLUSTRATIVE; set equal to invented extra wage or equipment cost: 4 h x 9000 = 36000 for a clinician, 4 h x 4500 = 18000 for a nurse).

| id | override | window | cost (cents) | role in the story |
|---|---|---|---|---|
| add_clinician_peak | clinicians 3 -> 4 | ticks 4-7 | 36000 | helps a little alone (rooms then cap at 10/h) |
| add_triage_nurse_peak | triage_staff 2 -> 3 | ticks 4-7 | 18000 | **does NOT help**: triage is not the bottleneck at baseline |
| open_extra_room_peak | rooms 4 -> 5 | ticks 4-7 | 6000 | alone: no effect (clinicians are the cap) |
| room_turnover_protocol | room_rate 2.5 -> 3.0 | ticks 1-12 | 12000 | alone: no effect; alternative partner for the clinician |
| wait_time_display | renege_tolerance 8 -> 11 | ticks 1-12 | 8000 | fewer walk-outs but longer queue (trade-off between the two objectives) |

- **Complementary pair:** add_clinician_peak + open_extra_room_peak. Capacity at peak is min(4 x 3.2, 5 x 2.5) = 12.5 vs 9.6 baseline. Alone, the clinician only lifts capacity to min(12.8, 10) = 10 and the room does nothing (min(9.6, 12.5) = 9.6).
- **Non-bottleneck:** add_triage_nurse_peak. At baseline triage capacity (14) exceeds peak arrivals (12.8), so the extra nurse changes nothing (results identical to baseline). Under uncertain parameters (section 5) arrivals sometimes exceed 14, so it then helps a little; the Monte Carlo run below shows this.
- **Budget:** 60,000 cents total for interventions. Objectives: O1 minimise total patient-hours waiting (sum of total_waiting); O2 minimise patients leaving without being seen (sum of lwbs); O3 minimise peak waiting (max of total_waiting) for the threshold question.
- The optimiser's best pair within budget for O1 was found by brute force over all 10 pairs in the throwaway script (table in section 7): add_clinician_peak + open_extra_room_peak, cost 42,000.

## 5. Uncertain parameters and threshold question

| parameter | distribution (ILLUSTRATIVE ASSUMPTION) |
|---|---|
| base_arrival_rate | triangular(6.5, 8, 10.5) |
| peak_multiplier | uniform(1.3, 1.9) |
| consult_rate | triangular(2.8, 3.2, 3.6) |
| renege_rate | uniform(0.15, 0.45) |

**Threshold question:** P(max over ticks of total_waiting > 15 patients). Throwaway-script estimate (2,000 draws, seed 42, its own mulberry32 sampler; not the engine's RNG): see section 7.

## 6. Conservation identity (testable)

For the whole horizon, under any parameters and interventions:

Σ arrivals + triage_queue(0) + consult_queue(0) = Σ seen + Σ lwbs + triage_queue(T) + consult_queue(T), with T = 12.

Proof sketch: triage_queue(T) = triage_queue(0) + Σ arrivals - Σ triaged; consult_queue(T) = consult_queue(0) + Σ triaged - Σ seen - Σ lwbs. Add them. In the script the residual is about 1e-14 (floating point) in every scenario. Suggested extra tests: seen <= consult_capacity every tick; queues >= 0; with triage non-binding, changing triage_staff leaves all outputs unchanged; identity holds under random parameters (property test).

## 7. Worked numerical example (computed by a throwaway Node script)

The numbers below come from a plain JavaScript script that iterates the equations directly (not a general engine): `scratchpad/health/sim.js`, output in `scratchpad/health/out.txt` (scratch folder, outside the repo). I also evaluated the JSON AST in section 8 with a tiny tree-walker (`model.js`); it reproduces the baseline totals exactly (patient-hours waiting 65.11, left without being seen 2.33). Deterministic baseline parameters: base 8, multiplier 1.6, consult_rate 3.2, renege_rate 0.3 (the distribution modes/means).

### 7.1 Hand check, ticks 1 and 2 (baseline)

Tick 1: tick = 1, not peak, arrivals = 8 x (1 + 0) = 8. triage_load = 2 + 8 = 10. triage_capacity = 2 x 7 = 14. triaged = min(10, 14) = 10, triage_queue = 0. consult_load = 3 + 10 = 13. consult_capacity = min(3 x 3.2, 4 x 2.5) = min(9.6, 10) = 9.6. seen = min(13, 9.6) = 9.6. backlog = 13 - 9.6 = 3.4. lwbs = 0.3 x max(0, 3.4 - 8) = 0. consult_queue = 3.4. total_waiting = 0 + 3.4 = 3.4. cost = 3 x 9000 + 2 x 4500 = 36000. Matches table row 1.

Tick 2: arrivals 8. triage_load = 0 + 8 = 8, triaged 8, triage_queue 0. consult_load = 3.4 + 8 = 11.4. seen = 9.6. backlog = 1.8. lwbs = 0. consult_queue = 1.8. total_waiting = 1.8. Matches row 2.

### 7.2 Baseline, first 5 ticks (full)

| tick | arrivals | triage_load | triage_capacity | triaged | triage_queue | consult_load | consult_capacity | seen | consult_backlog | lwbs | consult_queue | total_waiting | overtime_hours | operating_cost_cents |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 8.000 | 10.000 | 14.000 | 10.000 | 0.000 | 13.000 | 9.600 | 9.600 | 3.400 | 0.000 | 3.400 | 3.400 | 0.000 | 36000.000 |
| 2 | 8.000 | 8.000 | 14.000 | 8.000 | 0.000 | 11.400 | 9.600 | 9.600 | 1.800 | 0.000 | 1.800 | 1.800 | 0.000 | 36000.000 |
| 3 | 8.000 | 8.000 | 14.000 | 8.000 | 0.000 | 9.800 | 9.600 | 9.600 | 0.200 | 0.000 | 0.200 | 0.200 | 0.000 | 36000.000 |
| 4 | 12.800 | 12.800 | 14.000 | 12.800 | 0.000 | 13.000 | 9.600 | 9.600 | 3.400 | 0.000 | 3.400 | 3.400 | 0.000 | 36000.000 |
| 5 | 12.800 | 12.800 | 14.000 | 12.800 | 0.000 | 16.200 | 9.600 | 9.600 | 6.600 | 0.000 | 6.600 | 6.600 | 0.000 | 36000.000 |

Rest of the baseline day (tick, arrivals, triaged, triage_queue, seen, lwbs, consult_queue, total_waiting):

```
1 8.00 10.00 0.00 9.60 0.000 3.400 3.400
2 8.00 8.00 0.00 9.60 0.000 1.800 1.800
3 8.00 8.00 0.00 9.60 0.000 0.200 0.200
4 12.80 12.80 0.00 9.60 0.000 3.400 3.400
5 12.80 12.80 0.00 9.60 0.000 6.600 6.600
6 12.80 12.80 0.00 9.60 0.540 9.260 9.260
7 12.80 12.80 0.00 9.60 1.338 11.122 11.122
8 8.00 8.00 0.00 9.60 0.457 9.065 9.065
9 8.00 8.00 0.00 9.60 0.000 7.465 7.465
10 8.00 8.00 0.00 9.60 0.000 5.865 5.865
11 8.00 8.00 0.00 9.60 0.000 4.265 4.265
12 8.00 8.00 0.00 9.60 0.000 2.665 2.665
```

### 7.3 Whole-horizon summary (baseline, each single intervention)

| scenario | iv cost | arrivals | seen | lwbs | final queues | patient-hours waiting | max waiting | OT clin-hours | op cost cents | identity residual |
|---|---|---|---|---|---|---|---|---|---|---|
| baseline | 0 | 115.20 | 115.20 | 2.33 | 2.67 | 65.11 | 11.12 | 0.83 | 439496 | 1.4e-14 |
| add_clinician_peak | 36000 | 115.20 | 116.80 | 1.34 | 2.06 | 59.16 | 10.25 | 0.64 | 473788 | 2.8e-14 |
| add_triage_nurse_peak | 18000 | 115.20 | 115.20 | 2.33 | 2.67 | 65.11 | 11.12 | 0.83 | 457496 | 1.4e-14 |
| open_extra_room_peak | 6000 | 115.20 | 115.20 | 2.33 | 2.67 | 65.11 | 11.12 | 0.83 | 439496 | 1.4e-14 |
| room_turnover_protocol | 12000 | 115.20 | 115.20 | 2.33 | 2.67 | 65.11 | 11.12 | 0.83 | 439496 | 1.4e-14 |
| wait_time_display | 8000 | 115.20 | 115.20 | 0.60 | 4.40 | 75.60 | 12.40 | 1.37 | 444375 | 1.4e-14 |
| best pair | 42000 | 115.20 | 120.20 | 0.00 | 0.00 | 9.20 | 3.40 | 0.00 | 468000 | -2.8e-14 |

"iv cost" is the intervention cost in cents. "op cost cents" is the staff cost metric over the day (it includes the intervention staffing but not room costs). Identity residual is the conservation check (should be about 0).

Reading the table: baseline 65.11 patient-hours waiting and 2.33 walk-outs. **Non-bottleneck intervention (triage nurse): identical to baseline on every outcome**, while still costing 18,000. Adding a clinician alone helps modestly (59.16). Extra room alone, or faster turnover alone: no effect. wait_time_display lowers walk-outs (0.60) but raises waiting (75.60), a genuine trade-off between O1 and O2.

### 7.4 All pairs within the 60,000 budget

| pair | cost | within budget | PWH | LWBS | max waiting |
|---|---|---|---|---|---|
| add_clinician_peak + add_triage_nurse_peak | 54000 | true | 59.16 | 1.34 | 10.25 |
| add_clinician_peak + open_extra_room_peak | 42000 | true | 9.20 | 0.00 | 3.40 |
| add_clinician_peak + room_turnover_protocol | 48000 | true | 16.20 | 0.00 | 3.40 |
| add_clinician_peak + wait_time_display | 44000 | true | 66.48 | 0.12 | 11.28 |
| add_triage_nurse_peak + open_extra_room_peak | 24000 | true | 65.11 | 2.33 | 11.12 |
| add_triage_nurse_peak + room_turnover_protocol | 30000 | true | 65.11 | 2.33 | 11.12 |
| add_triage_nurse_peak + wait_time_display | 26000 | true | 75.60 | 0.60 | 12.40 |
| open_extra_room_peak + room_turnover_protocol | 18000 | true | 65.11 | 2.33 | 11.12 |
| open_extra_room_peak + wait_time_display | 14000 | true | 75.60 | 0.60 | 12.40 |
| room_turnover_protocol + wait_time_display | 20000 | true | 75.60 | 0.60 | 12.40 |

Best pair for O1: **add_clinician_peak + open_extra_room_peak** (cost 42,000): patient-hours waiting 9.20 (vs 65.11 baseline), walk-outs 0.00, max waiting 3.40. Individually they give 59.16 and 65.11: the pair effect is far larger than the sum of single effects, which is the "only pay off together" demonstration.

### 7.5 Best pair, first 5 ticks

| tick | arrivals | triage_load | triage_capacity | triaged | triage_queue | consult_load | consult_capacity | seen | consult_backlog | lwbs | consult_queue | total_waiting | overtime_hours | operating_cost_cents |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 8.000 | 10.000 | 14.000 | 10.000 | 0.000 | 13.000 | 9.600 | 9.600 | 3.400 | 0.000 | 3.400 | 3.400 | 0.000 | 36000.000 |
| 2 | 8.000 | 8.000 | 14.000 | 8.000 | 0.000 | 11.400 | 9.600 | 9.600 | 1.800 | 0.000 | 1.800 | 1.800 | 0.000 | 36000.000 |
| 3 | 8.000 | 8.000 | 14.000 | 8.000 | 0.000 | 9.800 | 9.600 | 9.600 | 0.200 | 0.000 | 0.200 | 0.200 | 0.000 | 36000.000 |
| 4 | 12.800 | 12.800 | 14.000 | 12.800 | 0.000 | 13.000 | 12.500 | 12.500 | 0.500 | 0.000 | 0.500 | 0.500 | 0.000 | 45000.000 |
| 5 | 12.800 | 12.800 | 14.000 | 12.800 | 0.000 | 13.300 | 12.500 | 12.500 | 0.800 | 0.000 | 0.800 | 0.800 | 0.000 | 45000.000 |

### 7.6 Monte Carlo (throwaway script, seed 42, 2,000 draws of the four uncertain parameters)

| scenario | P(max waiting > 15) | mean patient-h waiting | mean walk-outs | median peak waiting | 95th pct peak waiting |
|---|---|---|---|---|---|
| baseline | 32.9% | 84.2 | 6.71 | 12.4 | 25.9 |
| add_triage_nurse_peak | 27.1% | 79.2 | 7.01 | 12.4 | 20.8 |
| best pair | 12.8% | 47.5 | 1.76 | 4.7 | 20.0 |

These are results of fictional equations on invented distributions; they are a synthetic-fixture check that the machinery behaves sensibly, not real use.

## 8. Complete model (JSON, proposed shape)

Notes: expressions are nested objects; `{"literal": n}`, `{"ref": id}`, `{"prev": id}`, `{"op": name, "args": [...]}`. Distributions use `{"kind": "fixed"|"uniform"|"triangular", ...}`. Intervention window is ticks startTick .. startTick+duration-1. Aggregates: `final` | `sum` | `max`. `constraints.bounds` limits the values an intervention may set on a parameter (proposed).

```json
{
  "schemaVersion": "0.1",
  "id": "urgent-care-walk-in-clinic",
  "name": "Fictional walk-in clinic: front-desk and clinician flow (operations only)",
  "timeStep": {
    "unit": "hour",
    "size": 1
  },
  "horizon": 12,
  "variables": [
    {
      "id": "base_arrival_rate",
      "label": "Off-peak walk-in arrival rate",
      "type": "parameter",
      "unit": "patients/h",
      "distribution": {
        "kind": "triangular",
        "min": 6.5,
        "mode": 8,
        "max": 10.5
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: invented; uncertain"
    },
    {
      "id": "peak_multiplier",
      "label": "Midday peak multiplier",
      "type": "parameter",
      "unit": "dimensionless",
      "distribution": {
        "kind": "uniform",
        "min": 1.3,
        "max": 1.9
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: invented; uncertain"
    },
    {
      "id": "peak_start",
      "label": "First peak tick (11:00-12:00)",
      "type": "parameter",
      "unit": "tick",
      "distribution": {
        "kind": "fixed",
        "value": 4
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: invented schedule"
    },
    {
      "id": "peak_end",
      "label": "Last peak tick (14:00-15:00)",
      "type": "parameter",
      "unit": "tick",
      "distribution": {
        "kind": "fixed",
        "value": 7
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: invented schedule"
    },
    {
      "id": "close_tick",
      "label": "Closing tick (last hour of day)",
      "type": "parameter",
      "unit": "tick",
      "distribution": {
        "kind": "fixed",
        "value": 12
      },
      "assumption": "Equals horizon; day is 08:00-20:00 by construction"
    },
    {
      "id": "triage_staff",
      "label": "Triage/registration nurses on duty",
      "type": "parameter",
      "unit": "staff",
      "distribution": {
        "kind": "fixed",
        "value": 2
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION"
    },
    {
      "id": "triage_rate",
      "label": "Triage throughput per nurse",
      "type": "parameter",
      "unit": "patients/staff-h",
      "distribution": {
        "kind": "fixed",
        "value": 7
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION"
    },
    {
      "id": "clinicians",
      "label": "Clinicians on duty",
      "type": "parameter",
      "unit": "staff",
      "distribution": {
        "kind": "fixed",
        "value": 3
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION"
    },
    {
      "id": "consult_rate",
      "label": "Consultation throughput per clinician",
      "type": "parameter",
      "unit": "patients/staff-h",
      "distribution": {
        "kind": "triangular",
        "min": 2.8,
        "mode": 3.2,
        "max": 3.6
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: invented; uncertain"
    },
    {
      "id": "rooms",
      "label": "Open exam rooms",
      "type": "parameter",
      "unit": "rooms",
      "distribution": {
        "kind": "fixed",
        "value": 4
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION"
    },
    {
      "id": "room_rate",
      "label": "Patients one room can host per hour",
      "type": "parameter",
      "unit": "patients/room-h",
      "distribution": {
        "kind": "fixed",
        "value": 2.5
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION"
    },
    {
      "id": "renege_tolerance",
      "label": "Waiting-room size above which patients start leaving",
      "type": "parameter",
      "unit": "patients",
      "distribution": {
        "kind": "fixed",
        "value": 8
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION"
    },
    {
      "id": "renege_rate",
      "label": "Share of the excess over tolerance that leaves each hour",
      "type": "parameter",
      "unit": "1/tick",
      "distribution": {
        "kind": "uniform",
        "min": 0.15,
        "max": 0.45
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: invented; uncertain"
    },
    {
      "id": "clinician_wage_cents",
      "label": "Clinician cost",
      "type": "parameter",
      "unit": "cents/staff-h",
      "distribution": {
        "kind": "fixed",
        "value": 9000
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: invented, not a real wage"
    },
    {
      "id": "nurse_wage_cents",
      "label": "Triage nurse cost",
      "type": "parameter",
      "unit": "cents/staff-h",
      "distribution": {
        "kind": "fixed",
        "value": 4500
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: invented, not a real wage"
    },
    {
      "id": "tick",
      "label": "Hour counter",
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
            "literal": 1
          }
        ]
      },
      "assumption": "Counter so time-of-day rules can be written with conditionals"
    },
    {
      "id": "triage_queue",
      "label": "Patients waiting for triage (end of tick)",
      "type": "state",
      "unit": "patients",
      "initial": 2,
      "expression": {
        "op": "sub",
        "args": [
          {
            "ref": "triage_load"
          },
          {
            "ref": "triaged"
          }
        ]
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: 2 patients waiting at opening"
    },
    {
      "id": "consult_queue",
      "label": "Patients waiting for a clinician (end of tick)",
      "type": "state",
      "unit": "patients",
      "initial": 3,
      "expression": {
        "op": "sub",
        "args": [
          {
            "ref": "consult_backlog"
          },
          {
            "ref": "lwbs"
          }
        ]
      },
      "assumption": "ILLUSTRATIVE ASSUMPTION: 3 patients waiting at opening"
    },
    {
      "id": "arrivals",
      "label": "Walk-in arrivals",
      "type": "derived",
      "unit": "patients/tick",
      "expression": {
        "op": "mul",
        "args": [
          {
            "ref": "base_arrival_rate"
          },
          {
            "op": "add",
            "args": [
              {
                "literal": 1
              },
              {
                "op": "mul",
                "args": [
                  {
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
                            "literal": 1
                          },
                          {
                            "literal": 0
                          }
                        ]
                      },
                      {
                        "literal": 0
                      }
                    ]
                  },
                  {
                    "op": "sub",
                    "args": [
                      {
                        "ref": "peak_multiplier"
                      },
                      {
                        "literal": 1
                      }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      },
      "assumption": "Peak pattern built from tick counter"
    },
    {
      "id": "triage_load",
      "label": "Patients needing triage",
      "type": "derived",
      "unit": "patients",
      "expression": {
        "op": "add",
        "args": [
          {
            "prev": "triage_queue"
          },
          {
            "ref": "arrivals"
          }
        ]
      },
      "assumption": "Canonical queue pattern"
    },
    {
      "id": "triage_capacity",
      "label": "Triage capacity",
      "type": "derived",
      "unit": "patients/tick",
      "expression": {
        "op": "mul",
        "args": [
          {
            "ref": "triage_staff"
          },
          {
            "ref": "triage_rate"
          }
        ]
      },
      "assumption": "Staff x rate"
    },
    {
      "id": "triaged",
      "label": "Patients triaged",
      "type": "derived",
      "unit": "patients/tick",
      "expression": {
        "op": "min",
        "args": [
          {
            "ref": "triage_load"
          },
          {
            "ref": "triage_capacity"
          }
        ]
      },
      "assumption": "Canonical queue pattern"
    },
    {
      "id": "consult_load",
      "label": "Patients needing a clinician",
      "type": "derived",
      "unit": "patients",
      "expression": {
        "op": "add",
        "args": [
          {
            "prev": "consult_queue"
          },
          {
            "ref": "triaged"
          }
        ]
      },
      "assumption": "Canonical queue pattern"
    },
    {
      "id": "consult_capacity",
      "label": "Consultation capacity",
      "type": "derived",
      "unit": "patients/tick",
      "expression": {
        "op": "min",
        "args": [
          {
            "op": "mul",
            "args": [
              {
                "ref": "clinicians"
              },
              {
                "ref": "consult_rate"
              }
            ]
          },
          {
            "op": "mul",
            "args": [
              {
                "ref": "rooms"
              },
              {
                "ref": "room_rate"
              }
            ]
          }
        ]
      },
      "assumption": "Limited by clinicians or rooms, whichever is smaller"
    },
    {
      "id": "seen",
      "label": "Patients seen by a clinician",
      "type": "derived",
      "unit": "patients/tick",
      "expression": {
        "op": "min",
        "args": [
          {
            "ref": "consult_load"
          },
          {
            "ref": "consult_capacity"
          }
        ]
      },
      "assumption": "Canonical queue pattern"
    },
    {
      "id": "consult_backlog",
      "label": "Waiting-room backlog before anyone leaves",
      "type": "derived",
      "unit": "patients",
      "expression": {
        "op": "sub",
        "args": [
          {
            "ref": "consult_load"
          },
          {
            "ref": "seen"
          }
        ]
      },
      "assumption": "Intermediate value"
    },
    {
      "id": "lwbs",
      "label": "Patients leaving without being seen",
      "type": "derived",
      "unit": "patients/tick",
      "expression": {
        "op": "mul",
        "args": [
          {
            "ref": "renege_rate"
          },
          {
            "op": "max",
            "args": [
              {
                "literal": 0
              },
              {
                "op": "sub",
                "args": [
                  {
                    "ref": "consult_backlog"
                  },
                  {
                    "ref": "renege_tolerance"
                  }
                ]
              }
            ]
          }
        ]
      },
      "assumption": "Operational reneging rule; balancing feedback via prev(consult_queue)"
    },
    {
      "id": "total_waiting",
      "label": "Total patients waiting (person-hours waiting per 1-hour tick)",
      "type": "derived",
      "unit": "patients (= patient-h per tick)",
      "expression": {
        "op": "add",
        "args": [
          {
            "ref": "triage_queue"
          },
          {
            "ref": "consult_queue"
          }
        ]
      },
      "assumption": "Tick length is 1 h, so patients waiting at end of tick = patient-hours of waiting in that tick (end-of-tick approximation)"
    },
    {
      "id": "overtime_hours",
      "label": "Closing overtime clinician-hours",
      "type": "derived",
      "unit": "staff-h/tick",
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
                "ref": "close_tick"
              }
            ]
          },
          {
            "op": "div",
            "args": [
              {
                "ref": "consult_queue"
              },
              {
                "ref": "consult_rate"
              }
            ]
          },
          {
            "literal": 0
          }
        ]
      },
      "assumption": "Hours one clinician team needs to clear the remaining waiting room at closing; paid at plain wage (no premium)"
    },
    {
      "id": "operating_cost_cents",
      "label": "Staff cost incl. overtime",
      "type": "derived",
      "unit": "cents/tick",
      "expression": {
        "op": "add",
        "args": [
          {
            "op": "add",
            "args": [
              {
                "op": "mul",
                "args": [
                  {
                    "ref": "clinicians"
                  },
                  {
                    "ref": "clinician_wage_cents"
                  }
                ]
              },
              {
                "op": "mul",
                "args": [
                  {
                    "ref": "triage_staff"
                  },
                  {
                    "ref": "nurse_wage_cents"
                  }
                ]
              }
            ]
          },
          {
            "op": "mul",
            "args": [
              {
                "ref": "overtime_hours"
              },
              {
                "ref": "clinician_wage_cents"
              }
            ]
          }
        ]
      },
      "assumption": "Room running costs excluded"
    }
  ],
  "interventions": [
    {
      "id": "add_clinician_peak",
      "label": "Add one clinician for the 4 peak hours",
      "target": "clinicians",
      "value": 4,
      "costCents": 36000,
      "startTick": 4,
      "duration": 4
    },
    {
      "id": "add_triage_nurse_peak",
      "label": "Add one triage nurse for the 4 peak hours",
      "target": "triage_staff",
      "value": 3,
      "costCents": 18000,
      "startTick": 4,
      "duration": 4
    },
    {
      "id": "open_extra_room_peak",
      "label": "Open a fifth exam room for the 4 peak hours",
      "target": "rooms",
      "value": 5,
      "costCents": 6000,
      "startTick": 4,
      "duration": 4
    },
    {
      "id": "room_turnover_protocol",
      "label": "Faster room turnover (2.5 to 3.0 patients/room-h) all day",
      "target": "room_rate",
      "value": 3,
      "costCents": 12000,
      "startTick": 1,
      "duration": 12
    },
    {
      "id": "wait_time_display",
      "label": "Show wait estimates (leaving tolerance 8 to 11 patients) all day",
      "target": "renege_tolerance",
      "value": 11,
      "costCents": 8000,
      "startTick": 1,
      "duration": 12
    }
  ],
  "objectives": [
    {
      "id": "obj_person_hours_waiting",
      "label": "Total patient-hours waiting",
      "variable": "total_waiting",
      "aggregate": "sum",
      "direction": "minimize"
    },
    {
      "id": "obj_left_without_being_seen",
      "label": "Patients leaving without being seen",
      "variable": "lwbs",
      "aggregate": "sum",
      "direction": "minimize"
    },
    {
      "id": "obj_peak_waiting",
      "label": "Peak number waiting (threshold question)",
      "variable": "total_waiting",
      "aggregate": "max",
      "direction": "minimize"
    }
  ],
  "constraints": {
    "budgetCents": 60000,
    "bounds": [
      {
        "parameter": "clinicians",
        "min": 1,
        "max": 6
      },
      {
        "parameter": "triage_staff",
        "min": 1,
        "max": 5
      },
      {
        "parameter": "rooms",
        "min": 1,
        "max": 8
      }
    ]
  }
}
```

## 9. Limitations

- Fictional and illustrative: every rate, wage, cost and distribution is invented; nothing is calibrated.
- Deterministic fluid approximation of a queue: fractional patients (for example 3.4 waiting) are a modelling approximation, and within-hour timing is ignored (no arrival-service interleaving; waiting counted at end of tick).
- Reneging is a simple proportional rule on the excess over a tolerance, with no differences between patients and no return behaviour.
- No clinical content: patients are identical; no acuity, outcome or safety claim. Not a staffing recommendation.
- Staffing is treated as constant per tick (no breaks, shift changes or absences); room running costs and overtime premium are omitted.
- Intervention cost and operating_cost_cents overlap by design for staffing (same money seen twice); do not add them together.
- Graph edges are model equations, not proven causal effects.

### DSL gaps found

1. **No logical and/or:** the peak window needed nested `if` (works, but verbose). A `and`/`or` or a `between(x, lo, hi)` comparison would be clearer; not blocking.
2. **Time-varying parameters must be encoded with a tick counter and conditionals;** interventions with startTick/duration cover step changes, which is enough here.
3. **No end-of-horizon-only output:** closing overtime had to be written as `if(eq(tick, close_tick), ...)` with a `close_tick` parameter that must be kept equal to the horizon by hand. A built-in `horizon` constant or `isLastTick` would remove that.
4. **Conservation-identity testing needs sums of several variables** (sum aggregates are available, but a "derived metric over the horizon" combining them is not): the identity must be checked in test code, not in the model.
5. **Integer cents vs fractional flows:** fluid staffing cost like overtime_hours x wage is fractional; the model needs a stated rule (round at reporting) since interventions use integer cents.
No DSL gap blocked the model.

### Open questions for the engine owner

- Q1: does `ref(state)` return the state's end-of-tick (just-computed) value? This model assumes yes (total_waiting and overtime_hours use ref of states). If not, replace with the explicit differences in the state expressions.
- Q2: are `if` conditions booleans or numeric 0/1; and is `eq` on floats exact? Here eq compares two integer-valued ticks.
- Q3: are `bounds` in constraints on parameters (as proposed here) or on variables?
- Q4: at 30 variables the model exceeds the 15-25 target; merge candidates are triage_capacity, consult_backlog and peak_end/peak_start if the size limit matters.

## 10. References

Only sources actually opened in this session are marked VERIFIED. I opened each page and read its summary and metadata; I did not read the full texts.

1. [VERIFIED - opened 2026-12-04] Laskowski M, McLeod RD, Friesen MR, Podaima BW, Alfa AS. "Models of Emergency Departments for Reducing Patient Waiting Times." PLoS ONE 4(7): e6127, 2009. https://pmc.ncbi.nlm.nih.gov/articles/PMC2700281/ (DOI 10.1371/journal.pone.0006127). Classification: primary scientific source. Supports: queueing models and agent-based models are used to study patient access and flow through emergency departments, and their comparative strengths and limitations. Used here only as general background for modelling patient flow with queues; it does not validate any number in this model.
2. [VERIFIED - opened 2026-12-04] Wiler JL, Griffey RT, Olsen T. "Review of modeling approaches for emergency department patient flow and crowding research." Academic Emergency Medicine 18(12): 1371-1379, 2011. https://profiles.wustl.edu/en/publications/review-of-modeling-approaches-for-emergency-department-patient-fl/ (DOI 10.1111/j.1553-2712.2011.01135.x). Classification: primary scientific source (review article; the page opened is a university profile record with abstract). Supports: review of modelling approaches for patient flow and crowding (formula-based, regression, time-series, queueing-theory and discrete-event simulation), with their assumptions and limitations.
3. [UNVERIFIED - from memory] Standard queueing-theory fact that a deterministic "fluid" model tracks backlog as inflow minus service capacity, and that the long-run bottleneck is the stage with the least capacity (textbook material, for example in operations-management texts); no specific page opened.
4. [UNVERIFIED - from memory] The idea that customers abandoning a queue (reneging/balking) is a standard queueing feature; no specific page opened.

No statistic from any reference is used in this document; all numbers are invented.
