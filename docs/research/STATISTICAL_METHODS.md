# Statistical methods specification (P0 core, P1 sensitivity)

Status: normative for `src/core` RNG, sampling, Monte Carlo, quantile and threshold-probability code.
Author role: AI-simulated statistician / uncertainty specialist (not a human credential). Date: 2026-12-04.

Verification statement. Every number marked **[RUN]** below was produced by throwaway Node scripts
(Node, `Math.imul`, IEEE-754 doubles) kept in the author's scratch folder (`ref.js`, `run.js`, `mc.js`, `kat.js`,
`ks.js`, `alt.js`). The quantile example was additionally cross-checked with `numpy.quantile` (default `linear`).
Hand arithmetic is shown where it is feasible. Numbers are synthetic-fixture results (the code does not break);
none comes from real use. A two-implementation bit-identity check has NOT been done (only one implementation
exists); the acceptance criteria in each section make that check possible.

---

## 0. Decisions in one table

| Topic | Decision |
|---|---|
| Randomness | Counter-based (stateless) keyed draws: `u = fmix32(...)(seed, run, streamId, tick) / 2^32`. No sequential generator state. Not cryptographic. `Math.random` forbidden in `src/core`. |
| Primitive | murmur3 32-bit finalizer `fmix32` (a bijection on uint32), chained over the key parts. See 1.2 for why this replaced a mulberry32-based design. |
| Stream id | `fnv1a32(UTF-8 bytes of variable id)`, never the array position. |
| Sampling default | `resample: "run"` (one draw per parameter per run, constant over ticks). `"tick"` is opt-in. |
| Distributions | `fixed`, `uniform(min,max)`, `triangular(min,mode,max)`, inverse-CDF with one `u`. |
| Quantiles | Hyndman and Fan type 7 (linear interpolation), evaluated with exact integer arithmetic. |
| Spread wording | "Simulated 5th-95th percentile range under the model's assumptions". Never "confidence interval", never "prediction". |
| Breach probability | `k / N_valid` with optional Wilson 95% interval for the Monte Carlo error of that frequency only. |
| Baseline vs intervention | Common random numbers by construction of the keying; paired-difference estimator. |
| Sensitivity (P1) | One-at-a-time (OAT) +/- delta, tornado + normalized elasticity. Local, not global. |

---

## 1. Seeded pseudo-random numbers

### 1.1 Definition

Inputs are unsigned 32-bit integers: `seed` (user-visible, integer 0..4294967295), `run` (0-based run index),
`streamId` (32-bit id of a variable, section 1.3), `tick` (1..H for per-tick draws, **0** for per-run draws).
Output: `u32 = drawU32(seed, run, streamId, tick)` and `u = u32 / 4294967296`, so `u` is in `[0, 1)`; the largest
value is 4294967295/2^32 = 0.9999999997671694. The result is a pure function of its four inputs. Nothing is
carried between calls, so evaluation order, chunk size, cancellation and the presence of other variables cannot
change a draw.

Not cryptographic. It is a statistical-quality hash for simulation. It must not be used for secrets, tokens or
anything adversarial.

### 1.2 Why this primitive (honest account of an abandoned first design)

The first design chained mulberry32's output function (a popular 32-bit generator; sources: section References)
as the key mixer. A measurement **[RUN]** showed it is unsuitable as a chained keyed hash: among 100,000 keyed
draws (1000 runs x 100 ticks, one variable) it produced **23,800 duplicate 32-bit keys** where a bijective mixer
is expected to produce about 1.2 (birthday bound 1e5^2 / 2 / 2^32). The cause is that mulberry32's output step is
not a bijection (its author states it is not equidistributed and cannot produce about a third of all uint32
values), and chaining four such steps compounds the loss. Its two-sided KS test statistic over 200,000 `u` values
(D = 0.00311) also marginally exceeded the 5% critical value (0.00304).

`fmix32` (murmur3 finalizer) is a bijection on uint32, so for fixed other inputs different `run`, `streamId` or
`tick` always give different keys. Same measurements with the final design **[RUN]**: 0 duplicates in 100,000
keyed draws; KS D = 0.00146 over 200,000 draws (5% critical 0.00304); mean 0.4995, variance 0.0835
(expected 0.5 and 0.08333); correlation between the `demand` and `capacity` streams over the same 200,000 runs:
0.0005. These are sanity checks of a 32-bit hash, not a full battery such as TestU01 or PractRand (not run).

If a future need arises for sequential streams, use sfc32 or xoshiro128** (Vigna) seeded with `fmix32` outputs;
that is out of scope for P0 because no feature needs sequential draws.

### 1.3 Normative reference code

Do not change a constant, an operation or the order of operations: that would change every seeded result
(treat it as a breaking, versioned change; see 1.6).

```js
function fmix32(h) {                       // murmur3 finalizer: bijection on uint32
  h ^= h >>> 16; h = Math.imul(h, 0x85EBCA6B);
  h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35);
  h ^= h >>> 16; return h >>> 0;
}
function fnv1a32(str) {                    // FNV-1a over UTF-8 bytes -> stream id
  let h = 0x811C9DC5;
  for (const b of new TextEncoder().encode(str)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function drawU32(seed, run, streamId, tick) {   // all args uint32
  let k = fmix32((seed ^ 0x9E3779B9) >>> 0);
  k = fmix32((k ^ run) >>> 0);
  k = fmix32((k ^ streamId) >>> 0);
  return fmix32((k ^ tick) >>> 0);
}
const toUnit = (x) => x / 4294967296;      // exact: division by a power of two
```

Rules: `x >>> 0` after every XOR/imul result (JS bitwise operators yield signed int32); `Math.imul` for every 32-bit
multiply, never `*`; integers only.

