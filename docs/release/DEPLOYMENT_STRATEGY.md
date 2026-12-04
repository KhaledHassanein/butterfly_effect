# Deployment strategy (draft)

**What this is:** the plan for putting the static React/Vite build on a public URL for judging.
**Status:** 4 Dec 2026, about 13:40 UTC. **GitHub Pages is approved by the director as the primary
host. Nothing has been deployed; deployment still needs the director's explicit go-ahead**
(`CLAUDE.md` hard rule 7). No workflow file has been added by this branch. Section 9 is the final
configuration guidance.
**Written by:** Claude Code (release lead).

## 1. What is being deployed

- A static site: the `dist/` folder produced by `npm run build`. No server, no database, no login,
  no environment variables, no secrets.
- `vite.config.ts` already sets `base: './'` (relative paths), so the build can be served from a
  sub-folder such as `/butterfly_effect/` without changes.
- Everything is computed in the visitor's browser. The host only serves files.

## 2. Recommendation

| Role | Host | Why |
|---|---|---|
| **Primary** | **GitHub Pages**, deployed by a manually started GitHub Actions workflow | The repository is already public on GitHub, so there is no new account, no payment and no extra service to authorise. The live site is built from a known commit by the same `npm ci` + `npm run check` gate as CI |
| **Fallback** | Netlify Drop or Cloudflare Pages "direct upload" (drag the `dist/` folder into the browser) | Takes minutes if the Pages workflow fails near the deadline. Also allows a `_headers` file (security headers), which GitHub Pages does not |

Expected primary URL: `https://khaledhassanein.github.io/butterfly_effect/`
**[PENDING VERIFICATION: the URL exists only after the operator enables Pages and the first deploy
succeeds.]**

Not recommended for this deadline: a custom domain (DNS delay), any host needing a server or
build secrets, and Neon or any backend (`BUILD_HANDOFF.md` section 8: only after P0 is verified).

Free-tier terms of every host change. The operator should confirm at sign-in that the chosen host
is free for this use and needs no card **[NOT CHECKED in this session]**.

## 3. Primary path: GitHub Pages, step by step

One-time operator set-up (about 2 minutes):

