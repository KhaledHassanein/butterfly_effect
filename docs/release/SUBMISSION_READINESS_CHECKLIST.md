# Submission readiness checklist (draft)

**What this is:** what the Kiroween 2026 submission needs, checked against the official rules,
with the evidence required and today's status.
**Status:** DRAFT, updated 4 Dec 2026 about 14:30 Cairo (deadline day). `main` is still `8a2dc24`
(deterministic engine only). The full engine (including seeded Monte Carlo and the budget-constrained
optimiser) is published on branch `claude/core-completion` (`43f819a`; 404 tests in 24 files,
`npm run check` exit 0, re-run independently by the release lead on 4 Dec 2026 at 14:12 Cairo on
Windows 11, Node 26; to be recorded in `CORE_CHECKPOINT_REVIEW_FINAL.md`; synthetic fixtures only) but is
**not merged to `main`**. The studio is on the unmerged branch `claude/c1-parallel-studio` (still
`966f9e1`) and is bound to the deterministic path only; Monte Carlo and the optimiser are **not
integrated in the studio**. A local session is now authorised to integrate the complete engine into
the studio and to prepare a "Living Observatory" interaction design; that work has no evidence yet.
Pull requests: #5 engine (open), #3 studio (draft), #4 release drafts (draft). Nothing below counts as
"in the app" until it is merged, deployed and seen in a browser. Merges are the project director's
decision only.
**Director decisions of 4 Dec 2026 that change rows below:** GitHub Pages is approved as the primary
host (rows 10, step 4; **not deployed**, needs explicit go-ahead). The licence copyright holder is
**still pending** (row 9; no name is filled in). The shop demonstration objective is being corrected,
so **every shop figure in any document is provisional until recomputed**. The core owner will fix two
workload limits (uncapped objectives and constraints; a parameter-only model that escapes the work cap)
before pull request #5 merges; not yet published, so `43f819a` is not the final engine commit.
First written by the technical documentation specialist role
(AI-simulated) without access to the rules; rewritten by the lead after the rules page was opened.
This is a reading aid, **not legal advice**. The operator reads the rules before submitting.

## 1. Rules source

| URL | Opened | What was read |
|---|---|---|
| https://kiroween.devpost.com/rules | **Yes**, 4 Dec 2026 (page says "Updated November 16, 2026") | Sections 1 to 6 in full, read earlier by the lead (dates, eligibility, how to enter, project and submission requirements, modifications, judging). Sections 7 to 15 (rights, prizes, publicity, legal terms) and section 4 again, read in full on 4 Dec 2026 by the competition compliance reviewer (AI-simulated role) from the saved page text, not the live page; quotations in section 2a were checked character for character against that copy. The Devpost Terms of Service and Privacy Policy that §14 and §15 incorporate by reference were **not opened** |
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

## 2a. Rules sections 7 onward: what matters for us

Quotations are exact. This is a reading aid, not legal advice.

