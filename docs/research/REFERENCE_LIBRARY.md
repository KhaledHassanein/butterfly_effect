# Reference library

Consolidated from the reference sections of the R1 research documents (4 Dec 2026).

**How to read the status column**

- **Opened** — a specialist agent opened this page during the R1 session on 4 Dec 2026. The
  "what was actually read" column says how much. Opening an abstract or a catalogue record does
  **not** verify the contents of the book or paper behind it.
- **Not verified** — cited from the model's memory. The bibliographic details and the claim have
  not been checked. Do not cite these in the submission until someone opens them.

No number, statistic or parameter value in any Butterfly Effect model comes from these sources.
Every model value is an illustrative assumption. The sources support concepts and methods only.

## 1. Primary scientific sources

| # | Source | Supports | Status | What was actually read |
|---|---|---|---|---|
| P1 | Kahn, A. B. (1962). "Topological sorting of large networks." *Communications of the ACM* 5(11). https://dl.acm.org/doi/10.1145/368996.369025 | Topological ordering of current-tick dependencies | Opened | Abstract page only |
| P2 | Laskowski M, McLeod RD, Friesen MR, Podaima BW, Alfa AS (2009). "Models of Emergency Departments for Reducing Patient Waiting Times." *PLoS ONE* 4(7): e6127. https://pmc.ncbi.nlm.nih.gov/articles/PMC2700281/ | That queueing and simulation models are used to study patient flow (concept only) | Opened | Page summary and abstract, not the full text |
| P3 | Wiler JL, Griffey RT, Olsen T (2011). "Review of modeling approaches for emergency department patient flow and crowding research." *Academic Emergency Medicine* 18(12): 1371-1379. https://profiles.wustl.edu/en/publications/review-of-modeling-approaches-for-emergency-department-patient-fl/ | Overview of modelling approaches for patient flow (concept only) | Opened | Publication record and abstract only |
| P4 | Hyndman, R. J. and Fan, Y. (1996). "Sample quantiles in statistical packages." *The American Statistician* 50(4), 361-365. | The nine sample-quantile definitions; "type 7" | Not verified | Publisher page returned HTTP 403. The citation text was seen as printed on the NumPy page (D1) |
| P5 | Wilson, E. B. (1927). "Probable inference, the law of succession, and statistical inference." *JASA* 22, 209-212. | Wilson score interval | Not verified | — |
| P6 | Little, J. D. C. (1961). "A Proof for the Queuing Formula: L = λW." *Operations Research*. | Little's law | Not verified | — |

## 2. Textbooks

| # | Source | Supports | Status | What was actually read |
|---|---|---|---|---|
| T1 | Martello, S. and Toth, P. (1990). *Knapsack Problems: Algorithms and Computer Implementations.* Wiley. https://dl.acm.org/doi/abs/10.5555/98124 | Standard knapsack reference (used to explain why knapsack methods do **not** apply here) | Opened | Catalogue record only; book text not read |
| T2 | Harchol-Balter, M. (2013). *Performance Modeling and Design of Computer Systems.* Cambridge University Press. https://www.cs.cmu.edu/~harchol/PerformanceModeling/book.html | Queueing-theory background | Opened | Book web page only; formulas not checked against the text |
| T3 | Sterman, J. D. (2000). *Business Dynamics.* McGraw-Hill. | Stock-flow structure, feedback loops, delays | Not verified | — |
| T4 | Forrester, J. W. (1961). *Industrial Dynamics.* MIT Press. | Origin of stock-flow modelling | Not verified | — |
| T5 | Law, A. M. *Simulation Modeling and Analysis.* McGraw-Hill (edition not checked). | Common random numbers, comparing alternatives | Not verified | — |
| T6 | Fu, M. C. (ed.) (2015). *Handbook of Simulation Optimization.* Springer. | Simulation optimisation survey | Not verified | — |
| T7 | Saltelli, A. et al. (2008). *Global Sensitivity Analysis: The Primer.* Wiley. | One-at-a-time versus global sensitivity methods | Not verified | — |
| T8 | Hopp, W. and Spearman, M. *Factory Physics.* | Queues, inventory and lead time | Not verified | — |

## 3. Official technical documentation and standards

| # | Source | Supports | Status | What was actually read |
|---|---|---|---|---|
| D1 | NumPy documentation, `numpy.quantile`. https://numpy.org/doc/stable/reference/generated/numpy.quantile.html | Default `linear` method corresponds to Hyndman and Fan type 7 | Opened | The documentation page |
| D2 | RFC 8785, "JSON Canonicalization Scheme (JCS)" (2020). https://www.rfc-editor.org/rfc/rfc8785 | Canonical JSON for a stable model fingerprint | Opened | The RFC page |
| D3 | PySD documentation. https://pysd.readthedocs.io/en/master/ | Established system-dynamics tooling translates models into a syntax tree rather than evaluating code strings | Opened | Documentation front matter |
| D4 | Vigna, S. PRNG pages. https://prng.di.unimi.it/ | Small PRNGs of this family are not cryptographically secure | Opened | The page |
| D5 | IEEE 754-2019 and ECMA-262 number semantics | Floating-point behaviour of basic operations | Not verified | — |
| D6 | MurmurHash3 finalizer constants (A. Appleby) and FNV-1a parameters (Fowler, Noll, Vo) | Constants used by the random-stream scheme | Not verified | The constants are defined normatively in `STATISTICAL_METHODS.md` with known-answer vectors, so the implementation does not depend on the external source |

## 4. Lecture notes, informal and secondary sources

| # | Source | Supports | Status | What was actually read |
|---|---|---|---|---|
| S1 | Resing, J. (TU Eindhoven), course 2S540 notes, "Variance Reduction Techniques." https://resing.win.tue.nl/2S540/week6.pdf | Common random numbers; Var(X−Y) = Var(X) + Var(Y) − 2Cov(X,Y) | Opened | The PDF |
| S2 | Ettinger, T. Gist discussing mulberry32. https://gist.github.com/tommyettinger/46a874533244883189143505d203312c | mulberry32 is not equidistributed (reason it was rejected) | Opened | The gist. Informal, not peer reviewed |
| S3 | Wikipedia, "Little's law." https://en.wikipedia.org/wiki/Little%27s_law | L = λW (concept) | Opened | Encyclopedia article (secondary) |
| S4 | Wikipedia, "Diminishing returns." https://en.wikipedia.org/wiki/Diminishing_returns | Concept behind the piecewise-linear advertising curve | Opened | Encyclopedia article (secondary) |

## 5. Illustrative assumptions (not references)

- Every parameter value in `ECOMMERCE_MODEL.md`, `HEALTHCARE_MODEL.md` and the benchmark models.
- The workload caps (4096 candidates; 5×10^7 work units). Not measured yet; to be timed on the
  real engine in a browser.
- The quality checks reported for the random-stream scheme (duplicate count, Kolmogorov-Smirnov
  statistic, cross-stream correlation) were run by the statistics agent's own script in this
  session. They are light sanity checks, not a standard test battery (no TestU01 or PractRand).

## 6. Rules for the submission

1. Cite only sources with status **Opened**, and describe them no more strongly than the
   "what was actually read" column allows.
2. The sources named in `BUILD_HANDOFF.md` section 9 (DoWhy, SimPy, AnyLogic, NetLogo) were **not**
   opened in R1 and are not cited. PySD was opened (D3).
3. Before release, the scientific literature researcher should open the "Not verified" entries that
   the README or methodology actually relies on, or the text should be reworded so it does not rely
   on them.
