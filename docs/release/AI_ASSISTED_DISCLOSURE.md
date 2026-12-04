# AI-assisted work disclosure (source text for Devpost and the README)

**What this is:** an account of which parts of Butterfly Effect were made with AI tools, kept
apart from what is actually in the repository, so the public disclosure claims only what ships.
**Status:** DRAFT, 4 Dec 2026. Nothing is released yet. Written by an AI-simulated documentation
role (a Claude Code subagent, not a person). Every "specialist" named in this project is an
AI-simulated role, never a human credential.

## 1. Rule and how to read this file

Director's rule: **only claim material actually incorporated into the final release.**

Each category has three separate facts:
- **(a) Operator's account.** What the director states was made with that tool. Git cannot show
  which tool made a file; every commit is authored by the operator. This is a statement, not proof.
- **(b) In the repository today.** Checked with read-only git on 4 Dec 2026, by branch.
- **(c) In the final release.** Today nothing is released, so each box is **to be ticked at
  release**. An item not in the released build or repository is left out of the public
  disclosure. Exploration that left no file may be (1) described as "design exploration, no output
  included" or (2) omitted. Director's choice, see question Q1.

Branches checked: `origin/main` (8a2dc24), `origin/claude/core-completion` (43f819a),
`origin/claude/c1-parallel-studio` (966f9e1).

## 2. The seven categories

### 2.1 Original ChatGPT-assisted starter assets (the starter kit)
- (a) Operator: the starter kit (the handoff document and the `assets/` pack) was made with ChatGPT.
- (b) `BUILD_HANDOFF.md` (all branches) calls the pack "original starter SVGs and synthesized
  audio". Present on all three branches, identical lists:
  `assets/brand/logo.svg`, `assets/brand/wordmark.svg`, `assets/social/cover.svg`,
  `assets/visuals/grid.svg`, `assets/visuals/hero.svg`, `assets/visuals/timeline.svg`,
  `assets/audio/reveal.wav`, `assets/audio/resolve.wav`; each duplicated under `public/assets/`.
  Added in commit `01e6a95` (scaffold, phase C0). The commit does not name a tool.
- (c) In final release: [ ] (tick per file actually served or kept in the public repository)

### 2.2 ChatGPT-generated cinematic artwork
- (a) Operator: cinematic artwork was generated with ChatGPT.
- (b) The only candidate files are two WebP images, **on the studio branch only, not on `main`
  or `core-completion`**: `assets/visuals/observatory-moonlight.webp` (146,202 bytes, landing
  backdrop) and `assets/visuals/packing-workshop.webp` (233,016 bytes, shop-example card), plus
  copies under `public/assets/visuals/`. Added in `3fa7a8f` (studio). Its message says only
  "two WebP illustrations registered in the manifest and tests"; it does **not** name the tool.
  `docs/product/C1_STATUS.md` (studio) records these two as in use and seven other images as
  rejected (six showed invented charts or figures, one style board) and not committed. Whether
  these two are the ChatGPT ones, the Gemini ones, or split between them is not recorded
  (question Q2).
- (c) In final release: [ ] observatory-moonlight.webp  [ ] packing-workshop.webp

### 2.3 Gemini-generated creative asset collection
- (a) Operator: a collection of creative assets was generated with Gemini.
- (b) No file in any branch is marked as Gemini output. The "nine untracked images" mentioned in
  `docs/ENGINE_HANDOVER.md` (core branch: "Nine untracked images in `assets/visuals/` were in
  the working tree... untouched and uncommitted") exist only on the operator's PC; their tool of
  origin is not stated there. The studio's status note counts nine candidates in total (two used,
  seven rejected), which may or may not be the same nine; not verified.
- (c) In final release: [ ] only files that are committed and shipped. If none, omit this
  category or say "creative exploration, no output included".

### 2.4 Google Stitch and Google AI Studio design exploration
- (a) Operator: design exploration was done in Google Stitch and Google AI Studio.
- (b) No file in any branch identifies output from either tool. The studio's UI code and styles
  were written by Claude Code per the commit history; whether Stitch or AI Studio output guided
  the design is not recorded in the repository.
- (c) In final release: [ ] nothing shipped from these tools. Default wording if the director
  keeps it: "design exploration, no output included".

### 2.5 Actual Kiro specifications and mathematical implementation
- (a) Operator: Kiro produced the first specification and steering and most of the deterministic
  engine with its first tests.
