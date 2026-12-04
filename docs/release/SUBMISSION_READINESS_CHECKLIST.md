# Submission readiness checklist (draft)

**What this is:** what the Kiroween 2026 submission needs, checked against the official rules,
with the evidence required and today's status.
**Status:** DRAFT, 4 Dec 2026. First written by the technical documentation specialist role
(AI-simulated) without access to the rules; rewritten by the lead after the rules page was opened.
This is a reading aid, **not legal advice**. The operator reads the rules before submitting.

## 1. Rules source

| URL | Opened | What was read |
|---|---|---|
| https://kiroween.devpost.com/rules | **Yes**, 4 Dec 2026 (page says "Updated November 16, 2026") | Sections 1 to 6 in full (dates, eligibility, how to enter, project and submission requirements, modifications, judging). Sections 7 to 15 (rights, prizes, legal terms) **not read** |
| https://kiroween.devpost.com/ | Downloaded, not reviewed | — |

Quotations below are from that page. "§" numbers are the rules' own sections.

## 2. Key facts from the rules

- **Deadline (§1):** Submission Period ends "December 4, 2026 (2:00 pm Pacific Time)" = 22:00 UTC
  = Sat 5 Dec 00:00 Cairo. "No extensions will be granted. Late Submissions will not be accepted."
- **Judging Period (§1):** 16 Dec 2026 to 29 Jan 2027 (1:00 pm Pacific). Winners "on or around
  February 3, 2027". The app must stay available "free of charge and without any restriction ...
  until the Judging Period ends" (§4, Testing).
- **No edits after the deadline (§5):** "Once the Submission Period has ended, you may not make
  any changes or alterations to your Submission".
- **Category (§4):** "Frankenstein: Stitch together a chimera of technologies into one app. Bring
  together seemingly incompatible elements to build something unexpectedly powerful."
- **Kiro (§4):** "Insufficient use of Kiro will result in disqualification at the Judges' sole
  discretion."
- **Truthfulness (§4, Functionality):** the project "must function as depicted in the video and/or
  expressed in the text description."
- **Judging (§6):** Stage One pass/fail (fits the theme, reasonably applies Kiro). Stage Two, five
  criteria at 20% each: Potential Impact; Technological Implementation (how thoroughly and
  skilfully Kiro is used); Design; Innovation/Idea; Presentation (the video). "Judges are not
  required to test the Project and may choose to judge based solely on the text description,
  images, and video".

## 3. Checklist

Status: Done / Not done / Pending verification / Operator action.