| Topic (§) | Exact words | What we must do |
|---|---|---|
| Ownership and licence to sponsor (§7) | "All Submissions remain the intellectual property of the individuals or organizations that developed them." and "the Sponsor will have a fully paid, non-exclusive license to use such entry for judging the entry." | Nothing to sign; the operator keeps ownership. The open-source licence (row 9) is a separate, public grant |
| Warranty on content (§7) | "submitted content is not copyrighted, protected by trade secret or otherwise subject to third party intellectual property rights or other proprietary rights, including privacy and publicity rights, unless entrant is the owner of such rights or has permission from their rightful owner to post the content" | Operator confirms rights in every asset, including AI-assisted images and audio (row 15) |
| Sole ownership (§4) | "be solely owned by you, your Team, your Organization with no other person or entity having any right or interest in it" | Operator confirms for AI-assisted material; the rules read do not say how AI-generated output is treated (not verified) |
| Open-source use (§4) | "provided the Entrant complies with applicable open source licenses" | Keep licence notices for dependencies (row 14) |
| Publicity (§10) | "Entrant consents to the promotion and display of the Entrant’s Submission, and to the use of personal information about themselves for promotional purposes" and, in §7, use of "name, likeness, voice and image" "during the Hackathon Submission Period and for three years thereafter" | Operator accepts this on entering; do not put private details in the video, text or repository |
| Prize verification (§8) | "THE AWARD OF A PRIZE TO A POTENTIAL WINNER IS SUBJECT TO VERIFICATION OF THE IDENTITY, QUALIFICATIONS AND ROLE OF THE POTENTIAL WINNER IN THE CREATION OF THE SUBMISSION." | The operator must be able to state their own role truthfully; the disclosure must match it |
| Tax and forms (§8) | "residents of other countries may be required to provide a completed W-8BEN form." and "Winners are also responsible for complying with foreign exchange and banking regulations in their respective jurisdictions" and "The Sponsor, Devpost, and/or Prize provider reserves the right to withhold a portion of the prize amount to comply with the tax laws of the United States or other Sponsor jurisdiction, or those of a winner’s jurisdiction." | Operator (Egypt) checks their own tax, exchange and banking position before accepting any prize. Not decided here |
| Eligibility by place (§3) | "where the laws of the United States or local law prohibits participating or receiving a prize in the Hackathon" | Egypt is not in the named list (row 2); operator confirms local law |
| Kiro regional limits (§4) | "Entrants are solely responsible for reviewing and complying with all applicable regional restrictions, including without limitation any restrictions on AI model availability and usage" | Operator checks that the Kiro features used were available in their region (new row 5a) |
| Multiple submissions (§4) | "each Submission must be unique and substantially different from each of the Entrant’s other Submissions" | Submit once only |
| Team (§4) | "Teams of Eligible Individuals, maximum 3 participants per team" and "they must appoint and authorize one individual (the “Representative”)" | The rules read set no rule on changing team members after entry (not mentioned). Choose entrant type before submitting (row 3) |
| Rule changes (§11) | "The terms and conditions of the Official Rules are subject to change at any time" and "If at any time prior to the deadline, an Entrant or prospective Entrant believes that any term in the Official Rules is or may be ambiguous, they must submit a written request for clarification." | Re-read the live page before submitting; any ambiguity (for example AI-generated assets) needs a written question before the deadline |
| Disqualification (§11) | "to disqualify any individual or Entrant if it finds to be actually or presenting the appearance of tampering with the entry process or the operation of the Hackathon or to be acting in violation of these Official Rules" | Follow the rules to the letter; no late edits (§5) |

## 3. Checklist

Status: Done / Not done / Pending verification / Operator action.

