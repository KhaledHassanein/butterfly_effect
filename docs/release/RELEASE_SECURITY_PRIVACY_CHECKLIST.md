# Release security and privacy checklist (draft)

**What this is:** the security and privacy checks to pass before the public release, plus the
findings from a review of the repository as it stands today.
**Status:** DRAFT, 4 Dec 2026. Reviewed on `origin/main` at commit `38df34d`, before any engine,
storage, export or studio code existed; row F2a was added after the engine checkpoint `8a2dc24`
was reviewed. The runtime checks in section 3 are still `not run`: the studio is not on `main`.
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

## 5. Proposed Content Security Policy (untested)

GitHub Pages cannot send custom headers, so the policy has to be a tag in `index.html`, production
build only (the dev server needs inline scripts). **To be tested against the real build; it is
not known to work.**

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

1. May Kiro take F2 and F6 (and F3, F4) into `src/core` now?
2. Is the commit author information as intended (F7)?
3. Will the submission make a privacy statement? If yes, section 4 must be run on the live URL.