### 1.4 Seed and index validation

`seed` must be an integer in [0, 2^32-1] (reject otherwise, never silently truncate or coerce a float); `run` is in
[0, N-1]; `tick` in [0, H] with H bounded by the engine; `streamId` is computed, not user supplied. The UI shows the
seed; a "random seed" button may draw one with `crypto.getRandomValues` once and display the result. Never use it
for the draws themselves.

Variable-id collisions: at model validation, compute `fnv1a32(id)` for all random parameters of a model and
reject the model if two distinct ids collide (probability about n^2/2^33, negligible but must be an error, not a
silent correlation).

### 1.5 Known-answer test vectors **[RUN]**

`fmix32` (note: fmix32(1) = 1364076727 equals the commonly quoted murmur3 value 0x514E28B7 [UNVERIFIED - from memory]):

| x | fmix32(x) |
|---|---|
| 0 | 0 |
| 1 | 1364076727 |
| 3735928559 (0xDEADBEEF) | 233162409 |
| 4294967295 | 2180083513 |

`fnv1a32`: "demand" -> 2479221182; "capacity" -> 1780010889; "a" -> 3826002220.

`drawU32(seed, run, fnv1a32("demand"), tick = 0)` for runs 0..4 (u in parentheses, 10 decimals):

| seed | run 0 | run 1 | run 2 | run 3 | run 4 |
|---|---|---|---|---|---|
| 0 | 3121054510 (0.7266771304) | 2017174268 (0.4696599832) | 3447239410 (0.8026229707) | 3588127428 (0.8354260186) | 2684730913 (0.6250876265) |
| 42 | 1947575451 (0.4534552458) | 2080199671 (0.4843342283) | 344190911 (0.0801381913) | 4017179028 (0.9353223788) | 1055688893 (0.2457967245) |
| 123456789 | 25550166 (0.0059488616) | 508832561 (0.1184718127) | 3107877193 (0.7236090472) | 3888059163 (0.9052593175) | 2901123148 (0.6754703699) |

Per-tick: seed 42, run 0, "demand", ticks 1,2,3 -> 4171292347, 1264100193, 3452470608.
Different stream: seed 42, "capacity", tick 0, runs 0,1,2 -> 3913055953, 2890895221, 2893441784.

### 1.6 Acceptance criteria (RNG)

1. All vectors in 1.5 reproduce exactly (unit test with literals; a mismatch is a failing test, never an update of
   the literal without an ADR and a `rngVersion` bump).
2. `drawU32` is pure: calling it twice, in any order, gives identical results; no module-level mutable state.
3. 0 <= u < 1 for 1e5 random keys; `u` is never exactly 1.
4. The result envelope stores `rngVersion: "fmix32-chain-v1"`, so a future change is detectable.
5. Source scan: no `Math.random`, `Date.now`, `crypto` under `src/core`.
6. Statistical smoke (fast-check or fixed-seed test, not a proof): 1e5 draws have mean within 0.005 of 0.5 and
   KS D < 1.36/sqrt(n).

Limitation: 32-bit keys and a 32-bit output give `u` resolution of 2^-32 (about 2.3e-10); irrelevant for
N <= 1000 runs but a reason not to use this for tail probabilities below about 1e-6.

---

## 2. Sampling design and stream addressing

### 2.1 Per-run versus per-tick

| | `resample: "run"` | `resample: "tick"` |
|---|---|---|
| Meaning | One draw per run, held for all ticks (uncertainty about an unknown constant, e.g. true per-instance capacity) | New independent draw every tick (noise, e.g. demand each tick) |
| Key | `tick = 0` | `tick = t`, t = 1..H |
| Draws per run | 1 | H |
| Spread of cumulative outputs | large (perfectly correlated over time) | smaller (averages out over ticks) |

