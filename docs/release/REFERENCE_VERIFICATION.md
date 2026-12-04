# Reference verification report (R-verify)

Date: 4 Dec 2026. Author role: scientific literature researcher (AI-simulated role, not a human
credential). Scope: the "Not verified" entries in `docs/research/REFERENCE_LIBRARY.md` plus the four
tools in `BUILD_HANDOFF.md` section 9. `REFERENCE_LIBRARY.md` was not edited; updates are proposed
in section 6.

> **Read sections 7 and 8 first.** Sections 0 to 6 are the literature researcher's report, written
> while the session's network was blocked (no page opened). The network was opened later the same
> day and the lead then opened the records listed in sections 7 and 8. Where they differ, sections
> 7 and 8 are the current position.

## 0. What went wrong with access (read first)

- **No page was opened.** Every `WebFetch` call failed with `getaddrinfo ENOTFOUND` (api.crossref.org,
  en.wikipedia.org, tc39.es, www.pywhy.org, simpy.readthedocs.io, golang.google.cn, bibbase.org). These
  hosts are outside this session's allowed network domains. The hosts need to be allowed in the
  session's network settings before a fetch can be retried.
- `WebSearch` worked. It returns a summary plus links, not the pages themselves. What is reported
  below is therefore what a **search-result summary** said. That is a secondary record and is **not**
  "Opened" in the library's sense. No claim below rests on reading a book or paper.
- There was no shell tool, so the fmix32/FNV code was **not re-run** in this session.
- Nothing here verifies that a source supports the model. All model values remain illustrative
  assumptions, and results are conditional on the stated model assumptions.

## 1. Summary counts (15 items: 11 library entries and 4 tools)

| Outcome | Count | IDs |
|---|---|---|
| Verified bibliographic record by opening the page | 0 | none |
| Partly: details consistent across search-result summaries, page not opened | 14 | P4, P5, P6, T3, T4, T5, T6, T7, T8, D6 (FNV-1a and fmix32 constants, secondary code copies), DoWhy, SimPy, AnyLogic, NetLogo |
| Not accessible / not confirmed | 1 | D5 (IEEE 754-2019 text not seen; ECMA-262 only via a search snippet) |

## 2. Source table

"URL seen" means a URL that appeared in search results, not a page that was opened.

