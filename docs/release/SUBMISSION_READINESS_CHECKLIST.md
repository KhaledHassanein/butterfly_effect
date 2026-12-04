# Submission readiness checklist (DRAFT)

What this is: a checklist of what the Kiroween 2026 submission needs, with evidence and status.
Status: DRAFT, 4 Dec 2026. Written by an AI-simulated technical documentation specialist role.

## Rules source

| URL | Opened? | What was read |
|---|---|---|
| https://kiroween.devpost.com/rules | **No** | Fetch failed: the host does not resolve from this session (blocked network domain). |
| https://kiroween.devpost.com/ | **No** | Same failure. Linked pages (dates, judges, resources) therefore not reachable either. |
| One web search (4 Dec 2026) | Yes, but secondary | Third-party listings only. One aggregator said registration and submission close 4 Dec 2026 and entrants must be of legal age in their country of residence. A different hackathon's Kiro rules (ElevenLabs-hosted) list YouTube, Vimeo, Facebook Video or Youku as video hosts. Neither is the official Kiroween 2026 text. |

**Rules page not accessible from this session; items below are taken from BUILD_HANDOFF.md
section 9 (operator's reading, "checked Dec 4 2026") and must be re-checked by the operator.**
Deadline per `BUILD_HANDOFF.md` section 0: Fri 4 Dec 2026 14:00 PST = 22:00 UTC = Sat 5 Dec 00:00
Cairo. Internal stop: 23:00 Cairo. Anything marked `[NOT READ - operator to confirm]` was not seen.
To fix this, allow `kiroween.devpost.com` in the session's network settings, or paste the rules.

## Checklist

Status values: Done / Not done / Pending verification / Operator action.

| # | Requirement | Source | Evidence needed | Status today | Owner |
|---|---|---|---|---|---|
| 1 | Project is new for the hackathon period; pre-existing work disclosed | Handoff section 9 ("new project", "disclose pre-existing work"); exact period `[NOT READ - operator to confirm]` | Git history from first commit `01e6a95` (4 Dec 2026); a disclosure line in the Devpost text (standard tools only: Vite scaffold, npm packages, original asset pack) | Pending verification | Operator |
| 2 | Substantial Kiro usage, written up truthfully | Handoff section 9 and section 4 ("insufficient Kiro use can disqualify") | `docs/KIRO_USAGE.md` filled from real records: K1 recorded (about 4.44 credits, Kiro's estimate); K2 and K3 not yet run; no hook has fired | Not done (K2, K3 outstanding) | Kiro, then operator |
| 3 | Root `.kiro` directory committed, not git-ignored | Handoff section 9 | `git ls-files .kiro` lists 6 files (checked 4 Dec 2026: 3 under `specs/computational-core/`, 3 under `steering/`); `git check-ignore .kiro` returns nothing. Re-run after K2 and K3 | Done today; re-check at release | Claude Code |
| 4 | Public GitHub repository | Handoff section 9 | Repo https://github.com/KhaledHassanein/butterfly_effect opened logged out; final code merged to `main` (open pull requests are not on `main`) | Pending verification | Operator |
| 5 | Approved open-source licence file | Handoff section 9; list of approved licences `[NOT READ - operator to confirm]` | `LICENSE` file at repo root. **Missing today.** `package.json` says MIT. Operator must supply the author name for the copyright line | Not done | Operator, then Claude Code |
| 6 | Public working URL, kept live through judging | Handoff section 9 | Deployed static Vite build; URL opened logged out in a clean browser; smoke check passes on it (G8, G9). No host chosen yet, nothing deployed | Not done | Operator |
| 7 | Public demo video under 3 minutes, on the permitted host | Handoff section 9 says public YouTube; permitted hosts `[NOT READ - operator to confirm]` | Video link opened logged out; length under 3:00 on the host; script `docs/release/DEMO_VIDEO_SCRIPT.md` | Not done | Operator |
| 8 | Submission text in English | Handoff section 9 | Final text in `docs/release/DEVPOST_DRAFT.md`, all `[FILL]` and `[PENDING VERIFICATION]` tags resolved or removed | Not done | Operator |
| 9 | Category: Frankenstein | Handoff header and section 9; category definition `[NOT READ - operator to confirm]` | Category selected on the form; framing is stitching separate techniques into one studio | Pending verification | Operator |
| 10 | Third-party assets and licences | Handoff section 9 ("third-party integrations must be authorized") | Runtime dependencies from `package.json`: cytoscape, echarts, zod, lucide-react, react, react-dom. Licences of the direct dependencies read from their `package.json` files: cytoscape MIT, echarts Apache-2.0, zod MIT, lucide-react ISC, react MIT; indirect dependencies `not verified` (see `RELEASE_SECURITY_PRIVACY_CHECKLIST.md`). Original SVG and WAV assets in `assets/`: handoff says original, no third-party artwork or music | Pending verification | Claude Code (C3) |
| 11 | Regional eligibility (operator is in Egypt) and age | Not read. Only a third-party listing mentions legal age of majority | Written confirmation from the official rules that Egypt is eligible, and any prize or tax terms | Operator action | Operator |
| 12 | Devpost registration and account | Handoff section 0, step 4 | Registered Devpost account, hackathon joined | Operator action (status unknown) | Operator |
| 13 | Team and entrant details | `[NOT READ - operator to confirm]` | Entrant name, team members, contact email entered on the form. No personal details in the public repo | Operator action | Operator |
| 14 | Kiro credit request / balance | Third-party listing mentioned a 1 Dec 2026 credit request deadline; not official | Balance checked; K2 and K3 affordable (about 50 total, about 4.44 used) | Operator action | Operator |
| 15 | Optional bonus items (blog, social) | Handoff section 9: only if core submission complete; conditions `[NOT READ - operator to confirm]` | None unless the rules text is read | Not done (optional) | Operator |
| 16 | All acceptance gates G1 to G9 | Handoff section 5 | `docs/BUILD_STATUS.md` gate table. Today: G1 pass; G2 to G9 not started | Not done | Claude Code, Kiro |
| 17 | No secrets, no personal data in the public repo | Project rule 6 and 7 | Scan of tracked files before the final push | Pending verification | Claude Code |

## Final hour run-sheet

Start no later than 22:00 Cairo. Internal stop 23:00 Cairo. Official deadline 00:00 Cairo.

1. Confirm `main` is final and `npm run check` is green; CI green on GitHub.
2. Deploy the static build; note the public URL.
3. Smoke check on the public URL in a clean browser profile: load the example, see the graph,
   run an intervention, run Monte Carlo and the optimiser if they are shipped.
4. Record the video from the real app (script and checklist: `docs/release/DEMO_VIDEO_SCRIPT.md`).
5. Upload the video as public; open the link logged out; confirm length under 3:00.
6. Fill Devpost from `docs/release/DEVPOST_DRAFT.md`: remove every `[FILL]` and every
   `[PENDING VERIFICATION]` tag that is not true, or delete the sentence it sits on.
7. Submit before 23:00 Cairo, not at the deadline.
8. Open the submission page logged out and check: repo link, live URL, video plays, category,
   text matches what was built.

## Do not

- Do not submit, deploy or publish the video without the operator's explicit go-ahead.
- Do not state any Kiro usage, test count, hook run or feature that did not actually happen.
- Do not leave `[FILL]` or `[PENDING VERIFICATION]` text in the submitted form.
- Do not use the research documents' numbers as demo results; only engine output.
- Do not force-push, rewrite pushed history or commit secrets.
- Do not take down the live URL before judging ends (end date `[NOT READ - operator to confirm]`).
- Do not rely on this file for rule details; it was written without access to the rules page.
