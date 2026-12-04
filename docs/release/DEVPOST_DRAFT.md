# Devpost submission text (FINAL)

Status: final text, written from the released build (browser-verified on the integration build, 4 Dec 2026). Paste each section into the matching Devpost field. Written by an AI-simulated documentation role (Claude Code), not a person. Items in square brackets are for the founder to fill.

## Tagline

Write a system as equations, run it, and see how one decision spreads through the model.

## Description

Butterfly Effect is a scenario explorer that runs in your browser. You write a system as equations, such as a shop, then test decisions on the model before spending anything. It compares interventions with a baseline, runs seeded Monte Carlo studies (many runs with random draws from a fixed starting seed), and searches every on/off combination of interventions within a budget. Results are conditional on the model's stated assumptions. They are not real-world predictions. The bundled example is an invented shop with synthetic numbers.

## Inspiration

Decisions about connected systems (a shop, a service, a clinic) are usually argued over with spreadsheets and instinct. We wanted a small studio where the assumptions are written down as equations, so anyone can change one and see what the model does. The name is a metaphor for small changes spreading through a system. It is not a claim about mathematical chaos.

## What it does

It is a static browser app with no login, no server and no external requests. The bundled example uses synthetic data; you can also import your own model. It has six stages:

1. **The Oracle.** Load and check a model file (JSON), or open the bundled invented example, "Pumpkin & Co. Halloween flash sale". Malformed models and same-step circular references are refused.
2. **Web of Fate.** A dependency graph derived from the equations. An arrow means one equation uses another quantity. It shows how the model is wired. It is not proof of causation.
3. **Parallel Realities.** Pick interventions and compare them with the baseline. The result is deterministic: same model, same answer.
4. **Thousand Futures.** A seeded Monte Carlo study of 100 to 1,000 runs. It shows the simulated 5th to 95th percentile range under the model's assumptions, and the share of runs that cross a threshold, with a Wilson 95% interval (this covers Monte Carlo sampling error only).
5. **Fate Weaver.** An exhaustive search over on/off combinations of up to 12 interventions (up to 4,096 candidates) within a budget. It can score each combination under uncertainty. It shows a cost-versus-objective frontier and a runner-up comparison. Results are the best among the enumerated candidates. This is not a global optimum.
6. **The Ledger.** The method, the assumptions, a table of what the engine can do, and exports.

Long runs show progress and have a Cancel button. Progress and cancellation are implemented, but cancellation was not manually exercised in the final browser verification.

Figures from the example (engine outputs, deterministic):