| ID | Source (corrected full citation) | URL seen in search results | What was actually read | Result | Researcher's suggested wording limit (superseded by the position in section 8) |
|---|---|---|---|---|---|
| P4 | Hyndman, R. J. and Fan, Y. (1996). "Sample quantiles in statistical packages." *The American Statistician* 50(4): 361-365. DOI per search records: 10.1080/00031305.1996.10473566 (one record gives JSTOR 10.2307/2684934) | scilit.com/publications/cec118f5d24c939a4bb67c37f6d805ab; blogs.sas.com/content/iml/2017/05/24/definitions-sample-quantiles.html | Search summary only. It shows authors, title, journal, 50(4), pp. 361-365, Nov 1996, nine definitions, R default type 7 | Not opened. Details consistent with the library (partly) | Yes as a bibliographic citation for "nine sample-quantile definitions; type 7 is NumPy's linear method" (the NumPy part is D1, opened). Do not describe the paper's contents beyond that |
| P5 | Wilson, E. B. (1927). "Probable inference, the law of succession, and statistical inference." *JASA* 22(158): 209-212 (June 1927). DOI: two forms in records, 10.2307/2276774 and 10.1080/01621459.1927.10502953; which is canonical not confirmed | scilit.com/publications/51ab62bc5a19b66438acfe9c66479b31; portal.mardi4nfdi.de/wiki/Publication:72060 | Search summary only (issue and page range appeared in a scan listing) | Not opened. Details consistent (partly). Issue number 158 is new information | Yes as a citation for "Wilson score interval", with the formula stated in our own docs. Omit the DOI or give it only after a doi.org check |
| P6 | Little, J. D. C. (1961). "A Proof for the Queuing Formula: L = λW." *Operations Research* 9(3): 383-387. DOI per search: 10.1287/opre.9.3.383 | ideas.repec.org/a/inm/oropre/v9y1961i3p383-387.html; scilit.com/publications/049fa5aaa3cca990df0ed72e32663dbd | Search summary: volume, issue, pages, DOI, and an abstract-level statement of the result (L = λW given finite means and strict stationarity) | Not opened. Details consistent (partly). Volume, issue and pages are new to the library | Yes for "Little's law, L = λW, holds under stationarity and finiteness conditions". Conditions are as summarised, not read in the paper |
| T3 | Sterman, J. D. (2000). *Business Dynamics: Systems Thinking and Modeling for a Complex World.* Irwin/McGraw-Hill, Boston. ISBN 0-07-231135-5 (CD-ROM edition 007238915X; international edition 0071179895). Publisher name varies between records (Irwin/McGraw-Hill vs McGraw-Hill) | search.worldcat.org/oclc/42771322; mheducation.com product M9780072311358 | Search summary of catalogue records (author, year, title, ISBNs, about 1,008 pp.) | Not opened. Catalogue consistent (partly). Library title was incomplete | Yes as a general reference for stock-and-flow and feedback concepts. Do not attribute any specific claim, page or number to it |
| T4 | Forrester, J. W. (1961). *Industrial Dynamics.* M.I.T. Press, Cambridge, Mass. 464 pp. (library record). A 1961 MIT press release also names John Wiley & Sons as co-publisher; only that one source | lib.ecu.edu/catalog-preview/catalog/505221; oeaw.ac.at record 990000496960504498 | Search summary of two catalogue records and a press release | Not opened. Catalogue consistent (partly) | Yes as "origin of stock-flow (system dynamics) modelling". Do not cite the co-publisher |
| T5 | Law, A. M. *Simulation Modeling and Analysis.* McGraw-Hill. Editions seen: 5th ed. 2014 (ISBN 978-0-07-340132-4); 6th ed. March 2024 (ISBN 978-1-264-26824-5). The library's "edition unknown" stands: no edition is tied to our use. Law and Kelton co-authored earlier editions; co-author not confirmed here | mheducation.com/highered/product/simulation-modeling-analysis-law/M9780073401324.html | Search summary of publisher and bookseller listings | Not opened. Edition now partly known | Cite only as "Law, A. M., Simulation Modeling and Analysis, McGraw-Hill" for common random numbers, without an edition or chapter, or drop it. Whether it covers CRN as we use it is not confirmed |
| T6 | Fu, M. C. (ed.) (2015). *Handbook of Simulation Optimization.* Springer, International Series in Operations Research & Management Science vol. 216. DOI 10.1007/978-1-4939-1384-8. Springer shows hardcover 14 Nov 2014, copyright 2015 | link.springer.com/978-1-4939-5166-6; springer.com/us/book/9781493913831; econpapers.repec.org record | Search summary of publisher/library records and the chapter list | Not opened. Details consistent (partly) | Yes for "survey of simulation optimization methods (ranking and selection, random search, response surface and others)". Our optimiser is not claimed to implement any of them |
| T7 | Saltelli, A., Ratto, M., Andres, T., Campolongo, F., Cariboni, J., Gatelli, D., Saisana, M. and Tarantola, S. (2008). *Global Sensitivity Analysis: The Primer.* Wiley. ISBN 978-0-470-05997-5; 304 pp. Author lists differ between records; the eight-author list matches EPA HERO and Wikipedia | hero.epa.gov/reference/1065450; gov.wiley.com product 0470059974 | Search summary of catalogue records and Wikipedia | Not opened. Details consistent (partly) | Yes for "global versus one-at-a-time sensitivity analysis" as a concept. The book is about global methods, so it does not support OAT as a method |
| T8 | Hopp, W. J. and Spearman, M. L. *Factory Physics.* Third edition, Waveland Press, Long Grove, IL (records say 2011; other records say 2008). Edition and year in the library were missing; the year conflict is unresolved | libcat.library.tamu.edu/Record/in00003588322; search.worldcat.org/oclc/718450337 | Search summary of catalogue records | Not opened. Edition and year not confirmed | Cite only generically ("Hopp and Spearman, Factory Physics") for queues, inventory and lead time, or drop it. Do not give a year |
| D5 | IEEE 754-2019 (standard text not opened, behind IEEE paywall) and ECMA-262 (the Number type is defined as IEEE 754-2019 double-precision) | tc39.es/ecma262/multipage/numbers-and-dates.html (URL seen only) | A search snippet saying the ECMAScript spec refers to IEEE 754-2019 double precision and the safe-integer limits. Nothing about `Math.imul` | Not accessible (no page opened) | Reword: "JavaScript numbers are IEEE 754 double-precision" is widely documented but unchecked by us. The model's determinism claim should rest on our own tests, not on this citation |
| D6 | A. Appleby, MurmurHash3 / SMHasher (public domain). Fowler, Noll, Vo, FNV hash | Debian-hosted copies of murmur3.c (memcached, fio, pdns-recursor); Yonik Seeley Java port; Wikipedia FNV page (search snippet) | Search summaries only. The constants appear in secondary code copies and a Wikipedia table snippet, not the SMHasher repository or the FNV author site | Not opened. Constants consistent (partly), see section 4 | May cite as "the murmur3 32-bit finalizer (Appleby) and FNV-1a (Fowler, Noll, Vo)". Say that the scheme is pinned by our own known-answer vectors |
| DoWhy | DoWhy, PyWhy project: Python library for causal inference (docs link given by search: py-why.github.io/dowhy; the handoff URL www.pywhy.org/dowhy was not reachable). Also arXiv 2011.04216, "DoWhy: An End-to-End Library for Causal Inference" | github.com/py-why/dowhy; pypi.org/project/dowhy; arxiv.org/pdf/2011.04216 | Search summary: model, identify, estimate, refute workflow; combines causal graphs and potential outcomes | Not opened (partly) | May be named as an example of a library that estimates causal effects from stated causal assumptions. Our tool does not do causal inference; keep that contrast |
| SimPy | SimPy: process-based discrete-event simulation framework for Python, MIT licence | simpy.readthedocs.io; pypi.org/pypi/simpy | Search summary of the docs and PyPI listing | Not opened (partly) | May be named as a discrete-event framework contrasted with our discrete-time tick model. No version claim |
| AnyLogic | AnyLogic, The AnyLogic Company: proprietary multimethod simulation software (agent-based, discrete event, system dynamics) | www.anylogic.com (listed, no official page returned) | Summary built from Wikipedia, conference abstracts, a review site. No official page | Not opened; secondary sources only | May be named only as a commercial multimethod tool, with no feature or price claim |
| NetLogo | NetLogo, Wilensky, U., Center for Connected Learning, Northwestern University; multi-agent programmable modeling environment, developed since 1999 | ccl.northwestern.edu/netlogo-ccl.shtml; ccl.northwestern.edu/netlogo/5.0/docs/whatis.html | Search summary of official CCL pages (snippets, not opened) | Not opened (partly) | May be named as an agent-based modelling environment. No version claim |