- (b) Authority: `docs/release/KIRO_CONTRIBUTION_REGISTER.md`. Summary, not a restatement:
  Kiro commit `df40a98` (first specification, steering); Kiro commit `8a2dc24` on `main`
  (deterministic engine tasks 1 to 7 in `src/core/`, first tests in `tests/core/`). Work Kiro
  left unfinished was recovered by Claude Code, and the specification files in `.kiro/` are joint
  work after reconciliation. Kiro commits carry no co-author line; git cannot prove which agent
  typed a file. Read the register for credits, limits and what is not credited to Kiro.
- (c) In final release: [ ] `src/core/` (Kiro part, on `main`)  [ ] `.kiro/`

### 2.6 Subsequent Claude Code mathematical and frontend implementation
- (a) Operator: Claude Code did the later mathematical work and the frontend.
- (b) Authority: the same register. Summary: reconciliation of the specification, corrections,
  engine tasks 8 to 11 (on `claude/core-completion`, pull request 5, not merged), the studio
  (`claude/c1-parallel-studio`, not merged), research documents, release documents. Claude Code
  commits carry a `Co-Authored-By` line. The AI-simulated specialist roles are Claude Code
  subagents (definitions in `.claude/agents/`), not people.
- (c) In final release: [ ] engine completion merged  [ ] studio merged. Neither is on `main` today.

### 2.7 Human project direction and verification
- (a) Operator: the director directed the project and verified it.
- (b) What the repository supports: the director set scope and decisions, authorised each
  milestone, and decides merges (project rules in `CLAUDE.md`). Verification evidenced today is
  automated tests and reviews run by AI agents under the director's instruction (for example 404
  tests in 24 files re-run by the release lead on `core-completion`, per the release notes). Any
  hands-on human check (running the app, reading the code) is not evidenced in git; do not
  claim it unless the director confirms it (question Q5).
- (c) In final release: [ ] applies to the whole project; describe only what the director confirms.

## 3. What we do not know

- Which tool made each individual file. Git shows only the operator as author.
- Licence or terms for outputs of ChatGPT, Gemini, Google Stitch, Google AI Studio: [NEEDS SOURCE].
  Do not assert any terms until the current pages are opened and recorded in
  `REFERENCE_VERIFICATION.md`.
- Whether any generated image contains a third-party mark, logo or recognisable style: not
  checked. The two WebP files have not been inspected for this by this role.
- How the two WAV audio cues were synthesised (tool, script, source). The handoff says "original
  synthesized short sound cues"; nothing in the repository shows the method. [NEEDS SOURCE]
- Copyright holder for the project licence: pending (never invented). See `LICENSE_NOTES.md`.

## 4. Questions for the operator

- Q1. For exploration that left no file (Stitch, AI Studio, unused Gemini images): describe it as
  "design exploration, no output included", or omit it?
- Q2. Which tool made `observatory-moonlight.webp` and which made `packing-workshop.webp`?
- Q3. Are the nine untracked images the same as the nine candidates (two used, seven rejected)?
- Q4. Which tool made the SVGs, and how were the two WAV cues synthesised?
- Q5. What hands-on checks (if any) did you personally do that should be claimed?
- Q6. Are any generated images or the logo based on a third-party work or mark?
- Q7. Will the starter kit's SVGs and WAVs all stay in the release, or are some removed?

## 5. Draft disclosure paragraph for Devpost (under 130 words)

> Butterfly Effect was built with AI assistance. The starter kit (specification and
> [CONFIRM: SVG/audio files kept in release]) was made with ChatGPT. [CONFIRM: the two
> illustrations, the landing backdrop and the shop scene, were generated with [FILL: tool].]
> [CONFIRM or DELETE: Design exploration with Google Stitch, Google AI Studio and Gemini produced
> no files in the release.] The first specification and the deterministic engine were written with
> Kiro; the remaining engine work, the studio, tests and documents were written with Claude Code.
> Its specialist roles are AI-simulated, not people. The project director set scope, authorised
> each stage and decided merges; checks were automated tests and AI-run reviews [CONFIRM: plus
> personal checks: FILL]. Results are conditional on stated model assumptions.

(Count about 125 words with slots filled by short text; recount after filling.)

## 6. Release checklist for this file

- [ ] Tick every (c) box against the released build and repository, then delete the unticked items.
- [ ] Fill Q1 to Q7; replace each [NEEDS SOURCE] with an opened source or remove the claim.
- [ ] Re-check section 2.5 and 2.6 against `KIRO_CONTRIBUTION_REGISTER.md` after it is updated.
- [ ] Re-check file lists with `git ls-tree -r --name-only` on the release commit.