- Baseline 14-day operating profit: 626,964 cents.
- Doubling advertising for all 14 days gives 487,954. That is worse than doing nothing. Peak backlog rises from 31 to 86 orders.
- Nominal search with a budget of 3,000.00: 128 combinations enumerated, 76 within budget. First place is "double ads on days 4-7" plus "2 temp pickers": 686,590, cost 1,000.00.
- Scored under uncertainty (seeded, the app's default seed), a different combination ranks first. The answer depends on which question is asked: one nominal run, or the average over sampled assumptions. We have not established why they differ.

The profit is an operating profit inside the model. It counts advertising spend and picker wages. Three one-off intervention fees (temp pickers, expedited restock, larger restock) are charged separately as intervention cost against the budget. They are not subtracted from the profit.

## How we built it

One TypeScript analytical core does everything: model checking, a safe expression evaluator (a fixed list of allowed operations, no `eval`), seeded random numbers, simulation, Monte Carlo and the search. The React interface only calls it, so no formula is written twice. The app is React, TypeScript and Vite. The graph uses Cytoscape and the charts use ECharts. Models are checked with Zod.

Frankenstein framing: we stitched together techniques that are normally separate tools. These are stock-and-flow style equations (as in system-dynamics software), seeded Monte Carlo, exhaustive search under a budget, and a dependency graph derived from the same equations. They share one model file and one engine. We have not checked how closely each part matches those tools' methods.

Checks: 418 core tests. The whole repository has 787 unit and property tests in 41 files, and they pass. There are 116 browser tests. 115 passed on the last run. One keyboard file-chooser test fails intermittently in the test harness. The cause is unknown (see Limitations).

## Challenges we ran into

- Kiro's first specification session ran before our research documents were merged, so it produced a competing specification. We reconciled the two jointly and kept every difference on record.
- A separate AI-simulated audit role raised 5 critical and 13 major findings in our research documents. Most were contradictions between documents. One was a wrong expected optimum in the clinic example. The resolutions are recorded in the repository.
- Two coding agents editing one repository. We split paths between them and committed before each handover.
- Kiro ran out of credits partway through the engine. Its unfinished work was preserved, then reviewed and corrected.
- Making long runs safe in a browser: we added workload and input limits, progress and Cancel. An earlier audit found a crash on very deeply nested input. It is fixed.

## Accomplishments that we're proud of

- An engine that reproduces a hand-computed fixture, with 418 core tests, and 787 unit and property tests across the repository, all passing.
- A search result that is shown openly as dependent on the question asked, instead of being presented as "the answer".
- A full path from model file to graph, comparison, uncertainty study and constrained search, all computed in the browser at run time, with no canned results.
- Audit roles that did not write the code rebuilt the search benchmarks with their own brute force and matched them.

## Limitations

- A scenario explorer. Results hold only under the model's stated assumptions. It is not calibrated to real data and does not tell you what will happen.
- One invented example model. The bundled example uses synthetic data.
- A dependency graph shows which quantities appear in which equations. It is not causal inference.
- Monte Carlo ranges are simulated under the model's assumptions. They are not real-world probabilities.
- Limits: 12 interventions and 4,096 candidates per search; 100 to 1,000 runs per study; 200,000 simulated runs per study or search; a work budget of 50,000,000 units (scenarios or candidates x runs x time steps x work per step); models up to 200 variables, 1,000 time steps and 1,000,000 bytes of text. These are engineering safeguards, not performance guarantees.
- Long runs are stepped on the main browser thread (no web worker), so the page can be less responsive during them. Progress and Cancel are implemented; Cancel was not manually exercised in the final browser verification.
- A plan ranked first at one nominal run need not rank first once the uncertain inputs are sampled. In the example the two rankings differ. We have not established why.
- Intervention fees count against the budget only. They are not subtracted from the profit shown.
- Plans are ranked by the mean over one seed's runs. Uncertain inputs are treated as independent, with invented ranges.
- Browser tests: 115 of 116 passed on the last run. One keyboard file-chooser test fails intermittently in the test harness. The cause is unknown and it is not fixed.
- The licence holder is pending. The interface is English only.
- Results across different browsers are expected to match but were not tested.
- Specialist "roles" used while building were AI-simulated, not human experts.

## What's next

Planned, not built: sensitivity ranking, a second example model, model version comparison, a command-line interface, a web worker for long runs, and more languages. None of these exists today.

## How Kiro was used

Kiro wrote the first specification and steering files (later reconciled jointly with Claude Code). It then built most of the deterministic engine, spec tasks 1 to 7, with its first tests (109 core tests at that commit). Then it ran out of credits. Its unfinished work is preserved, unmerged, on the branch `kiro/k2a-recovery-snapshot`.

The three steering files held the rules that mattered most: no `eval`, one engine with no formula copied into the interface, and honest reporting of failed runs. The reconciled task list named the benchmark to reproduce for most engine tasks, which made the work checkable.

No Kiro hooks, MCP or powers were used. Claude Code running inside any editor is not counted as Kiro. Claude Code did the later work: corrections to the deterministic engine, Monte Carlo, the search, workload and input safeguards, and the whole studio interface.

- Kiro credits used: not verified
- Kiro surface used: Kiro IDE

## AI-assisted development disclosure

- **Kiro:** first specification, steering files and most of the deterministic engine, as described above.
- **Claude Code (Anthropic):** corrections to the deterministic engine, Monte Carlo, the search, workload and input safeguards, the whole studio interface, research documents, tests and release documents. Its specialist "roles" were AI-simulated, not human experts, and are not professional opinions.
- **Decorative art:** AI-assisted starter assets (starter images and sound cues). We do not have a record of the exact origin of each file. We have not checked them for third-party marks, and their tool terms are not verified. They are decorative and are never shown as computed output.
- **Human:** project direction, decisions and review.

## Links

- Repository: https://github.com/KhaledHassanein/butterfly_effect
- Live app: https://khaledhassanein.github.io/butterfly_effect/
- Video: [FOUNDER TO ADD YOUTUBE URL]

## Built with

TypeScript, React, Vite, Cytoscape, ECharts, Zod, Vitest, fast-check, Playwright, Kiro, Claude Code