Schema: optional field on a non-fixed distribution, `resample: "run" | "tick"`, default **`"run"`** for P0.
Rationale: parameters are fixed-in-time quantities by definition; the default must not silently average noise away.
`resample` on `fixed` is rejected as meaningless (or ignored with a warning; choose reject). Per-tick draws are
independent across ticks; no autocorrelation model exists in P0 and the UI must say so ("independent each tick,
no persistence"). Because the engine lets parameters be referenced as current values, a per-tick parameter simply
takes the tick's value at step t.

### 2.2 Keyed addressing and common random numbers

The draw for (run r, variable p, tick t) is `drawU32(seed, r, fnv1a32(p.id), t)`. Consequently:

- It does not depend on evaluation order (stateless).
- It does not depend on which other parameters exist (key has only p's own id).
- It does not depend on which intervention is active, or on whether the scenario is baseline or intervention.
- Chunking, worker splitting and cancel/resume do not matter: run r always uses index r.
- Renaming a variable id intentionally changes its stream (ids are stable by contract). Inserting a variable never
  shifts another's stream (unlike a shared sequential stream, which would).

The draw is made lazily, but only for random parameters that are not overridden (2.3). Skipping a draw never
shifts anything, because there is no shared state.

### 2.3 Interventions that override a random parameter

An intervention assigns a fixed value to a parameter. That parameter's draw is replaced by the override (its stream
is simply not read). All other streams are untouched, so for every non-overridden random parameter baseline and
intervention see identical samples in run r (this is what makes CRN valid, section 5). A model whose baseline
parameter has a distribution and whose intervention overrides it produces a result in which that parameter has
zero spread in the intervention scenario; the UI should state this ("overridden to a fixed value").

### 2.4 Acceptance criteria (sampling design)

1. Draw for (r, p, t) is identical with and without an extra unrelated random parameter in the model.
2. Draw is identical in baseline and intervention for all non-overridden parameters.
3. `resample: "run"` yields the same sample at every tick of a run; `"tick"` yields H values that are not all equal
   (for a non-degenerate distribution) and are reproducible.
4. Sharding runs across chunks of any sizes (1, 7, N) or workers gives bit-identical per-run values.

---

## 3. Distributions

Variables: `u` in [0,1) from section 1; parameters in the parameter's unit; support `[lo, hi]`.

### 3.1 Validation rules (reject with a typed error naming the variable)

- All numbers finite (no NaN, +-Infinity, no strings).
- `fixed(v)`: v finite and within the variable's declared bounds if any.
- `uniform(min,max)`: min <= max. `min < max` is the normal case; `min == max` is a documented degenerate
  case returning `min` (constant) with a warning `DEGENERATE_DISTRIBUTION`.
- `triangular(min,mode,max)`: min <= mode <= max. `min == max` (hence mode too) is degenerate: returns `min`, warning.
  `mode == min` or `mode == max` is valid (right/left-skewed edge cases) and is not a warning.
- Support must lie inside the variable's `bounds` (if any). Never clamp a sample to the bounds silently: a
  support outside the bounds is a model error.
- Parameter-dependent distribution arguments are out of scope for P0 (arguments are literals).

### 3.2 Uniform

CDF F(x) = (x - a)/(b - a). Inverse: `x = a + u * (b - a)`. Final guard `min(max(x, a), b)` (floating-point
rounding cannot leave the support). Mean (a+b)/2; variance (b-a)^2 / 12.

### 3.3 Triangular(a, c, b) with a <= c <= b

F_c = (c - a)/(b - a). Inverse CDF:

- if `u < F_c`: `x = a + sqrt(u * (b - a) * (c - a))`
- else: `x = b - sqrt((1 - u) * (b - a) * (b - c))`

Evaluate multiplications left to right exactly as written: `((u*(b-a))*(c-a))` and `(((1-u)*(b-a))*(b-c))`.
`Math.sqrt` is correctly rounded in IEEE-754, so the result is bit-reproducible across engines. Final clamp to
[a, b]. Degenerate cases: a == b returns a (before computing F_c, avoiding 0/0). c == a gives F_c = 0, so every
u >= 0 takes the second branch (x = b - sqrt((1-u)(b-a)^2)). c == b gives F_c = 1, so every u < 1 takes the first
branch (x = a + sqrt(u(b-a)^2)). Mean (a+b+c)/3; variance (a^2+b^2+c^2-ab-ac-bc)/18.

### 3.4 Worked mapping **[RUN]**, each hand-checkable

triangular(6, 10, 14): F_c = 0.5, b-a = 8, c-a = 4.

| u | branch | hand | result |
|---|---|---|---|
| 0 | 1 | 6 + sqrt(0) | 6 |
| 0.125 | 1 | 6 + sqrt(0.125*8*4 = 4) = 6 + 2 | 8 |
| 0.5 | 2 | 14 - sqrt(0.5*8*4 = 16) = 14 - 4 | 10 |
| 0.875 | 2 | 14 - sqrt(0.125*8*4 = 4) | 12 |
| 0.999999 | 2 | 14 - sqrt(1e-6*32) | 13.994343145750426 |

triangular(2, 3, 10): F_c = 1/8 = 0.125; u = 0.125 takes branch 2: 10 - sqrt(0.875*8*7 = 49) = 3 (= mode, continuous at F_c); u = 0.5 -> 4.708497377870819.
triangular(0, 0, 10): u = 0 -> 0; u = 0.5 -> 10 - sqrt(0.5*100) = 2.9289321881345245; u = 0.99 -> 9.
triangular(0, 10, 10): u = 0 -> 0; u = 0.5 -> sqrt(50) = 7.0710678118654755; u = 0.99 -> 9.9498743710662.
triangular(5, 5, 5), u = 0.3 -> 5. uniform(4, 8): u = 0, 0.25, 0.5, 0.999 -> 4, 5, 6, 7.996.

### 3.5 Integer-valued quantities

Do not round silently. If a quantity is integer-valued (instances, tickets), the schema should carry an explicit
`discretize: "none" | "round" | "floor"` (P1; default `"none"`), because rounding changes the mean (floor biases
down by 0.5), shifts quantiles and creates ties that make p05 = p50 artefacts. When used, the rounded value is
what enters the equations, and the raw `u` and unrounded sample stay in the diagnostics. Rounding must use a
fixed rule (`Math.floor(x + 0.5)` for "round", never `toFixed`).

### 3.6 Acceptance criteria (distributions)

1. Every worked mapping in 3.4 reproduces (exact where exact above, else `toBeCloseTo(..., 12)`).
2. For u over a dense grid and for 1e5 keyed draws: lo <= x <= hi, finite.
3. Monotone: u1 < u2 implies x1 <= x2.
4. Degenerate and edge cases return the stated values with no NaN.
5. Continuity at u = F_c: result within 1e-12 of c.
6. Invalid inputs (NaN, min > max, mode outside [min,max], support outside bounds) are rejected with typed errors.
7. For large N (>= 10,000 keyed draws) the sample mean is within 4 * sqrt(variance / N) of the theoretical mean; see
   section 10. (Observed **[RUN]**, N = 1000 from seed 42, triangular(6,10,14): mean 10.0954 vs 10,
   i.e. 1.85 standard errors; sample variance 2.679 vs 2.667.)

---

## 4. Monte Carlo uncertainty propagation

### 4.1 Algorithm

Let N in [100, 1000], scenarios S = {baseline, interventions...}, M = list of metrics (a metric is a function of one
run's time series, e.g. final backlog, cumulative backlog-ticks, peak backlog).

```
function runStudy(model, seed, N, scenarios, metrics, chunkSize):
  results[s][m] = new Float64Array(N)        // indexed by run, never by completion order
  diag[s] = list of {run, code}              // diagnosed runs
  for start in 0, chunkSize, 2*chunkSize, ... < N:        // chunks; checkpoint cancel between chunks
    for r in start .. min(start+chunkSize, N)-1:
      for s in scenarios:                    // same r for every scenario => CRN
        params = sampleParams(model, s, seed, r)         // section 2, keyed, order independent
        series = simulate(model, params, s)              // deterministic engine
        if series has non-finite value or engine error: diag[s].push({r, code}); results[s][m][r] = NaN
        else results[s][m][r] = metric_m(series)
  // aggregation happens once, after the loop, in run order r = 0..N-1:
  for s, m: summarize(results[s][m])         // section 4.2
```

Cancellation: checked only between chunks; a cancelled study returns no partial statistics (or clearly labelled
partial with its N_done), and starting again with the same inputs yields results identical to an uninterrupted
study, because per-run values depend only on (seed, r). Chunk size is an implementation detail and must not appear
in the result.

### 4.2 Outputs per (scenario, metric)

Valid values `x_1..x_n` are those in run order with non-finite/diagnosed runs removed (n = N_valid; also report
`N_requested = N`, `N_excluded = N - n`, and per-code counts).

- mean: `xbar = (x_1 + ... + x_n) / n`, summed left to right in run order in plain doubles (no Kahan, no
  pairwise, no reordering; fixed order is what makes it bit-identical between chunked and unchunked runs).
- sample variance (two-pass): `s^2 = sum (x_i - xbar)^2 / (n - 1)` for n >= 2, same order; `sd = sqrt(s^2)`.
  (Welford is also deterministic, but pick one; this spec picks two-pass.)
- Monte Carlo standard error of the mean: `se = sd / sqrt(n)`.
- p05, p50, p95: section 6. min, max.
- breach probability: section 7.

### 4.3 What N = 100 .. 1000 buys and does not buy

- Standard error of the mean falls as 1/sqrt(N): N = 100 -> 0.1 sigma; N = 1000 -> 0.032 sigma. Going from
  100 to 1000 runs buys only a factor 3.16.
- An estimated probability p has standard error sqrt(p(1-p)/N) **[RUN arithmetic]**: p = 0.3: 0.0458 (N=100),
  0.0145 (N=1000); p = 0.05: 0.0218 (N=100), 0.0069 (N=1000). So at N = 100, an estimate of 5% is indistinguishable
  from 0% or 10%.
- Tail quantiles are noisier than the mean. Measured **[RUN]** on the baseline of the 4.4 model (capacity 10, final backlog; script `mc.js`): the p95 estimate varied across 300 different seeds with standard deviation
  0.787 at N = 100 and 0.276 at N = 1000 (mean about 8.04 and 8.15). Seed changes p95 by up to about +-1.6 (2 sd)
  at N = 100. Report p95 with that in mind; do not over-quote digits.
- It does not reduce model uncertainty (wrong structure, wrong distribution parameters), does not make rare events
  (< 1/N) measurable (with N = 1000 and no breach in any run, the 95% upper bound is about 0.4%, see Wilson in 7.3
  and the "rule of three" 3/N [UNVERIFIED - from memory]), and does not validate the model.
- Different seeds give different but equally valid answers. The seed is part of the result, never a "tuning knob".

### 4.4 Worked example (N = 10, seed 42) **[RUN]**

Model: queue with demand ~ triangular(6, 10, 14), `resample: "run"`, stream "demand"; capacity 10 (baseline) or 11
(intervention, an override of a fixed parameter); initial backlog 0; H = 3; metric = backlog at end of tick 3.
For a constant demand d and capacity c: backlog_3 = max(0, 3(d - c)) (hand check: d = 12.56, c = 10 gives 7.68).

| run | u | demand | baseline backlog | intervention backlog | difference |
|---|---|---|---|---|---|
| 0 | 0.453455 | 9.809274 | 0 | 0 | 0 |
| 1 | 0.484334 | 9.936838 | 0 | 0 | 0 |
| 2 | 0.080138 | 7.601381 | 0 | 0 | 0 |
| 3 | 0.935322 | 12.561360 | 7.684081 | 4.684081 | -3 |
| 4 | 0.245797 | 8.804549 | 0 | 0 | 0 |
| 5 | 0.936160 | 12.570707 | 7.712121 | 4.712121 | -3 |
| 6 | 0.333420 | 9.266410 | 0 | 0 | 0 |
| 7 | 0.118481 | 7.947151 | 0 | 0 | 0 |
| 8 | 0.111977 | 7.892954 | 0 | 0 | 0 |
| 9 | 0.244169 | 8.795245 | 0 | 0 | 0 |

Baseline: mean 1.5396, sd 3.2458, p05 = 0, p50 = 0, p95 = 7.6995 (type 7: sorted tail 7.684081, 7.712121; h = 8.55,
7.684081 + 0.55 * 0.02804 = 7.699503). Intervention: mean 0.9396, sd 1.9809, p95 = 4.6995. Breaches of "backlog >= 6":
baseline 2/10, intervention 0/10. Note how N = 10 yields a p05 = p50 = 0 spike: that is a property of the model
(most runs clear the queue) and the metric, not a bug; at N = 1000 (seed 42) the baseline gives p05/p50/p95 =
0 / 0.2745 / 8.3542, mean 2.1423, sd 2.9375.

### 4.5 Acceptance criteria (Monte Carlo)

1. Same (model fingerprint, seed, N, scenarios) gives byte-identical serialized results.
2. Chunk sizes 1, 7, 100, N and a mid-way cancel + restart all give byte-identical results.
3. `se == sd / sqrt(n)` exactly for the stored values; for a fixed-distribution model, sd = 0, se = 0, p05 = p50 = p95 = mean.
4. Excluded runs are counted and reported; `N_valid + N_excluded == N`.
5. N outside [100, 1000] (or non-integer) is rejected.

---

## 5. Common random numbers (CRN)

### 5.1 Definition and why it works

For baseline metric X_r and intervention metric Y_r in the same run r, built from the same draws `u` for every
non-overridden parameter, the estimand is `delta = E[Y - X]`. The estimator is the paired difference
`D_r = Y_r - X_r`, `Dbar = mean(D_r)`, `se(Dbar) = sd(D) / sqrt(n)`. Because

    Var(X - Y) = Var(X) + Var(Y) - 2 Cov(X, Y),

positive covariance (same demand draw driving both outcomes) reduces the variance of the estimate of the
difference. With independent streams Cov = 0 and the variance is Var(X) + Var(Y). Section 2.2 provides CRN by
construction: it needs no extra machinery, just that both scenarios use run r's keyed draws.

### 5.2 Worked numbers **[RUN]**

N = 10 example of 4.4: paired mean difference -0.60, paired se 0.400, versus the unpaired (independent samples)
formula sqrt(sdX^2/10 + sdY^2/10) = 1.202.
N = 1000, same model (seed 42): paired mean difference -1.2154, se 0.0426; with the intervention scenario using
an independent seed (777), the difference was -1.3561 with se 0.1059, i.e. CRN gives about 2.5x smaller standard
error for the same cost (equivalent to about 6x more runs).

### 5.3 When CRN does not help

- The intervention overrides the sampled parameter that is the main source of variance (the paired difference then
  has no shared noise to cancel for that parameter; CRN is still valid, just not helpful).
- The outcome is a monotone-decreasing function of the shared input in one scenario and increasing in the other
  (negative covariance: variance goes up).
- Nonlinear thresholds: when both scenarios clip to zero (e.g. backlog 0 in 8/10 runs above), those runs contribute
  difference 0, which is fine and efficient, but paired inference on a rare-event metric is still limited by how
  few runs are non-zero.
- Different scenarios consume different numbers of random parameters: still valid with keyed streams (an
  unused stream is just not read), which is the reason a shared sequential stream was rejected.

### 5.4 Reporting rules

Report paired mean difference with `se` (labelled "Monte Carlo standard error") for each metric, plus the probability
that the intervention is better in a run (`#{D_r < 0} / n`; ties reported separately). Pairing uses only runs valid
in both scenarios; if exclusions differ between scenarios, flag it (excluded-run asymmetry can bias the comparison).
Never present the paired se as uncertainty about the real world.

### 5.5 Acceptance criteria (CRN)

1. For each non-overridden random parameter, sample values are identical across scenarios in every run.
2. A scenario with no intervention equals the baseline exactly (D_r = 0 for all r, se = 0).
3. If the intervention overrides parameter p with a constant, every other parameter's samples are unchanged and
   p's samples in that scenario equal the constant.
4. On the section 4.4 model, `se_paired <= se_unpaired` for N = 1000 (property test on this fixture; not a
   general theorem).

---

## 6. Empirical quantiles

### 6.1 Choice

Hyndman and Fan type 7 (linear interpolation between order statistics; default of R and NumPy, and of
`numpy.quantile` `method="linear"` which the NumPy page maps to H&F type 7, verified). Justification: continuous in p
(a slight change in N or data does not jump), interpolates tails sensibly for small N (type 1 / nearest-rank returns
only observed values, producing coarse jumps at N = 100), and any user can reproduce it in R, NumPy or Excel
`PERCENTILE.INC` [UNVERIFIED - from memory] to check results. Known caveat: type 7 is not median-unbiased for every
distribution and is slightly narrow in tails; irrelevant at this application's precision.

### 6.2 Exact formula

Sorted values `x[0] <= x[1] <= ... <= x[n-1]` (0-based), integer percent q in {5, 50, 95} (any integer 0..100):

    num = (n - 1) * q          // integer
    j   = floor(num / 100)     // integer division
    g   = (num mod 100) / 100  // exactly representable steps, no float h = (n-1)p
    Q   = x[j] + g * (x[j+1] - x[j])     if j + 1 < n,  else x[n-1]

Using integers for `num` removes the float error in `(n-1)*0.05` that could flip `floor` on an exact grid point.
Sorting: `Float64Array.from(values).sort()` (numeric ascending; all values are finite by construction). Compute
p05, p50, p95 from one sorted copy. n = 0: quantiles are undefined (return `null`, status "no valid runs"); n = 1:
all quantiles equal x[0]; n = 2..: formula applies.

### 6.3 Worked example (n = 10) **[RUN]**

Sample: 3.1, 4.7, 1.2, 9.8, 5.5, 2.6, 7.4, 6.0, 8.3, 0.9. Sorted: 0.9, 1.2, 2.6, 3.1, 4.7, 5.5, 6.0, 7.4, 8.3, 9.8.

| q | num = 9q | j | g | Q by hand |
|---|---|---|---|---|
| 5 | 45 | 0 | 0.45 | 0.9 + 0.45 * 0.3 = 1.035 |
| 50 | 450 | 4 | 0.50 | 4.7 + 0.5 * 0.8 = 5.1 |
| 95 | 855 | 8 | 0.55 | 8.3 + 0.55 * 1.5 = 9.125 |

Script result for the same sample: 1.035, 5.1, 9.125; `numpy.quantile(x, [.05, .5, .95])` (default linear): the same.

### 6.4 Ordering, small N, diagnosed runs

- Ordering guarantee: Q is nondecreasing in q because x is sorted and g in [0,1) with a convex combination of
  adjacent values (and j nondecreasing in q), so p05 <= p50 <= p95 and min <= p05, p95 <= max, mean may fall outside
  [p05, p95] for skewed data (that is fine).
- N small (n < 20): p05 and p95 are dominated by the extreme two values; the UI shows a "few runs" note when
  n < 100 (cannot occur at the allowed N unless runs are excluded).
- Non-finite or diagnosed runs are excluded from every statistic **and counted**: `N_excluded` and per-code counts
  are shown next to the numbers ("940 of 1000 runs valid; 60 excluded: 60 x DIVISION_BY_ZERO"). Never drop
  silently, never coerce to 0. If N_excluded > 0, the output must carry a warning because the excluded runs are
  not a random subset (they are the extreme ones) and results are conditional on being valid.

### 6.5 Acceptance criteria (quantiles)

1. Worked example reproduces exactly (1.035, 5.1, 9.125).
2. Property: for any nonempty finite array and any q1 <= q2, Q(q1) <= Q(q2); min <= Q <= max.
3. Permuting the input does not change any quantile.
4. A constant array gives that constant for every q; a single value likewise.
5. Output is the same as `numpy.quantile` (linear) within 1e-12 on random fixtures [cross-check done once by hand
   for the worked example; add a recorded NumPy fixture file to tests].

---

## 7. Threshold-breach probability

### 7.1 Definition

A user threshold on a metric: breach when `metric >= T` (or `> T`, `<= T`: the schema must state the operator;
this spec uses "breach = metric >= T" for max-type metrics; the comparison is done on the exact double; no
tolerance unless the metric is currency, in which case integer cents are compared). Estimator: `p_hat = k / n`,
where k = number of valid runs that breach, n = N_valid (excluded runs reported next to it, section 6.4).
Per-run breach on a time series ("backlog exceeds T at any tick") is a separate metric: `max_t backlog_t`.

### 7.2 Meaning

`p_hat` is the frequency of the event in N simulated runs of this model with its stated input distributions. It is
conditional on the model structure and the assumed distributions (including their ranges), not a calibrated
real-world probability, not a forecast. Wording: "In 2 of 10 simulated runs (20%) the backlog reached at least 6
under the model's assumptions."

### 7.3 Wilson score interval (Monte Carlo error of `p_hat` only)

    p = k/n, z = 1.959963984540054 (97.5th normal percentile), z2 = z*z, d = 1 + z2/n
    centre = (p + z2/(2n)) / d
    half   = z * sqrt( p(1-p)/n + z2/(4n^2) ) / d
    interval = [max(0, centre - half), min(1, centre + half)]       // clamp: the 0/n case gives ~7e-18 otherwise

Worked **[RUN]**: k = 12, n = 100: p = 0.12, z2 = 3.8415, d = 1.038415, centre = 0.139207/1.038415 = 0.1341,
half = 1.96 * sqrt(0.001056 + 0.000096)/1.038415 = 0.0641, interval [0.0700, 0.1981] (script: 0.06999406,
0.19812099). Also: k = 0, n = 50: [0, 0.0713]; k = 50, n = 100: [0.4038, 0.5962]; k = 3, n = 10: [0.1078, 0.6032].

This interval quantifies only sampling error from finite N under the model. It says nothing about whether the model
is right. Label: "Monte Carlo 95% interval for this frequency (Wilson); sampling error only". The 95%
coverage is approximate and the formula is the Wilson score interval (reference: Wilson 1927, [UNVERIFIED - from memory]).
Wilson is preferred over the Wald p +- z*sqrt(p(1-p)/n) because Wald collapses to zero width at k = 0 or k = n.

### 7.4 Acceptance criteria

1. 12/100 gives [0.06999406437, 0.19812099427] within 1e-9; lower <= p_hat <= upper; bounds within [0,1].
2. k = 0 gives lower exactly 0 (after clamp); k = n gives upper exactly 1.
3. n = 0 -> undefined, status "no valid runs".
4. The UI cannot show the number with the words "chance", "likelihood in reality", "forecast" or "confidence" for the
   spread (see 8).

---

## 8. Wording rules for the UI and reports

Required phrases (add to i18n catalogue keys, not literals in components):

- Output spread: "Simulated 5th-95th percentile range under the model's assumptions". Never "confidence interval",
  "credible interval", "prediction interval", "forecast", "predicted".
- Mean: "Simulated mean (Monte Carlo standard error: x)".
- Breach: "Share of simulated runs in which [metric] reached [threshold]: k of n (x%), under the model's
  assumptions", not "probability of failure" and not "risk of x%" without the qualifier.
- Comparison: "In the same simulated conditions, intervention A changed [metric] by -1.22 (Monte Carlo standard error
  0.04)", not "will reduce".
- Two different uncertainties must be shown as different things:
  1. Monte Carlo sampling error: the study's finite-N noise (standard error, Wilson interval, quantile noise). It
     shrinks with N and is reproducible with the seed.
  2. Model and assumption uncertainty: structure, distribution ranges, missing causes. It does not shrink with N
     and is not measured by anything on this page. Show an adjacent notice: "Increasing the number of runs
     does not reduce uncertainty in the assumptions."
- Always show: seed, N requested / valid / excluded, `rngVersion`, model fingerprint.
- Outputs are conditional on the user's input distributions: say "assumed" about every range.
- Do not use the word "chaos" or imply chaotic dynamics.

Acceptance: a unit test greps the English catalogue for banned terms ("confidence interval", "prediction",
"forecast", "will reduce") and fails if found outside an explicit "not a ..." negative sentence allow-list.

---

## 9. Sensitivity analysis (P1)

### 9.1 What it is (and is not)

One-at-a-time (OAT) perturbation: change one parameter at a time around the baseline, hold the others fixed, record
the change in a chosen output metric. Local, ignores interactions and nonlinearities between parameters.
It is **not** Sobol or any variance-based global sensitivity index and must not be named "global sensitivity".
Name it "One-at-a-time parameter sensitivity (local)".

### 9.2 Definitions

For parameter x_i with baseline value x0 (deterministic mode: baseline value; stochastic mode: the distribution's
mode/mean, or the fixed value) and relative perturbation delta (default 0.10), evaluate Y(x0*(1-delta)) = Y_minus,
Y(x0*(1+delta)) = Y_plus, Y0 = Y(x0). Either min-max sweep: use the declared `min`/`max` of the parameter
instead of +-delta (better when ranges are known; report which was used).

- Swing (tornado bar): `|Y_plus - Y_minus|`; rank descending.
- Normalized central finite-difference elasticity: `E_i = ((Y_plus - Y_minus)/Y0) / ((x_plus - x_minus)/x0)`
  = percent change in Y per percent change in x (central difference, O(delta^2) truncation error for smooth Y).
  Undefined if Y0 = 0 or x0 = 0 (report `null` with the reason; fall back to the absolute swing).
- Parameters at a bound: perturbed values must respect bounds; clip the perturbation and use the actually applied
  x_plus and x_minus in the denominator.

Cost: deterministic metric: 2P + 1 simulations for P parameters. Monte Carlo metric: (2P + 1) * N runs; use the
**same seed** for every perturbed scenario (CRN, section 5), and report the mean (or the median) of the metric.
With P = 6 and N = 1000: 13,000 runs; check the performance budget before enabling.
Perturbed values are overrides, so the other random parameters' draws are unchanged (section 2.3), and pure CRN
applies. A perturbed parameter that itself has a distribution: sweep it by shifting the distribution's
location (all of min, mode, max by the same factor), or replace it by a constant; document which. P1 picks the
constant override for simplicity.

### 9.3 Worked example (queue, deterministic) **[RUN]**

Demand 10/tick, capacity 6, backlog 0, H = 3, metric = final backlog = 3(10 - 6) = 12 (matches fixture 4, 8, 12).

| parameter | -10% value | Y_minus | +10% value | Y_plus | swing | elasticity E |
|---|---|---|---|---|---|---|
| capacity | 5.4 | 3(10 - 5.4) = 13.8 | 6.6 | 3(10 - 6.6) = 10.2 | 3.6 | ((10.2-13.8)/12) / (1.2/6) = -0.3/0.2 = -1.5 |
| demand | 9 | 3(9 - 6) = 9 | 11 | 3(11 - 6) = 15 | 6.0 | ((15-9)/12) / (2/10) = 0.5/0.2 = 2.5 |

Tornado: demand (swing 6.0) above capacity (3.6). Reading: "within +-10% of the stated values, in this model, 1% more
demand moves the final backlog +2.5%, 1% more capacity moves it -1.5%". Cost: 5 simulations (2 params).
Script floating-point output: 13.799999999999999 and 10.199999999999996, elasticity -1.5000000000000013;
use a tolerance of 1e-9 in tests.
Nonlinearity caveat: the metric is max(0, 3(d - c)); at d <= c (for example at capacity 10) the local
elasticity is 0 and says nothing about large perturbations.

Monte Carlo variant **[RUN]** (demand ~ triangular(6,10,14) per run, seed 42, N = 1000, metric = mean final backlog):
capacity 10: 2.1423; capacity 9 (-10%): 4.0602; capacity 11 (+10%): 0.9269. Elasticity of the mean = ((0.9269 -
4.0602)/2.1423)/0.2 = -7.31. This is much larger than -1.5 above because at capacity 10 the queue sits at the kink
of max(0, .) (small capacity changes switch many runs from "cleared" to "backlogged"): a local linearization of a
kinked function is read with caution.

### 9.4 Limitations (to display)

Local around the base point; no interaction effects (simultaneous changes may behave differently); depends on
delta; a tied swing does not mean equal importance; ranks depend on the chosen metric; says nothing about which
parameter is the real cause. Do not call the tornado a causal ranking.

### 9.5 Future work (not P1)

Morris elementary-effects screening (one-at-a-time steps from random starting points, mean and spread of the
effects per parameter; cost about r(P+1) runs) is a cheap global screening step [UNVERIFIED - from memory];
Sobol indices need many more runs (order of N(P+2) with Saltelli's scheme [UNVERIFIED - from memory]) and
stricter independence assumptions: both are out of scope for the 1000-run budget.

### 9.6 Acceptance criteria

1. The worked example reproduces: swings 3.6 and 6.0, elasticities -1.5 and 2.5 (tolerance 1e-9); tornado order
   [demand, capacity].
2. Exactly 2P + 1 evaluations are executed in deterministic mode (counted by a spy).
3. Perturbation of one parameter changes no other parameter's value or draws.
4. Y0 = 0 yields `elasticity: null` with a reason, not NaN or Infinity.
5. Result is labelled "local, one-at-a-time" in UI and export; the word "global" is absent.

---

## 10. Executable correctness properties (fast-check)

Write these as `fc.assert(fc.property(...))`, with seeds printed on failure. Generators: `seed` = `fc.integer({min:0,max:2**32-1})`,
`run`/`tick` = `fc.nat`, distributions = `a <= c <= b` from finite doubles in a sane range (for example [-1e6, 1e6]).

| # | Property | Notes |
|---|---|---|
| P1 | Same (model, seed, N, scenarios) twice gives identical serialized output | `JSON.stringify` equal |
| P2 | Any two chunk sizes in [1, N] (and a cancel + restart) give identical output | section 4.1 |
| P3 | uniform and triangular samples satisfy a <= x <= b and are finite for all u in [0, 1) | include u = 0 and u = 1 - 2^-32 |
| P4 | Triangular is monotone in u | |
| P5 | Quantile p05 <= p50 <= p95, within [min, max], for any nonempty finite array; permutation invariant | |
| P6 | A `fixed` distribution (or `min == max`) gives sd = 0, p05 = p50 = p95 = mean, for every N | |
| P7 | Adding an unrelated random parameter leaves every draw of the existing parameters unchanged | key independence |
| P8 | Baseline run r's draw for a non-overridden parameter equals the intervention run r's draw | CRN |
| P9 | `drawU32` is a pure function: equal inputs give equal outputs; distinct run indices give distinct keys on a sample | bijection per index |
| P10 | Empirical mean of triangular(a,c,b) over N >= 10,000 keyed draws is within 4*sqrt(Var/N) of (a+b+c)/3; variance within 15% of theory | with a fixed seed set; 4 sd so false-positive rate is about 6e-5 per test |
| P11 | Empirical mean of uniform(a,b) within 4*sqrt((b-a)^2/12/N) of (a+b)/2 | |
| P12 | Wilson interval contains p_hat and lies in [0,1]; width decreases as n increases for fixed p | |
| P13 | Excluded + valid = N; injecting a NaN run increments `N_excluded` and removes it from every statistic | |
| P14 | Queue invariants: backlog_t >= 0; served_t <= capacity; load_t = served_t + backlog_t | engine property |
| P15 | Baseline vs identical scenario: paired difference is 0 for every run | |

---

## 11. Open questions for the owner

1. Do we want "per-run" as the default (this spec) or per-tick for demand-like parameters in the showcase model? It
   changes the headline spread materially.
2. Is a breach `>=` or `>`? This spec needs one convention in the schema (`op` field).
3. Decide whether diagnosed runs are ever a reason to fail the whole study (suggestion: warn at any, fail above
   a user-set share, default 5%).
4. P1: shift-of-location versus constant override for sensitivity of a random parameter (this spec picks constant).
5. Should the seed shown to users also be a string phrase hashed to uint32 (friendlier), at the cost of one more
   specified function?

---

## References

Classification: PS = primary scientific source, TB = textbook, OD = official technical documentation.
Only sources opened in this session are marked verified. Nothing else was invented or looked up.

1. [VERIFIED - opened 2026-12-04] NumPy documentation, `numpy.quantile`, https://numpy.org/doc/stable/reference/generated/numpy.quantile.html
   (OD). Supports: default method `linear` corresponds to Hyndman and Fan type 7; cites R. J. Hyndman and Y. Fan,
   "Sample quantiles in statistical packages", The American Statistician 50(4), pp. 361-365, 1996 (the citation as printed
   on that page).
2. [VERIFIED - opened 2026-12-04] Vigna, S., Prng.di.unimi.it ("xoshiro / xoroshiro generators and the PRNG shootout"),
   https://prng.di.unimi.it/ (OD). Supports: xoshiro128** description; the statement that these PRNGs are not
   cryptographically secure; SplitMix described as the recommended seeding generator. Used here only for the
   "not cryptographic" caveat and the sequential-stream alternative.
3. [VERIFIED - opened 2026-12-04] Ettinger, T., gist of the mulberry32 / splitmix32 discussion,
   https://gist.github.com/tommyettinger/46a874533244883189143505d203312c (informal developer documentation, not
   peer reviewed). Supports: the author's statements that mulberry32 has a period of 2^32, is not equidistributed
   (cannot produce about a third of all uint32 values), and the recommendation of an additive counter plus a good
   hash. Used to explain why a mulberry32-based chained key was rejected.
4. [UNVERIFIED - from memory; the publisher page returned HTTP 403 when fetched] Hyndman, R. J. and Fan, Y. (1996),
   "Sample quantiles in statistical packages", The American Statistician 50(4), 361-365 (PS). Supports: the nine
   sample-quantile definitions and type 7. Bibliographic details match the NumPy page (reference 1), whose copy of the
   citation was verified.
5. [UNVERIFIED - from memory] Wilson, E. B. (1927), "Probable inference, the law of succession, and statistical
   inference", Journal of the American Statistical Association 22, 209-212 (PS). Supports: the Wilson score interval.
   Details not checked this session.
6. [UNVERIFIED - from memory] Law, A. M., "Simulation Modeling and Analysis" (McGraw-Hill; edition not checked) (TB).
   Supports: common random numbers, paired-t comparison of two systems.
7. [UNVERIFIED - from memory] Saltelli, A. et al., "Global Sensitivity Analysis: The Primer" (Wiley, 2008) (TB).
   Supports: OAT versus global methods, Morris screening, Sobol indices.
8. [UNVERIFIED - from memory] Murmur3 finalizer constants and FNV-1a parameters (offset basis 0x811C9DC5, prime
   0x01000193) as published by their authors (A. Appleby; Fowler-Noll-Vo). Not opened this session; the constants
   are defined normatively by this document (1.3), and the known-answer vectors in 1.5 are what the implementation
   must match.