| # | Requirement (rules §) | Evidence needed | Status today | Owner |
|---|---|---|---|---|
| 1 | Registered on Devpost and joined the hackathon before the deadline (§1, §4) | "Join hackathon" done on the operator's account | Operator action (status unknown) | Operator |
| 2 | Eligibility (§3): age of majority; not resident in an excluded place. The named exclusions are Quebec, Argentina, Brazil, Italy, Philippines, Russia, Cuba, Iran, North Korea, Syria, Belarus, Crimea, the DNR and LNR regions, the United Arab Emirates and countries under comprehensive US sanctions. **Egypt is not in the named list.** The clause also excludes anywhere "local law prohibits participating or receiving a prize" | Operator's own confirmation. Prize, tax and exchange terms (§8) are quoted in section 2a; the operator checks them | Operator action | Operator |
| 3 | Entrant type (§3): individual, team of at most 3, or organisation with one Representative | Chosen on the form | Operator action | Operator |
| 4 | New project (§4): "newly created by the Entrant after the start of the Hackathon Submission Period" (30 Oct 2026); standard frameworks, libraries and starter templates allowed; "must disclose any other pre-existing code or work" | First commit `01e6a95` is dated 4 Dec 2026. Disclosure line in the Devpost text: Vite scaffold, npm packages, and the starter asset kit and handoff brief (state when and how those were made) | Pending verification (operator confirms the origin and date of the asset kit and `BUILD_HANDOFF.md`) | Operator |
| 5 | Built with Kiro, enough to avoid disqualification (§4) | `KIRO_CONTRIBUTION_REGISTER.md`. On record: K1 specification and steering (`df40a98`); Kiro wrote deterministic engine tasks 1 to 7 (`8a2dc24`, on `main`, independently re-run) and unfinished work later recovered unchanged in `bf24b08` (branch `kiro/k2a-recovery-snapshot`, not merged alone). Kiro then reached its usage limit. Claude Code wrote tasks 8 to 11 (random streams, statistics, Monte Carlo, optimiser), the corrections to the recovered work, the final corrections at `43f819a`, and the studio. Kiro wrote none of tasks 8 to 11 or the final corrections. Kiro's credit figure stays "unverified" (director's ruling). No hook | **Partly done.** Whether it is "sufficient" is the judges' decision. Text must not credit Kiro with tasks 8 to 11 or the studio | Operator |
| 5a | Other AI tools. The operator's account (not verifiable from git): ChatGPT, Gemini, Google Stitch and AI Studio, and Claude Code were also used (details in row 5b) | The rules read do not mention this: nothing restricts or requires disclosure of AI tools other than Kiro. The only AI-related duties found are the Kiro regional restriction (§4, quoted in 2a), "Insufficient use of Kiro will result in disqualification at the Judges’ sole discretion." (§4) and the Technological Implementation question "Was there a thoughtful strategy to AI development?" (§6). So: describe Kiro's share accurately (row 5) and disclose the rest honestly (row 5b); never present the whole build as Kiro's | Operator confirms Kiro features used were available in their region (**not verified**) | Operator |
| 5b | AI-assisted and third-party material disclosure | `AI_ASSISTED_DISCLOSURE.md` (being written by another specialist; referenced, not reviewed here). What the rules require: "Participants may use standard development resources, including frameworks, libraries, starter templates, but must disclose any other pre-existing code or work incorporated into the Project." (§4) and "If a Project integrates any third-party SDK, APIs and/or data, Entrant must be authorized to use them in accordance with any terms and conditions or licensing requirements of the tool." (§4). Only material **actually in the final release** is claimed; items not committed (for example images that were only on the operator's PC) are not claimed. The tool list is the operator's account, not verifiable from git | Pending verification (disclosure not yet reviewed against the final release contents) | Operator |
| 6 | Write-up on how Kiro was used (§4). The rules list, as examples: IDE/CLI/Web/Crew, custom agents, agent hooks, spec-driven development (and how it compared with vibe coding), steering docs, MCP, property-based testing, Kiro powers | Draft text in `DEVPOST_DRAFT.md`, taken from the register. Only spec-driven development, steering and Kiro's engine tasks 1 to 7 plus recovered work (`bf24b08`) are claimed for Kiro; tasks 8 to 11 and the corrections are credited to Claude Code. Operator fills the credit figure and the Kiro surface used | Draft ready; operator slots open | Operator |
| 7 | `/.kiro` at the repository root, not in `.gitignore` (§4: "this could disqualify your submission") | `git ls-files .kiro` lists 6 files today; `git check-ignore .kiro` returns nothing. Re-run on `main` at release | Done today; re-check at release | Claude Code |
| 8 | Public GitHub repository (not GitLab or Bitbucket) with "all necessary source code, assets, and instructions" (§4: "must contain all necessary source code, assets, and instructions required for the project to be functional") | Repo opened while logged out; final work merged to `main` (today `main` lacks the full engine and the studio, see section 3a); README has install and run steps | Pending verification (README is a placeholder; engine and studio are on unmerged branches) | Operator, Claude Code |
| 9 | Open-source licence file, "detectable and visible at the top of the repository page (in the About section)" (§4) | `LICENSE` at the repository root. **Missing today.** Draft and steps: `LICENSE_DRAFT.txt`, `LICENSE_NOTES.md`. Operator supplies the copyright holder (**still pending on 4 Dec 2026; never filled in by agents**); after the push, check that About shows "MIT license" | **Not done** (draft ready) | Operator, Claude Code |
| 10 | URL to the functional application; free and unrestricted until 29 Jan 2027 (§4) | GitHub Pages approved as primary host (director, 4 Dec); **not deployed**, go-ahead needed. Public URL, opened logged out; checks D1 to D10 in `DEPLOYMENT_STRATEGY.md`. No login is needed, so no credentials field | Not done | Operator |
| 11 | Text description of features and functionality, in English (§4) | Final Devpost text with every `[FILL]` and `[PENDING VERIFICATION]` tag resolved or its sentence deleted | Not done | Operator |
| 12 | Demo video (§4): "should be less than three (3) minutes"; shows "the Project functioning on the device for which it was built"; "uploaded to and made publicly visible on YouTube"; no third-party trademarks or copyrighted music without permission | YouTube link opened logged out; length under 3:00; real app on screen; own sound or none | Not done | Operator |
| 13 | Category and any bonus category identified (§4) | "Frankenstein" selected | Operator action | Operator |
| 14 | Third-party integrations authorised; open-source licences complied with (§4) | Direct dependency licences read from their `package.json`: cytoscape MIT, echarts Apache-2.0, zod MIT, lucide-react ISC, react MIT. Indirect dependencies `not verified`. No third-party API or data is used | Pending verification | Claude Code (C3) |
| 15 | Original work, solely owned by the entrant (§4) | Operator's confirmation, including for the asset kit and any AI-assisted images or audio (see 2a, sole ownership and warranty on content) | Operator action | Operator |
| 16 | Acceptance gates G1 to G9 (project rule, `BUILD_HANDOFF.md` §5) | `ACCEPTANCE_TEST_PLAN.md` results (none recorded yet). Engine level, `claude/core-completion` `43f819a`: typecheck, lint, 404 tests in 24 files and build, exit 0, re-run by the release lead (4 Dec 2026, 14:12 Cairo, Node 26; synthetic fixtures); independent audit roles passed the engine with notes, and the final regression review found no critical or major finding. Studio, `claude/c1-parallel-studio`: its own report claims 486 unit and 115 Playwright tests, **not re-run by the release lead**. G4 (Monte Carlo) and G5 (optimiser) have no browser evidence because the studio does not expose them. G3, G6 and G7 deterministic path: branch evidence only. G8, G9: not started | Not done | Claude Code |
| 17 | No secrets or personal data in the public repository (project rule) | `RELEASE_SECURITY_PRIVACY_CHECKLIST.md` section 3.1 on the release commit | Pending verification (clean today) | Claude Code |

### Optional bonus prizes (only if the core submission is complete)

| Bonus | Condition read in the rules (§4, §6) |
|---|---|
| Blog post | A public post about Kiro and the build, on a third-party blog platform, published during the Submission Period; it "must mention it is being written as part of the Kiroween 2026 hackathon"; URL on the form |
| Social Blitz | A public post that **starts** with `#KiroweenHackathon26`, says your favourite thing about Kiro and how it changed your approach, posted during the Submission Period; link on the form. Judged partly on "original thoughts vs AI writing", so the operator writes it personally |
| Best Startup Project | Founder confirmation, LinkedIn profile and startup website |
| Best Demo | No extra entry: highest Presentation score among the top 10% |
| Ghost of Kiroween Past, Student, Kiro Crew App | Apply only if true (2025 registration; all members students; a Kiro Crew app) |

## 3a. Merge order before release

Nothing here is merged by this document or by the reviewer. Each merge is the director's decision, and
CI (`npm run check`) must be green on the result.

| Order | What must reach `main` | Blocker today |
|---|---|---|
| 1 | `claude/core-completion` (full engine, `43f819a`, PR #5) | Director's merge, with CI green. The two earlier open decisions are now **decided** (final checkpoint in `docs/ENGINE_HANDOVER.md`): the 5x10^7 work cap is kept **provisionally** (director, 4 Dec: the core owner also fixes two workload limits before the merge, so the merge commit will differ from `43f819a`), subject to browser responsiveness and cancellation tests (measured 6.4 to 10.5 s per 5x10^7 units in Node on one laptop, never in a browser); an optimisation with no budget is allowed and the interface must show "No budget constraint", never the number 9007199254740991 |
| 2 | `claude/c1-parallel-studio` (studio, `966f9e1`, PR #3 draft), after the local integration session has bound the complete engine into it | Should follow step 1 and be re-checked on top of it (not verified that the two merge cleanly). Its browser tests have not been re-run by the release lead. Its report lists 4 expected failures with defect ids (D-01, wrong variables named in a cycle error, is an engine fault that the handover says is fixed on `claude/core-completion`) |
| 3 | Integration of Monte Carlo and the optimiser into the studio (inside the web worker) | Authorised locally, no evidence yet. Needs steps 1 and 2, a UI, and real-browser evidence (acceptance cases G4-6, G4-9, G5-4, G5-5, G5-10, G4-12 to G4-14, G5-11, G5-12). The interface must also show a notice whenever `failedRuns.total > 0`, an "unavailable" row for `pairedDifferenceUnavailable`, and "No budget constraint". Bit-identical results across browsers are expected, never tested |
| 4 | `LICENSE` (checklist row 9) | Operator supplies the copyright holder |
| 5 | README with install and run steps (row 8) | Must describe only what the merged app does |
| 6 | Deploy workflow and public URL (row 10) | Needs steps 1 and 2 on `main`; deploy only on the operator's go-ahead |

If step 3 does not finish, use the fallback below. Do not hold steps 4 to 6 for it.

## 3b. What can be claimed if integration does not finish

The rules (§4, Functionality) require the project to "function as depicted in the video and/or
expressed in the text description". So:

- The text, images and video describe **only what the deployed app does**: today at best the
  deterministic path (load the example, simulate, graph, interventions, compare), and only once the
  studio is merged, deployed and re-observed.
- Seeded Monte Carlo and the budget-constrained optimiser may be described only as **tested library
  code in the repository** (engine level, 404 tests in 24 files, synthetic fixtures), and the text must say they
  are **not in the app's interface**. The video must not show or imply them. Do not write that the app
  "runs Monte Carlo" or "finds the best plan" without browser evidence.
- Claims stay conditional on the model's assumptions; the numbers come from synthetic fixtures; shop figures are provisional until recomputed with the corrected objective; no
  validation against real data. The audits were done by AI-simulated auditor roles, not human auditors.
- The demo order the director set (guided experiment, actual intervention consequences, uncertainty
  exploration, constrained decision search) must be cut to the steps the deployed app really has.

## 4. Final-hours run-sheet

Plan from 14:30 Cairo. Internal stop 23:00 Cairo. Official close 00:00 Cairo, with no late entries.
**Every step below needs the project director's (operator's) explicit go-ahead before it starts**:
merges, deployment, publishing the video and submitting are never done on this plan's authority.
Times are estimates, not measurements. If a step overruns, apply the cut rule in the last column
rather than shortening the later steps.

| Step | Cairo time | What happens | Evidence to record | If it overruns |
|---|---|---|---|---|
| 1 | 14:30 to 15:15 | Director reviews and merges the engine (PR #5, `43f819a`) into `main`; CI green; pull `main` | CI run link; `npm run check` count on the merge commit | Nothing else can start. If not merged by 15:30, tell the director the schedule is at risk |
| 2 | 15:15 to 18:45 | Studio integration of the complete engine (local session), then director merges the studio (PR #3) after `npm run check` and the studio's browser tests pass on top of `main`. `LICENSE` and the README (checklist rows 8 and 9) are prepared in parallel by other roles | Merge commit; real count of passing tests | If the merge is not done by 18:45, fall back to section 3b: deterministic path only |
| 3 | 18:45 to 19:45 | Browser evidence for Monte Carlo and the optimiser: G4-6, G4-9, G4-8, G5-4, G5-5, G5-10, plus G4-12 to G4-14, G5-11, G5-12 (screenshots, console free of errors, cancel and responsiveness, time of the largest search) | One screenshot or recorded command per case in `ACCEPTANCE_RESULTS.md` | Hard decision at 19:45: any of these cases not passed means that feature is cut from the app, the video and the text (section 3b) |
| 4 | 19:45 to 20:30 | Deployment to the public URL; D1 to D10 in a private window | URL; D1 to D10 results | The video is recorded from the production build if the URL is not live by 20:30 (as the video script allows) |
| 5 | 20:30 to 21:30 | Record the video from the real app (`DEMO_VIDEO_SCRIPT.md`, full or cut version by what passed in step 3); upload to YouTube as **Public**; open the link logged out; confirm it is under 3:00. Save a Devpost draft early (allowed by §5) while the upload processes | Export length; logged-out screenshot of the video page | One take only after 21:15; use the shortest cut that is true |
| 6 | 21:30 to 22:30 | Fill the Devpost form from `DEVPOST_DRAFT.md`. For each `[PENDING VERIFICATION]` sentence: if its gate passed with a recorded command or screenshot, remove the tag; otherwise delete the whole sentence. Replace every `[FILL]` from a recorded source, or delete it. Submit by 22:30 | Submission confirmation | Submit what is true by 22:30; extra polish is not worth a late entry |
| 7 | 22:30 to 23:00 | Open the submission logged out: repo link, live URL, video, category, text. Buffer for a problem | Logged-out check | Internal stop at 23:00; the last hour to midnight is a reserve, not working time |

After the deadline: change nothing in the submission (§5). Keep the URL live until 29 Jan 2027.

## 5. Do not

- Do not submit, deploy or publish the video without the operator's explicit go-ahead.
- Do not describe in the text or video anything the deployed app does not do (§4, Functionality).
- Do not state Kiro usage, test counts, hook runs or features that did not happen.
- Do not leave `[FILL]` or `[PENDING VERIFICATION]` in the submitted form.
- Do not quote the research documents' numbers as results; only engine output.
- Do not add `.kiro` to `.gitignore`; do not make the repository private; do not take the URL
  down before 29 Jan 2027.
- Do not force-push or rewrite pushed history.