1. GitHub → repository → **Settings → Pages → Build and deployment → Source: "GitHub Actions"**.
2. Merge the workflow below to `main` by pull request (it is a config file, Claude Code's path).

Proposed file `.github/workflows/deploy.yml`. The ready-to-copy draft is
`docs/release/github-pages-deploy.workflow.draft.yml` (inactive where it sits; **nothing is added
under `.github/` by this pull request**). Shown here for review:

```yaml
# Manual deployment of the static build to GitHub Pages.
# Starts only when the operator clicks "Run workflow": nothing deploys on a push.
name: Deploy to GitHub Pages
on:
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  build:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci --no-audit --no-fund
      - run: npm run check            # typecheck + lint + tests + production build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

Action versions follow GitHub's own starter workflow for static Pages sites
(`actions/starter-workflows`, `pages/static.yml`, read 4 Dec 2026): `checkout@v4`,
`configure-pages@v5`, `upload-pages-artifact@v3`, `deploy-pages@v5`. The draft file also includes
the `configure-pages` step. The workflow has **not been run** on this repository.

Release-day sequence:

1. Feature freeze. `main` is green in CI at the release commit.
2. Tag it: `git tag v1.0.0 && git push origin v1.0.0` (a tag is not a history rewrite).
3. GitHub → **Actions → Deploy to GitHub Pages → Run workflow** on `main`.
4. Wait for both jobs to go green, then run the post-deploy checks in section 5.
5. Put the URL in the README and the Devpost form.

## 4. Fallback path: upload the folder by hand

1. On the operator's PC, at the release commit: `npm ci`, then `npm run check`.
2. Open the fallback host in a browser, sign in, drag the `dist` folder onto the upload area.
3. Copy the URL it gives, then run the post-deploy checks in section 5.
4. Record in `docs/BUILD_STATUS.md` which commit was uploaded, because a hand upload is not tied
   to a commit automatically.

## 5. Post-deploy checks (on the public URL, not localhost)

Run in a private browser window so no cached files or saved models hide a fault.

| # | Check | Pass when |
|---|---|---|
| D1 | Page loads from the sub-path | No blank page; DevTools Console shows no errors; Network shows no 404 |
| D2 | Assets | Logo, hero and favicon appear (paths resolve under `/butterfly_effect/`) |
| D3 | One-click example | The example loads and a simulation runs **[depends on C1]** |
| D4 | Worker | Monte Carlo runs and can be cancelled; the worker script is fetched with status 200 **[depends on C1; a Vite worker under a relative base is the most likely thing to break]** |
| D5 | Import and export | A model file exported from the live site can be imported again |
| D6 | Hard reload and direct link | Ctrl+F5 on the URL still loads (no client-side route that 404s) |
| D7 | Offline after load | With DevTools "Offline" ticked after the first load, a simulation still runs (gate G8: no network needed for the core) |
| D8 | No third-party requests | Network tab lists only the site's own origin |
| D9 | Second browser and a phone | Loads and runs in one Chromium browser, Firefox or Safari, and one mobile screen |
| D10 | Logged-out check | The URL opens in a browser that is not signed in to GitHub |

Any failure in D1 to D7 or D10 blocks submission of that URL.

## 6. Things specific to static hosting

- **Security headers.** GitHub Pages cannot send custom response headers. A Content Security
  Policy would have to be a `<meta http-equiv>` tag in `index.html`; details and the proposed
  policy are in `RELEASE_SECURITY_PRIVACY_CHECKLIST.md`. On the fallback hosts a `public/_headers`
  file can carry it instead.
- **Caching.** Vite gives built files hashed names, so a new deploy is picked up on reload.
  `index.html` may be cached for a few minutes by the host; wait and hard-reload before judging a
  deploy as failed.
- **Folder name clash to check.** Vite writes its bundles into `dist/assets/`, and the served
  asset kit is also `public/assets/` → `dist/assets/`. The two merge into one folder. This works
  as long as no file names collide; confirm by listing `dist/assets` after the build.
- **Source maps.** The repository is public, so source maps reveal nothing new. Leaving Vite's
  default (none in production) is fine.
- **Social preview.** `social/cover.svg` must be converted to PNG for sites that need a raster
  image (`BUILD_HANDOFF.md` section 7). Operator or C3 task.

## 7. Keeping it live through judging

- The deploy workflow runs only by hand, so later pushes to `main` cannot change or break the
  judged site.
- The rules require the project to stay available "free of charge and without any restriction"
  until the Judging Period ends: **29 Jan 2027**. Do not rename the repository, make it private or
  disable Pages before then.
- **Rollback:** run the workflow again from the last good tag (Actions → Run workflow → choose the
  tag), or re-upload the previous `dist` on the fallback host.
- If the primary URL fails after submission, first try to restore it (re-run the workflow from
  the release tag). The rules do not allow changing the submission after the deadline, so
  the submitted link cannot be edited: contact the hackathon manager through Devpost instead.
  This makes D1 to D10 before submission the real safeguard.

## 8. Decisions

1. GitHub Pages as primary host: **approved, 4 Dec 2026.**
2. Adding `.github/workflows/deploy.yml`: follows from 1; done by a pull request of its own
   (section 9, step 2), merged by the director.
3. Fallback host: still to choose, and an account must exist before the final hour.

## 9. Final configuration guidance for GitHub Pages

### 9.1 What was tried, and what was not

Tried on 4 Dec 2026 in this cloud container (not on GitHub): a production build of the studio
branch (`966f9e1`, deterministic studio only) was served under the path `/butterfly_effect/`, as
Pages will serve it, and opened in Chromium (`evidence/pages-subpath-probe.cjs.txt`).

| Check | Result |
|---|---|
| Page loads from the sub-path; scripts, styles and images resolve (the build uses relative paths, `base: './'`) | Pass |
| Example loads (fingerprint `efb1b603` on the page); all six stages open | Pass |
| Reload on the URL | Pass |
| Requests to any other origin; HTTP errors; console errors | None |
| Same visit with the proposed security tag in `index.html` | Pass, no violation |
| Build size | About 2.1 MB; three script files near 0.5 MB each (Vite prints a size warning; it is not an error) |

**Not tried:** the workflow on GitHub; the real `github.io` address; the final integrated build
(Monte Carlo, the search, any worker); a second browser; a phone. So this is level 2 evidence for
the hosting set-up only, and D1 to D10 remain to be run on the public URL.

### 9.2 Settings, in order (director, about 5 minutes)

1. Repository **Settings → Pages → Build and deployment → Source: "GitHub Actions"**. Do not
   choose "Deploy from a branch": that would publish the source folder, not the build.
2. Copy `docs/release/github-pages-deploy.workflow.draft.yml` to `.github/workflows/deploy.yml`
   in a small pull request of its own; CI green; the director merges it. Adding the file deploys
   nothing: it only runs when started by hand.
3. Only after the final release commit is on `main` and the director says go:
   **Actions → "Deploy to GitHub Pages" → Run workflow → branch `main`** (or the release tag).
4. When both jobs are green, the address is shown on the run page and under Settings → Pages.
   Expected: `https://khaledhassanein.github.io/butterfly_effect/`.
5. **Settings → Pages → "Enforce HTTPS"** ticked (check H2).
6. Run D1 to D10 in a private window. Only then put the address in the README and on Devpost.

### 9.3 Things that go wrong on Pages, and what this project already does about each

| Risk | Status here |
|---|---|
| Blank page because files are requested from the site root | Avoided: relative base; tried under the sub-path (9.1) |
| Files or folders starting with `_` are skipped by the old branch-based publishing | Does not apply to the Actions method; the build has no such file anyway |
| First run asks for approval of the `github-pages` environment, or fails with "Pages not enabled" | Step 1 must be done before step 3. If the run waits for approval, the director approves it on the run page |
| A link to a deep address returns "not found" | The studio has one page and no address-based routing (verified by reload only) |
| The address without the final `/` | GitHub redirects it to the address with `/` **[NEEDS SOURCE: not checked here; confirm in D6]** |
| A worker script fails to load under the sub-path | **Cannot be judged yet:** the studio branch has no worker. If integration adds one, D4 is the check that matters most |
| Old files shown after a new deployment | Script and style files have hashed names; `index.html` may be cached for some minutes. Wait, then hard-reload |
| Later pushes change what judges see | Cannot happen: the workflow starts only by hand |
| Node version | The workflow uses Node 22; the project needs 22.12 or newer. The local machines use Node 26. Both passed the gate on the engine branch (this container on 22, the local run on 26) |

### 9.4 Before pressing "Run workflow"

- [ ] Final commit on `main`, CI green on that exact commit, `LICENSE` present, `.kiro/` tracked.
- [ ] `vite.config.ts` still has `base: './'`.
- [ ] Decision taken on the security tag (ship it only if check H1 passes on the final build).
- [ ] Fallback account ready (section 4).
- [ ] The director's go-ahead is recorded.
