# Release security and privacy checklist (draft)

**What this is:** the security and privacy checks to pass before the public release, plus the
findings from a review of the repository as it stands today.
**Status:** DRAFT, 4 Dec 2026. Section 2 was written on `origin/main` at `38df34d`, before any
code existed. Section 2a (added about 12:15 UTC) is a second review of the real code: the completed
engine (`claude/core-completion` at `65e88af`) and the studio (`claude/c1-parallel-studio` at
`966f9e1`), by reading only. Section 2b (added about 12:30 UTC) reviews the engine's final
checkpoint (`43f819a`). The runtime checks in section 3 are still `not run`.
**Review by:** security reviewer role (Sonnet, AI-simulated, read-only). Written up by the lead,
who also ran the `git` scans the reviewer could not run. This is not a professional penetration
test.

## 1. What was actually checked today

| Check | Method | Result |
|---|---|---|
| Secrets in tracked files | `git ls-files` piped to a grep for token and key patterns (`ghp_`, `github_pat_`, `AKIA…`, `BEGIN … PRIVATE`, `sk-…`, `xox[bp]-`) | None found |
| Secrets in git history | Same patterns over `git log -p --all` | 0 matches |
| Sensitive file names tracked | `.env`, `.pem`, `.key`, `.local`, `.p12`, `.pfx`, `id_rsa` | None tracked |
| Email addresses and local user paths in tracked files | grep (excluding the lockfile and the `noreply` co-author line) | None found |
| External URLs in `src/`, `index.html`, served assets | grep for `http(s)://` | Only the SVG namespace `http://www.w3.org/2000/svg` |
| SVG assets | grep for scripts, event handlers, `foreignObject`, external links | None; `url(...)` targets are internal (`#g`, `#halo`) |
| `.kiro` tracked | `git ls-files .kiro` | 6 files |
| CI workflow | Read `.github/workflows/ci.yml` | `contents: read`, `pull_request` (not `pull_request_target`), `npm ci`, timeout set |
| Direct dependency licences | Read from each `node_modules/<pkg>/package.json` | cytoscape MIT; echarts Apache-2.0; zod MIT; lucide-react ISC; react MIT |

**Not checked:** `npm audit`; licences of indirect dependencies; any behaviour of the running app;
the proposed Content Security Policy against a real build; the licence wording for the audio
files (the handoff calls them original; no licence file states it).

## 2. Findings today

Severity is the reviewer's judgement. "Owner" follows the path ownership table in `CLAUDE.md`;
items for `src/core` are **requests to Kiro through the director**, not changes made here.

| ID | Severity | Where | Finding | Recommended fix | Owner |
|---|---|---|---|---|---|
| F1 | Medium | `index.html` | No Content Security Policy (a browser rule limiting what the page may load or run) | Add the `<meta>` policy in section 5 once the real build exists, and test it | Claude Code |
| F2 | Medium | `.kiro/specs/computational-core/design.md` (id pattern, id-keyed tables) | The id pattern `^[a-z][a-z0-9_]{0,63}$` blocks `__proto__` but allows `constructor`. If ids are used as keys of a plain object, a lookup can return an inherited member instead of "missing" | Use `Map` or `Object.create(null)` or `Object.hasOwn` for every id-keyed table; test with the id `constructor`; reject unknown JSON keys | Kiro |
| F2a | Medium | `src/core/simulate.ts` at `8a2dc24` | **F2 confirmed in the published engine** (review finding CR-2): a variable named `constructor` loses its bound-violation warning. Also new, CR-1: an expression nested about 1,000 levels deep makes the model checker throw instead of returning an error | See `CORE_CHECKPOINT_REVIEW_CP1.md` section 4 | Core owner |
| F3 | Low | Same file, 1 MB input limit | "1 MB" does not say bytes or characters, and the import screen must not read an unbounded file first | Check `File.size` before reading; count bytes | Kiro (parser), Claude Code (import UI) |
| F4 | Low | Same file, depth limit 32 | Deeply nested JSON can make `JSON.parse` itself throw `RangeError` | Wrap the parse; return a coded error; test a very deep array | Kiro |
| F5 | Low | Work cap 5×10^7 | Unmeasured (the spec says so). Too high a cap freezes a slow device | Time it (C2); run in a worker with Cancel; enforce in the engine | Kiro, Claude Code |
| F6 | Low | Schema, `label` and `unit` | No stated maximum length or character rule for free text | Add a length limit; reject control characters; always render as text | Kiro |
| F7 | Info | Commit metadata | Commits carry three author-email domains, one of them a personal mail domain. Addresses are public on GitHub | Director confirms this is intended. History is not to be rewritten (`CLAUDE.md`) | Director |
| F8 | Info | `ci.yml` | Actions referenced by tag (`@v4`), not by commit hash | Acceptable for GitHub's own actions | Claude Code |
| F9 | Info | `.claude/settings.json`, `scripts/cloud-setup.sh` | A committed session-start script runs for anyone opening the repo in Claude Code. Content is harmless today (`npm ci`, cloud only) | Review every future change to it as code that will run | Claude Code |
| F10 | Info | `package.json` | Version ranges use `^`; the lockfile pins exact versions | Release with `npm ci` only; no `npm update` on release day | Claude Code |