## 3. Corrections found (against `REFERENCE_LIBRARY.md`)

- P6: add volume 9, issue 3, pages 383-387; the library had none. The `Operations Research` title and year were right.
- P5: add issue 158 (June 1927). Pages 209-212 and volume 22 agree.
- P4: details agree. Add DOI only after a check; the records show two DOI forms.
- T3: title is incomplete. Full title ends "Systems Thinking and Modeling for a Complex World". Publisher is Irwin/McGraw-Hill in at least one record.
- T4: imprint is M.I.T. Press (library records); a 1961 press release also lists Wiley. Add 464 pp. only if wanted.
- T5: "edition unknown" can become "5th ed. 2014 or 6th ed. 2024 exist". Keep the citation edition-free.
- T6: add series volume (216) and DOI. Copyright 2015 agrees with the library, but the hardcover appeared 14 Nov 2014.
- T7: spell out the eight authors. Records disagree on the author list.
- T8: edition is the 3rd (Waveland); year is 2008 or 2011 depending on the record, unresolved.
- DoWhy: the handoff URL is www.pywhy.org/dowhy; search returns py-why.github.io/dowhy as the documentation location. Not tested by fetch.
- No wrong year or title was found for P4, P5 or P6.

## 4. Constant check for D6

Source column is what search summaries (not opened pages) showed. "Match" means the spec value equals that value.