| # | Requirement (rules §) | Evidence needed | Status today | Owner |
|---|---|---|---|---|
| 1 | Registered on Devpost and joined the hackathon before the deadline (§1, §4) | "Join hackathon" done on the operator's account | Operator action (status unknown) | Operator |
| 2 | Eligibility (§3): age of majority; not resident in an excluded place. The named exclusions are Quebec, Argentina, Brazil, Italy, Philippines, Russia, Cuba, Iran, North Korea, Syria, Belarus, Crimea, the DNR and LNR regions, the United Arab Emirates and countries under comprehensive US sanctions. **Egypt is not in the named list.** The clause also excludes anywhere "local law prohibits participating or receiving a prize" | Operator's own confirmation; prize and tax terms (§8 onward, not read) | Operator action | Operator |
| 3 | Entrant type (§3): individual, team of at most 3, or organisation with one Representative | Chosen on the form | Operator action | Operator |
| 4 | New project (§4): "newly created by the Entrant after the start of the Hackathon Submission Period" (30 Oct 2026); standard frameworks, libraries and starter templates allowed; "must disclose any other pre-existing code or work" | First commit `01e6a95` is dated 4 Dec 2026. Disclosure line in the Devpost text: Vite scaffold, npm packages, and the starter asset kit and handoff brief (state when and how those were made) | Pending verification (operator confirms the origin and date of the asset kit and `BUILD_HANDOFF.md`) | Operator |
| 5 | Built with Kiro, enough to avoid disqualification (§4) | `KIRO_CONTRIBUTION_REGISTER.md`. On record: K1 specification and steering (`df40a98`); deterministic engine with 109 tests (`8a2dc24`, independently re-run). Kiro then reached its usage limit; Monte Carlo, optimiser and studio are Claude Code's. No hook | **Partly done.** Whether it is "sufficient" is the judges' decision | Operator |
| 6 | Write-up on how Kiro was used (§4). The rules list, as examples: IDE/CLI/Web/Crew, custom agents, agent hooks, spec-driven development (and how it compared with vibe coding), steering docs, MCP, property-based testing, Kiro powers | Draft text in `DEVPOST_DRAFT.md`, taken from the register. Only spec-driven development, steering and the engine implementation are claimed. Operator fills the credit figure and the Kiro surface used | Draft ready; operator slots open | Operator |
| 7 | `/.kiro` at the repository root, not in `.gitignore` (§4: "this could disqualify your submission") | `git ls-files .kiro` lists 6 files today; `git check-ignore .kiro` returns nothing. Re-run on `main` at release | Done today; re-check at release | Claude Code |
| 8 | Public GitHub repository (not GitLab or Bitbucket) with "all necessary source code, assets, and instructions" (§4) | Repo opened while logged out; final work merged to `main`; README has install and run steps | Pending verification (README is a placeholder) | Operator, Claude Code |
| 9 | Open-source licence file, "detectable and visible at the top of the repository page (in the About section)" (§4) | `LICENSE` at the repository root. **Missing today.** Draft and steps: `LICENSE_DRAFT.txt`, `LICENSE_NOTES.md`. Operator supplies the copyright holder; after the push, check that About shows "MIT license" | **Not done** (draft ready) | Operator, Claude Code |
| 10 | URL to the functional application; free and unrestricted until 29 Jan 2027 (§4) | Public URL, opened logged out; checks D1 to D10 in `DEPLOYMENT_STRATEGY.md`. No login is needed, so no credentials field | Not done | Operator |
| 11 | Text description of features and functionality, in English (§4) | Final Devpost text with every `[FILL]` and `[PENDING VERIFICATION]` tag resolved or its sentence deleted | Not done | Operator |
| 12 | Demo video (§4): "should be less than three (3) minutes"; shows "the Project functioning on the device for which it was built"; "uploaded to and made publicly visible on YouTube"; no third-party trademarks or copyrighted music without permission | YouTube link opened logged out; length under 3:00; real app on screen; own sound or none | Not done | Operator |
| 13 | Category and any bonus category identified (§4) | "Frankenstein" selected | Operator action | Operator |
| 14 | Third-party integrations authorised; open-source licences complied with (§4) | Direct dependency licences read from their `package.json`: cytoscape MIT, echarts Apache-2.0, zod MIT, lucide-react ISC, react MIT. Indirect dependencies `not verified`. No third-party API or data is used | Pending verification | Claude Code (C3) |
| 15 | Original work, solely owned by the entrant (§4) | Operator's confirmation, including for the asset kit | Operator action | Operator |
| 16 | Acceptance gates G1 to G9 (project rule, `BUILD_HANDOFF.md` §5) | `ACCEPTANCE_TEST_PLAN.md` results. Today on `main`: G1 pass; G2 met for the core at `8a2dc24`; G3 and G6 met at engine level with three open faults (`CORE_CHECKPOINT_REVIEW_CP1.md`); G4, G5, G7, G8, G9 not started on `main` | Not done | Claude Code |
| 17 | No secrets or personal data in the public repository (project rule) | `RELEASE_SECURITY_PRIVACY_CHECKLIST.md` section 3.1 on the release commit | Pending verification (clean today) | Claude Code |

### Optional bonus prizes (only if the core submission is complete)

| Bonus | Condition read in the rules (§4, §6) |
|---|---|
| Blog post | A public post about Kiro and the build, on a third-party blog platform, published during the Submission Period; it "must mention it is being written as part of the Kiroween 2026 hackathon"; URL on the form |
| Social Blitz | A public post that **starts** with `#KiroweenHackathon26`, says your favourite thing about Kiro and how it changed your approach, posted during the Submission Period; link on the form. Judged partly on "original thoughts vs AI writing", so the operator writes it personally |
| Best Startup Project | Founder confirmation, LinkedIn profile and startup website |
| Best Demo | No extra entry: highest Presentation score among the top 10% |
| Ghost of Kiroween Past, Student, Kiro Crew App | Apply only if true (2025 registration; all members students; a Kiro Crew app) |

## 4. Final-hour run-sheet

Start by 22:00 Cairo. Internal stop 23:00 Cairo. Official close 00:00 Cairo, with no late entries.

1. `main` is final; `npm run check` green locally and in CI; `LICENSE` present.
2. Deploy; note the public URL; run D1 to D10 in a private window.
3. Record the video from the real app (`DEMO_VIDEO_SCRIPT.md`); upload to YouTube as **Public**;
   open the link logged out; confirm it is under 3:00.
4. Fill the Devpost form from `DEVPOST_DRAFT.md`. For each `[PENDING VERIFICATION]` sentence: if
   its gate passed with a recorded command or screenshot, remove the tag; otherwise delete the
   whole sentence. Replace every `[FILL]` from a recorded source, or delete it.
5. **Save a Devpost draft early** (allowed by §5), then submit before 23:00 Cairo.
6. Open the submission logged out: repo link, live URL, video, category, text.
7. After the deadline: change nothing in the submission. Keep the URL live until 29 Jan 2027.

## 5. Do not

- Do not submit, deploy or publish the video without the operator's explicit go-ahead.
- Do not describe in the text or video anything the deployed app does not do (§4, Functionality).
- Do not state Kiro usage, test counts, hook runs or features that did not happen.
- Do not leave `[FILL]` or `[PENDING VERIFICATION]` in the submitted form.
- Do not quote the research documents' numbers as results; only engine output.
- Do not add `.kiro` to `.gitignore`; do not make the repository private; do not take the URL
  down before 29 Jan 2027.
- Do not force-push or rewrite pushed history.