No critical or high finding in what exists today.

## 2a. Second review, on the real code (reading only, nothing run)

Security reviewer role (AI-simulated, read-only), 4 Dec 2026. Both branches are unmerged; the
studio is still bound to the older engine, so **this review must be repeated after the merge**.

Earlier findings:

| ID | Now | Evidence |
|---|---|---|
| F2, F2a id-keyed tables | **Mostly fixed** | Working tables have no prototype (`text.ts`, used in `simulate.ts`); ids cannot be `__proto__`. Plain `{}` tables remain in `compare.ts`, `semantic.ts`, `sampling.ts`, `optimize-eval.ts`, written with own keys only; no exploit found. The release lead's test with the id `constructor` passes (`CORE_CHECKPOINT_REVIEW_CP3.md`) |
| F3 size in bytes | **Fixed** | `schema.ts` counts UTF-8 bytes before parsing; the import panel checks `file.size` before reading. The panel allows 1 MiB, the engine 1,000,000 bytes: a file in between is refused by the engine (harmless) |
| F4 deep nesting | **Fixed** | `input-scan.ts` walks the input without recursion (nesting limit 100); a parser overflow is turned into a limit error |
| F5 work cap | **Partly** | Enforced in the engine before any run, for Monte Carlo and the optimiser. Open: N1, N2; still unmeasured in a browser |
| F6 free text | **Partly** | Length limits 200 and 2,000 and no basic control characters. Open: N3 |

New findings:

| ID | Severity | Where | Finding | Recommended fix | Owner |
|---|---|---|---|---|---|
| N1 | Medium | `montecarlo-config.ts` | The lists of metrics, thresholds and scenarios in a study have no maximum length, and metrics and thresholds are not in the work estimate. A hostile saved study could make memory use grow | Add limits (for example 64 each) and count them in the estimate | Core owner |
| N2 | Low | `optimize.ts`, `optimize-eval.ts` | The runner-up comparison re-simulates two candidates outside the work cap (a small fixed overshoot; the handover records it as OA-3) | Count it, or keep it documented | Core owner |
| N3 | Medium | `text.ts` | Labels may contain text-direction override characters (for example U+202E), zero-width characters and the C1 control range. A model file could show misleading text in the interface or in an exported file | Reject or strip those characters; the studio should not rely on the engine alone | Core owner, studio owner |
| N4 | Medium | studio `exporters.ts` | The CSV export does not guard against spreadsheet formulas (a cell starting with `=`, `+`, `-` or `@`). Safe today only because every exported text cell is an id limited to `a-z0-9_` | Prefix a single quote to such cells and add a test, before any label reaches a CSV | Studio owner |
| N5 | Low | studio `persistence.ts` | Saved session: some fields are loaded without a type check and with no size limit. The model text itself is checked again by the engine, so no injection path was found | Validate or default each field | Studio owner |
| N6 | Info | studio components | Model text is rendered safely where read: no `innerHTML` or `dangerouslySetInnerHTML`; every chart tooltip built as a string escapes model text; graph labels are plain canvas text; the only link is the skip link | Keep it so; re-check after the Monte Carlo and optimiser screens are connected | Studio owner |
| N7 | Info | studio `DocumentBar.tsx` | Export file name comes from the model id (safe pattern) | Sanitise if it ever comes from a label or a file name | Studio owner |
| N8 | Info | both branches | No `fetch`, XHR, beacon or WebSocket in the studio sources; no external URL or inline script in `index.html`; no `eval`, `new Function`, `Math.random` or `Date.now` in `src/core`; no secrets found in either tree. `src/workers` is empty: no worker exists yet | Re-run after the merge | Director |