| Constant | Value in `STATISTICAL_METHODS.md` section 1 | Value on the source seen | Match |
|---|---|---|---|
| fmix32 multiplier 1 | `0x85EBCA6B` | `0x85ebca6b` (search summary of memcached, Debian and Java copies; SMHasher repository itself not seen) | Match (case aside) |
| fmix32 multiplier 2 | `0xC2B2AE35` | `0xc2b2ae35` (same copies) | Match |
| fmix32 shifts | 16, 13, 16 (xor-shift right) | 16, 13, 16 (search summary of the same copies) | Match |
| FNV-1a 32-bit offset basis | `0x811C9DC5` | 2166136261 = `0x811c9dc5` (Wikipedia table snippet; Rust crate snippet) | Match |
| FNV-1a 32-bit prime | `0x01000193` | 16777619 = `0x01000193` (same snippets) | Match |
| FNV-1a order | xor the byte, then multiply | Not shown in the snippets I saw. Confirmed later from the source code (section 7) | See section 7 |
| FNV-1a("a") | 3826002220 (known-answer vector) | `0xe40c292c` quoted in a guide snippet; hand arithmetic gives 0xe40c292c = 3826002220 (not run by code) | Match |
| fmix32(1) | 1364076727 (spec marks the 0x514E28B7 claim "UNVERIFIED") | Not seen on any page | Not confirmed |

Hex equals decimal for the FNV pair (2166136261 = 0x811C9DC5; 16777619 = 0x01000193) per the sources seen. This was not re-run by code in this session. The earlier `SCIENTIFIC_AUDIT.md` reports the vectors as MATCH; this report does not repeat that check.

## 5. Recommendation

- **May cite, with the limits in section 2** (bibliographic record consistent across search summaries; pages not opened): P4, P5, P6, T3, T4, T6, T7, D6 (constants only), DoWhy, SimPy, NetLogo, AnyLogic (name only).
- **Cite only generically or drop:** T5 (edition-free), T8 (no year). Neither is needed for any model value.
- **Do not cite for a claim:** D5. Reword to avoid relying on it; the determinism claim rests on the in-repo tests and vectors.
- **Rule 1 in the library** still says "cite only Opened". No entry above reaches "Opened". The director must choose: (a) allow citing "record seen in search" entries as bibliographic mentions, or (b) re-run this check with `api.crossref.org`, `doi.org`, `en.wikipedia.org`, `tc39.es`, `www.pywhy.org` and `simpy.readthedocs.io` allowed, so pages can be opened.
- Wording for README or Devpost: "Conceptual background: ..." and never "validated against" or "implements". Every number in the app is an illustrative assumption. A dependency graph is not proof of causation.

## 6. Proposed status updates for `REFERENCE_LIBRARY.md` (for the lead to apply)

