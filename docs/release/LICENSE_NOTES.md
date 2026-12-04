# MIT licence draft: how to use it

**What this is:** instructions for `LICENSE_DRAFT.txt`. DRAFT, 4 Dec 2026. Not legal advice.

1. **Operator decides the copyright holder**: your own name, or the company name. It is the only
   blank in the file. The rules require the submission to be "solely owned by the Entrant", so it
   should be the same person or organisation that enters on Devpost.
2. Copy `LICENSE_DRAFT.txt` to the repository root as **`LICENSE`** (no extension), replace the
   bracketed text, and change nothing else. GitHub recognises the licence by its exact wording and
   then shows "MIT license" in the repository's About box, which the rules require ("detectable
   and visible at the top of the repository page (in the About section)").
3. Check after pushing to `main`: open the repository page logged out and look for "MIT license"
   in About. If it shows "View license" or "Other" instead, the text was altered.
4. `package.json` already says `"license": "MIT"`. No change needed.
5. **Third-party notices.** The app bundles cytoscape (MIT), echarts (Apache-2.0), zod (MIT),
   lucide-react (ISC) and react (MIT), as read from their `package.json` files. Apache-2.0 asks
   redistributors to keep the licence and any NOTICE file **[NEEDS SOURCE: read
   `node_modules/echarts/LICENSE` and `NOTICE` before release]**. The simple way to comply is a
   root `THIRD_PARTY_NOTICES.md` listing each package, its licence and a link. Not written yet.
6. The wording above is the standard MIT text, typed from memory and **not compared against the
   reference copy**. Step 3 is the check.