No critical or high finding. **Not checked:** the dependency tree and its licences, the built
`dist`, the internals of the chart and graph libraries (so the proposed policy in section 5 is
still untested), files the reviewer did not open (`expr.ts`, `structure.ts`, parts of
`montecarlo.ts` and `enumerate.ts`, `modelDocument.ts`, `studioState.ts`), and any behaviour at run
time.

## 2b. Third review: the engine's final checkpoint (`65e88af` to `43f819a`)

Added 4 Dec 2026, about 12:30 UTC. Same reviewer role (Sonnet, AI-simulated, read-only), on the
change set only (8 engine files). The reviewer cannot run code; the lead then **ran** the two new
findings (script in `evidence/n6n7-checks.mts.txt`, Node 26, not a browser). The studio branch
has not changed, so N4 to N8 stand as written above.

| ID | Severity | Verdict | What was verified | Action | Before submission? |
|---|---|---|---|---|---|
| N1 | Medium | **Partly closed** | Explicit lists are now bounded and checked before use: 32 metrics, 32 thresholds, 1,024 scenarios (the lead's run: 33 of either is refused). With every limit filled and a tiny model, the study still reserves about 0.5 GB of number arrays before the first run (1,025 × 64 × 1,000 × 8 bytes) | Lower the scenario limit to what a screen can show (about 64), or count scenarios × tracked quantities in the work estimate | Can wait |
| N2 | Low | **Closed** | The two runner-up candidates are inside the work estimate, and the refusal comes before any simulation. Lead's run: (76 + 2) × 200 × 14 × 142 = 31,012,800 as reported | None | — |
| N3 | Medium | **Partly closed** | Refused in every text field: U+202A to U+202E, U+2066 to U+2069, the C1 range U+0080 to U+009F; ranges are inclusive and correct; the same rules reach scenario and threshold ids. Lead's run confirms, and confirms Arabic text, U+200F and U+061C are accepted. **Still accepted:** zero-width and other invisible characters (U+200B to U+200D, U+2060, U+FEFF, U+00AD, U+206A to U+206F, tag characters U+E0000 to U+E007F) and look-alike letters, so one label can imitate another | Acceptable for this release **only if** the interface shows labels as plain text (true on the studio branch at `966f9e1`, N6 above; re-check after integration). Later: refuse the Unicode "format" class except the three accepted marks and the emoji joiner | Can wait |
| N9 | Medium | **New (the unfinished half of N1); confirmed by a run** | A model may declare any number of objectives (only the 1 MB file limit applies), and a study with no explicit metrics tracks all of them, after the 32 check. Run: 33 objectives accepted; 2,000 objectives accepted, 16 MB reserved for one scenario and 1,000 runs, growing in proportion to scenarios. `metricBound` constraints are likewise unlimited and computed on every run outside the work estimate. The reviewer expects a very large case to throw instead of returning an error; that was not run | Check the defaulted metric count against 32; limit objectives and constraints per model (for example 64). A few lines and a test in `src/core` | **Director's call:** needs authorisation to edit the core. Otherwise record as a known limit |
| N10 | Low to medium | **New; confirmed by a run** | The work estimate multiplies by the number of expression nodes. A model made only of parameters has zero nodes, so its estimate is zero and the cap never applies. Run: 200 parameters, horizon 1,000, 1,000 runs was accepted and took **19.7 s** in Node on the development PC, in one uninterrupted call | Use the larger of nodes and variables in the estimate. Fix together with N9 | Same as N9. Until then the interface must run studies in steps with Cancel (it must anyway) |
| N11 | Note | No problem | The cancelled-search payload is bounded (at most 4,096 rows, fixed keys, no caller-chosen key). A screen that asks for the result after every single candidate does repeated copying; minor | None | — |
| N12 | Note | Pass | The change set and the handover contain no secret, token, personal detail or machine path; no `eval`, `Function` constructor, `Math.random`, `Date.now`, `fetch` or `innerHTML` in `src/core` | None | — |

Who is exposed: a person who loads a hostile model file or saved study into their own browser
tab. The worst outcome found is a frozen or crashed tab. There is no server, no account and no
data to steal. **Not checked:** anything in a browser; the studio's integration work now in
progress (it must be reviewed once pushed); dependencies and the built `dist`.

## 2c. Release classification of every open finding

Added 4 Dec 2026, about 13:40 UTC. Security reviewer role (AI-simulated, read-only), written up by
the lead. Who is exposed: a visitor who loads a hostile model file or saved study into their own
tab. Worst outcome found: a frozen or crashed tab. No server, no account, no data to steal.

**No open finding is release-blocking as things stand.** Eight may ship only if a named condition
holds; each condition is a check in section 3.

| ID | Finding | Class | Why | Condition or re-check |
|---|---|---|---|---|
| F1 | No Content Security Policy | Deferrable with a condition | No login, no network calls, model text shown as plain text: the policy is a second line of defence. A broken policy is worse than none | Ship the tag only if H1 passes on the final build; otherwise ship without it. First evidence: section 5 |
| F5 | Work cap unmeasured in a browser | Deferrable with a condition | The engine enforces the cap and Cancel exists | I6: largest allowed study once in a real browser, page stays responsive, Cancel works |
| F7 | Author e-mail addresses in commits | Deferrable with a condition | History is not rewritten | R4: the director confirms they are meant to be public |
| F8 | Actions referenced by tag | Deferrable | GitHub's own actions only | None |
| F9 | Session-start script in the repository | Deferrable | Harmless today | Re-read it on the release commit |
| F10 | Version ranges with `^` | Deferrable with a condition | The lockfile pins versions | S2: build with `npm ci`, lockfile unchanged |
| N1 rest | About 0.5 GB can be reserved at the study limits | Deferrable | Crashes only the visitor's own tab, from their own file | Confirm the limits did not grow |
| N3 rest | Invisible and look-alike characters in labels | Deferrable with a condition | Spoofing needs text to be trusted somewhere | X1 to X3 after integration; holds only while N4's condition holds |
| N4 | CSV export has no formula guard | Deferrable with a condition. **Becomes blocking** if any label, unit or source text is written to a CSV | Today every exported text cell is an id (`a-z0-9_`) | Read `exporters.ts` on the release commit |
| N5 | Saved session loaded with few checks | Deferrable with a condition | Model text is checked again by the engine | P1: broken or oversized saved state recovers with a message |
| N9 | Number of objectives and constraints not capped | Deferrable with a condition | The director authorised the core owner to fix it before pull request 5 merges (not published yet) | The fix is published and re-verified (list below), or it ships as a documented limit with a working Cancel |
| N10 | Parameter-only model escapes the work cap | Deferrable with a condition | Same. The studio runs studies in time-limited slices on the main thread with Cancel (`src/app/engine/runner.ts`, read, not run), which is what makes a long study tolerable | Same as N9 |

N2, N6, N7, N8, N11 and N12 are closed or informational.

**To re-verify when the N9 and N10 fix is published** (the lead runs 1 to 4; 5 to 8 need the
integrated studio):

1. 33 and 2,000 objectives, and many `metricBound` constraints: a coded error before any run.
2. 200 parameters, horizon 1,000, 1,000 runs: refused, or counted and timed.
3. The limits case again for memory. 4. The full test suite.
5. Studio rebuilt against the merged engine; I3 to I7 again. 6. No `eval`, `Function`, `fetch`.
7. Engine error text shown as plain text. 8. A study that fails inside the engine shows an error,
   not a blank page.

**Smallest set of release-day checks if time is very short:** R1, R2, I1, X1, X2, S1, S4, P1, I6,
H2.

**Privacy wording (section 4):** say "by design, imported files are not run as code", not
"never". Nothing else in section 4 may be said before its check passes on the deployed URL.

## 2d. N9 and N10 re-verified on the engine's security checkpoint (`b04c50a`)

4 Dec 2026, about 14:30 UTC. Run by the release lead in a separate checkout (Node 22, Linux
container, not a browser); script: `evidence/n9n10-recheck.ts.txt`. Items 1 to 4 of the list in
section 2c:

| Check | Result |
|---|---|
| Gate on `b04c50a` | Type check and lint clean; **418 tests in 25 files pass**; lockfile identical to `main` |
| 33 and 2,000 objectives | Refused at load: `E_LIMIT_EXCEEDED`, limit `objectives`, max 32. 32 accepted |
| 33 and 5,000 constraints | Refused at load: `E_LIMIT_EXCEEDED`, limit `constraints`, max 32. 32 accepted |
| Parameter-only model, 200 parameters, horizon 1,000, 1,000 runs (the 19.7 s case) | Refused before any run (work 200,000,000 above 50,000,000; work per tick now counts variables) |
| Same model at 100 runs | Accepted; about 1.1 s in one call here |
| 1,025 scenarios × 1,000 runs on a tiny model (the 0.5 GB case) | Refused: new limit of 200,000 simulated runs per study |
| 200 scenarios × 1,000 runs; 1,025 × 100 | Accepted; about 1.2 s and 0.6 s here |
| 33 explicit metrics | Refused |
| The lead's 26 earlier black-box checks | All pass |
| Shop example outputs (baseline, 14-day doubling, both searches, 1,000-run percentiles) | Identical to the figures recorded at `65e88af` |

**N9 and N10: closed at engine level.** N1's remainder is closed by the same run limit. Items 5
to 8 of the list (studio rebuilt on this engine, error text as plain text, a failed study shows
an error) still wait for the integrated studio.

## 3. Release checklist

Fill the last column at release with `pass`, `fail` or `not run`, and the evidence.

### 3.1 Secrets and repository hygiene

| # | Check | How to verify | Blocks release | Result |
|---|---|---|---|---|
| R1 | No secrets in tracked files | Re-run the section 1 pattern scan on the release commit | Yes | |
| R2 | No secrets in history | Same patterns over `git log -p --all` | Yes | |
| R3 | No personal paths, emails or private notes in files, branch names or PR text | grep plus a read of `docs/` | Yes | |
| R4 | Author identities are what the director wants public | `git log --format='%an <%ae>' \| sort -u` | Director decides | |

### 3.2 Supply chain

| # | Check | How to verify | Blocks release | Result |
|---|---|---|---|---|
| S1 | Known vulnerabilities | `npm audit --omit=dev` | Yes, for high or critical in shipped packages | |
| S2 | Reproducible install | `npm ci`, then `git diff --exit-code package-lock.json` | Yes | |
| S3 | Licences of shipped packages | List production dependencies and their licences; no GPL or AGPL; keep the Apache-2.0 notice for echarts if its terms require it **[NEEDS SOURCE: read the echarts LICENSE and NOTICE files]** | Yes if copyleft is found | |
| S4 | No third-party hosts in the build | `grep -rhoE "https?://[^\"' )]+" dist \| sort -u`, review each | Yes | |

### 3.3 Input handling and engine safety

| # | Check | How to verify | Blocks release | Result |
|---|---|---|---|---|
| I1 | No code execution paths | `grep -rnE "\beval\s*\(\|new Function\|dangerouslySetInnerHTML\|innerHTML\|document\.write" src` returns nothing | Yes | |
| I2 | Prototype pollution | Import JSON with `__proto__`, `constructor`, `prototype` as keys and as ids; afterwards `({}).polluted === undefined` | Yes | |
| I3 | Size limit | File just over the limit, and one with multi-byte text: coded error, no hang | Yes | |
| I4 | Nesting | Very deeply nested array or expression: coded error, no crash | Yes | |
| I5 | Count limits | Too many variables, interventions, expression nodes, too long a horizon: each rejected before evaluation | Yes | |
| I6 | Work cap | Largest allowed study on a slow device: page responsive, Cancel works | Yes | |
| I7 | Bad numbers and types | `1e999`, `NaN` as text, wrong types, unknown keys: coded error, never an uncaught exception | Yes | |
| I8 | Worker messages | The worker validates what it receives; the page validates what comes back | No | |

### 3.4 Rendering (script injection through model text)

Test text for every row: a variable label `<img src=x onerror=alert(1)>`.

| # | Check | How to verify | Blocks release | Result |
|---|---|---|---|---|
| X1 | Labels, units, sources and error messages | Shown as literal text on every screen | Yes | |
| X2 | Chart tooltips (ECharts) | No tooltip built as an HTML string from model text; test text appears literally | Yes | |
| X3 | Graph labels (Cytoscape) | Drawn as canvas text; no HTML label extension | Yes | |
| X4 | Links from model text | Only `https:` links, or no links at all | Yes if links exist | |

### 3.5 Storage and privacy

| # | Check | How to verify | Blocks release | Result |
|---|---|---|---|---|
| P1 | Saved state is validated again on load | Put broken JSON in the storage key, reload: app recovers with a message | Yes | |
| P2 | Storage full | Simulated quota error gives a clear message | No | |
| P3 | Export file name | Built from a safe pattern, not the raw model name; try `../x`, a very long name, a line break | Yes | |
| P4 | Nothing leaves the browser | Section 4 | Yes, before any privacy statement | |
| P5 | Sound | Off by default; plays only after a click | Yes | |

### 3.6 Hosting, CI and the video

| # | Check | How to verify | Blocks release | Result |
|---|---|---|---|---|
| H1 | The build runs under the policy in section 5 | Use every screen with DevTools Console open: no policy violations | No (F1 is medium; ship without the tag rather than with a broken app) | |
| H2 | HTTPS enforced | GitHub → Settings → Pages → "Enforce HTTPS" | Yes | |
| H3 | Deploy workflow permissions | `pages: write` and `id-token: write` only; no secrets; manual trigger | Yes | |
| H4 | CI green on the exact release commit | Actions page | Yes | |
| V1 | Nothing private in the recording | Fresh browser profile; no bookmarks, other tabs, notifications, user name, file paths or signed-in accounts on screen | Yes | |
| V2 | Sound in the video | Only the project's own cues, or none | Yes | |
| V3 | Final viewing | Watch the whole video once before upload | Yes | |

## 4. Privacy statements: allowed only after the check is run on the deployed site

None of these can be stated today.

| Statement | Check that must pass first |
|---|---|
| "Your model stays in your browser; nothing you enter is sent to a server" | DevTools Network with "Preserve log", full session (import, run, export): only same-origin file downloads, no POST, no WebSocket. Also `grep -rnE "fetch\(\|XMLHttpRequest\|sendBeacon\|WebSocket" src` reviewed |
| "No cookies, no analytics, no trackers" | DevTools Application → Cookies empty; grep for analytics names in `src` and `dist` |
| "No third-party fonts or content networks" | S4; Network tab lists one origin |
| "Runs without a network connection after loading" | DevTools "Offline" after first load, then run a simulation. Do **not** say "works offline" or "installable": there is no service worker |
| "Imported files are never run as code" | I1 plus the engine's own tests; phrase it as the design, backed by those checks |

Always add: the hosting provider (for example GitHub Pages) keeps ordinary web-server records
of page requests, which the project does not control. Do not claim "zero data collected".

## 5. Proposed Content Security Policy (first test passed; repeat on the final build)

GitHub Pages cannot send custom headers, so the policy has to be a tag in `index.html`, production
build only (the dev server needs inline scripts).

**First evidence, 4 Dec 2026 (lead, this container):** the tag below was inserted into a
production build of the studio branch (`966f9e1`), served under `/butterfly_effect/` and opened in
Chromium: the example loaded, all six stages were opened, the page was reloaded, and the console
showed **no policy violation and no error**; every request went to the one origin (script:
`evidence/pages-subpath-probe.cjs.txt`). This is one browser, the deterministic studio only, and a
short visit. **It must be repeated (check H1) on the final build**, because the Monte Carlo and
search screens and any worker did not exist in that build.

```html
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">
<meta name="referrer" content="no-referrer">
```

- `'unsafe-inline'` for styles is a known compromise for the chart and graph libraries.
- If a library needs `'unsafe-eval'`, stop and tell the director; do not add it quietly.
- A `<meta>` policy cannot stop other sites framing the page (`frame-ancestors` is ignored there).
  The risk is low for an app with no login.

On Netlify or Cloudflare Pages the same policy can go in `public/_headers` with
`frame-ancestors 'none'`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`
added (also untested).

## 6. Questions for the director

1. N9 and N10 (section 2b): may the core owner add the missing limits tonight? It is a small
   change, but `src/core` is outside this branch. If not, they go in the limitations text.
   N4 and N5 (studio) and the rest of N1 and N3 can wait until after the submission. None blocks
   a release of a no-login, synthetic-data app, in the reviewer's judgement.
1a. Are invisible characters in labels (zero-width, tag characters) meant to stay accepted, or
   only the right-to-left marks the ruling named?
2. Is the commit author information as intended (F7)?
3. Will the submission make a privacy statement? If yes, section 4 must be run on the live URL.