| ID | Proposed status | Proposed "what was actually read" |
|---|---|---|
| P4 | Record seen in search (not opened) | Search summary: authors, title, 50(4), 361-365, 1996. Publisher page still not opened |
| P5 | Record seen in search (not opened) | Search summary: JASA 22(158), 209-212. DOI forms disagree |
| P6 | Record seen in search (not opened) | Search summary: Operations Research 9(3), 383-387, DOI 10.1287/opre.9.3.383 |
| T3 | Record seen in search (not opened) | Catalogue summaries; add full title and ISBN |
| T4 | Record seen in search (not opened) | Catalogue summaries: M.I.T. Press 1961 |
| T5 | Not verified | Edition not tied to our use; cite edition-free or drop |
| T6 | Record seen in search (not opened) | Publisher/library summaries: Springer, vol. 216, DOI 10.1007/978-1-4939-1384-8 |
| T7 | Record seen in search (not opened) | Catalogue summaries; eight authors |
| T8 | Not verified | Edition 3; year conflict 2008/2011 |
| D5 | Not verified | ECMA-262 page not opened; IEEE text not opened |
| D6 | Record seen in search (not opened) | Constants consistent in secondary copies; fmix32(1) claim not confirmed |
| DoWhy, SimPy, AnyLogic, NetLogo | Record seen in search (not opened) | Search summaries; no official page opened (AnyLogic: only secondary sources) |

Open questions for the director: (1) allow the blocked hosts and re-run, or accept "record seen in search" as the bar; (2) keep T5 and T8 or drop them; (3) confirm the DoWhy URL in `BUILD_HANDOFF.md` section 9.

## 7. Lead addendum: D6 opened at the primary source (4 Dec 2026)

Added by the lead (Claude Code), not by the literature researcher. Code hosted on
`raw.githubusercontent.com` was reachable from the shell, so D6 could be opened directly. This
changes D6 only; every other entry stays as reported above.

| Item | Page opened | What was read | Result |
|---|---|---|---|
| fmix32 | `https://raw.githubusercontent.com/aappleby/smhasher/master/src/MurmurHash3.cpp` (Appleby's own repository) | The `fmix32` function, lines 68 to 77: `h ^= h >> 16; h *= 0x85ebca6b; h ^= h >> 13; h *= 0xc2b2ae35; h ^= h >> 16;` | Constants and shifts **match** `STATISTICAL_METHODS.md` section 1 |
| FNV-1a 32-bit | `https://raw.githubusercontent.com/lcn2/fnv/master/fnv.h` and `hash_32a.c` (Landon Curt Noll's repository) | `FNV1_32A_INIT` = `0x811c9dc5`; `FNV_32_PRIME` = `0x01000193`; the loop xors the byte first, then multiplies | Offset basis, prime and order **match** |

Known answers recomputed with a short Node script written from those two source files (a scratch
script, **not** the project engine, which does not exist yet):

- `fmix32`: 0 → 0; 1 → 1364076727 (= `0x514e28b7`); `0xDEADBEEF` → 233162409; 4294967295 → 2180083513.
- `fnv1a32`: "demand" → 2479221182; "capacity" → 1780010889; "a" → 3826002220.

All equal benchmark rows S1 and S2 in `VERIFICATION_BENCHMARKS.md`. The spec's note that
`fmix32(1)` is `0x514E28B7` is therefore arithmetically right; that it is a "commonly quoted"
value was not checked.

**Proposed library status for D6: Opened** (source code of both hash functions read; the licence
statements were not reviewed). This supports the constants only. It says nothing about the
statistical quality of the project's random-stream scheme.

Hosts that were refused by the session's network proxy when tried from the shell as well:
`kiroween.devpost.com`, `api.crossref.org`, `doi.org`, `en.wikipedia.org`, `tc39.es`.

## 8. Lead addendum: records opened after the network was unblocked (4 Dec 2026)

Added by the lead (Claude Code). Each row is a page or record that was actually fetched and read
from the shell. A bibliographic record confirms that the work exists with those details. **It does
not confirm what the paper or book says**; no paper or book text was read.

| ID | Record opened | What the record shows | Result |
|---|---|---|---|
| P4 | Crossref record, `https://api.crossref.org/works/10.1080/00031305.1996.10473566` | Hyndman, Rob J.; Fan, Yanan. "Sample Quantiles in Statistical Packages". *The American Statistician* 50(4), 361-365, Nov 1996 | **Bibliographic record confirmed.** Contents (the nine definitions, "type 7") not read; that link still rests on the NumPy page (D1) |
| P5 | Crossref record, DOI `10.1080/01621459.1927.10502953` | Wilson, Edwin B. "Probable Inference, the Law of Succession, and Statistical Inference". *JASA* 22(158), 209-212, June 1927 | **Bibliographic record confirmed.** Contents not read |
| P6 | Crossref record, DOI `10.1287/opre.9.3.383` | Little, John D. C. "A Proof for the Queuing Formula: L = λW". *Operations Research* 9(3), 383-387, June 1961 | **Bibliographic record confirmed.** Contents not read |
| T6 | Crossref record, DOI `10.1007/978-1-4939-1384-8` | Fu, Michael C. (ed.). *Handbook of Simulation Optimization*. Springer New York, 2015, International Series in Operations Research & Management Science | **Bibliographic record confirmed.** Volume number not in the record. Contents not read |
| T7 | Crossref record, DOI `10.1002/9780470725184` | Saltelli, Ratto, Andres, Campolongo, Cariboni, Gatelli, Saisana, Tarantola. *Global Sensitivity Analysis. The Primer*. Wiley; record date 18 Dec 2007 (online), print year 2008 not in the record | **Bibliographic record confirmed** (eight authors, title, publisher). Contents not read |
| T3 | Open Library search record | "Business dynamics", John Sterman, first published 2000, publishers include Irwin/McGraw-Hill | Catalogue record confirmed (author, title, year). Subtitle not in the record. Contents not read |
| T4 | Open Library search record | "Industrial dynamics", Jay Wright Forrester, first published 1961, publishers include M.I.T. Press and Wiley | Catalogue record confirmed. Contents not read |
| T5 | Open Library search record | "Simulation modeling and analysis", Averill M. Law, first published 1982, six editions listed; a sixth edition record dated 2023 | Catalogue record confirmed; **no edition is tied to our use**. Cite without edition, or drop |
| T8 | Open Library search record | "Factory physics", Wallace J. Hopp and Mark L. Spearman, first published 1995, nine editions listed | Catalogue record confirmed; year of the third edition still unresolved. Cite without year, or drop |
| D5 | ECMAScript specification, `https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html`, section 6.1.6.1 "The Number Type" | The Number type represents "the double-precision floating point IEEE 754-2019 binary64 values", with a single NaN | **Opened (ECMA-262 part).** The IEEE 754-2019 standard itself was not opened. The `Math.imul` definition was not located in the time available |
| D6 | See section 7 | Source code of both hash functions | **Opened** |

Not attempted in this pass (still "record seen in search" only, per section 2): DoWhy, SimPy,
AnyLogic, NetLogo. The two alternative JSTOR DOI forms for P4 and P5 were not resolved (one
request was rate-limited, one redirected); use the DOIs in the table above.

### Position for the submission

- **May be cited as background, as a bibliographic reference only** ("see" or "after", never
  "validated against" or "as shown in"): P4, P5, P6, T3, T4, T6, T7.
- **May be cited for what was read:** D5 (JavaScript numbers are IEEE 754 binary64, per ECMA-262
  section 6.1.6.1) and D6 (the hash constants).
- **Cite without edition or year, or leave out:** T5, T8.
- **Do not cite** DoWhy, SimPy, AnyLogic or NetLogo unless someone opens their pages; nothing in
  the product depends on them.
- Unchanged: no model number comes from any source, and no source was read in full.

Proposed `REFERENCE_LIBRARY.md` statuses (for whoever owns that file's next edit): P4, P5, P6, T6,
T7 → "Opened: Crossref bibliographic record only"; T3, T4, T5, T8 → "Opened: Open Library
catalogue record only"; D5 → "Opened: ECMA-262 section 6.1.6.1; IEEE text not opened"; D6 →
"Opened: source code". These replace the proposals in section 6.
