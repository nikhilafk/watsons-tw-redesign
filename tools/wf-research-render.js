export const meta = {
  name: 'research-sections',
  description: 'Render the sourced desk research into stages 00-02 of the project site, then verify it against the data and fix',
  phases: [
    { title: 'Render', detail: 'research.js + research.css for stages 00, 01, 02' },
    { title: 'Verify', detail: 'data fidelity and design review' },
    { title: 'Fix', detail: 'apply findings' },
  ],
}

const ROOT = 'C:\\Users\\baswa\\Videos\\app'
const SITE = ROOT + '\\site'
const LOCAL = 'http://localhost:4173/watsons-tw-redesign'

const RULES = `
PROJECT: ${ROOT}. ONE static website for a university UX course project (plain HTML/CSS/JS, no framework, no build step, no network dependencies), source in ${SITE}\\ , served locally exactly as it will be deployed at ${LOCAL}/ (a server is already running: never start or stop servers). The course requires the Design Thinking stages in order; the front page ${SITE}\\index.html (being written by another engineer right now) tells that story, and three of its stages are filled from the team's desk research:
  00 Research & Analysis: compare 3-5 similar apps and explain why they were chosen.
  01 Empathize: existing reviews (the team's own interviews and questionnaire are separate slots on the page).
  02 Define: problems and objectives.
You render that research. index.html contains three empty mount points, <div id="research-00" class="research-mount">, <div id="research-01" class="research-mount">, <div id="research-02" class="research-mount">, each holding a short fallback line that you replace, and it loads, in this order, assets/config.js, assets/research-data.js, assets/research.js. You own ONLY ${SITE}\\assets\\research.js, ${SITE}\\assets\\research.css and the development preview ${SITE}\\_research-preview.html. Do not edit index.html or any other file; if research.css is not linked from index.html yet, research.js must inject its own <link> so the styles load either way.

THE DATA: ${SITE}\\assets\\research-data.js defines window.UX_RESEARCH. It is GENERATED from real public data by ${ROOT}\\tools\\research\\build-research.mjs (read both files first). Shape:
  accessed (date the store pages were read), sample { reviews, apps, reconciled }, agreement { decisions, percent, kappa, identical, differing },
  apps [ { key, name, seller, role, why { zh, en }, takeaway { zh, en }, ios { url, rating, ratings, counts [5,4,3,2,1 stars], share5, share1, version, updated, released }, play { url, rating, ratings }, sample { ios, play, total, stars [1..5], newest, oldest } } ]  (watsons first: it is the app being redesigned),
  features [ { id, zh, en, cells { <appKey>: { value: "yes", evidence, source, sourceType } | { value: "no-evidence" } } } ],
  codebook [ { id, zh, en, def_zh, def_en, scope: "app-ux" | "app-tech" | "service" | "other" } ],
  frequencies { <appKey>: { reviews, ios, play, stars, byCode { <codeId>: { neg, pos, mixed, total } } } },
  quotes [ { rid, app, store: "ios" | "play", rating, date, code, valence, quote (verbatim, original language), en (translation) } ],
  heuristics { method { zh, en }, findings [ { id, screenshot: "02-home-top.png", element { zh, en }, heuristic { zh, en }, observation { zh, en }, why { zh, en }, severity 1-4, tasks [..] } ], strengths [ { screenshot, observation { zh, en } } ] },
  narrative { method { zh, en }, limitations [ { zh, en } ], comparison [ { id, title, body, evidence [..] } ], insights [ { id, title, body, evidence [..], addressable: "design" | "partly" | "out-of-scope" } ], problems [ { id, title, body, evidence [..], objective, metric } ] }
  Evidence references look like "code:<codeId>", "feature:<featureId>", "rid:<reviewId>", "heuristic:<Hnn>", "rating".
The seven screenshots of the current app that the heuristic findings refer to are in ${SITE}\\img\\ as old-01-splash.jpg ... old-07-home-lower.jpg (screenshot "02-home-top.png" -> img/old-02-home-top.jpg).

WHAT THIS RESEARCH IS, AND HOW IT MUST BE WORDED (academic honesty is the first requirement):
- Desk research on PUBLIC app-store data read on the "accessed" date: store listings and the reviews the store pages themselves display (the stores' own "most helpful / most relevant" selection, not a random sample; it skews negative compared with the overall ratings). Coded by two independent coders with a shared codebook, then reconciled. Say this where the data is shown, with the sample size, and show the limitations from narrative.limitations in full.
- Review counts are counts within the sample ("30 則中有 n 則"), never prevalence among all users. Never write "users think". The overall star distributions are the counterweight and are shown alongside.
- The heuristic review is the design team's own expert review of seven screenshots: label it so. It is not user data.
- In the feature matrix "no-evidence" means no public evidence was found: render it as a neutral dash with that explanation, never as a cross or "no".
- Nothing here is a usability-test result. Render no text that is not in the data, apart from neutral labels, headings and method notes. No interpretation of your own.
- Every quote is shown exactly as in the data (the original text; in English mode show the translation with the original available), with its star rating, store and date, and no reviewer identity.
- Every number on screen is computed from the data file at render time (percentages from counts and so on), never typed into the code.

VISUAL LANGUAGE: read ${SITE}\\assets\\site.css (its class index is at the top), ${SITE}\\_components.html and ${SITE}\\_template.html, and build with those classes and tokens: ink-green #0F2B28, rice-paper #F4F1EA, porcelain #FBFAF6, charcoal text, hairlines, logo teal #00A0A0 only as small signals, logo red #E42313 only as a thin underline under key numbers, gold on dark; Ming headlines, sans body, large light numerals. Editorial and calm: no emoji, no decorative gradients, no heavy shadows, no grid of identical cards. Must read well at 390px and at 1280px and print cleanly (research.css needs its own print rules: no clipped tables, no hidden evidence).
LANGUAGE: bilingual through the site's existing toggle (read assets/site.js for how pages mark zh / en text and how the toggle notifies scripts); every label you add exists in natural Taiwanese Traditional Chinese and in English.
WORKING RULES: allowed shell commands only: node, python -I, magick, ls, grep, cat, sed -n, cp, mkdir, curl (only to http://localhost). No installs, no external network, no git, no servers, no PowerShell. Create files with the Write tool. Look at pages with: cd ${ROOT} && MSYS_NO_PATHCONV=1 APP_URL="${LOCAL}" node tools/shot.mjs /_research-preview.html tools/shots/research-<name>.png --w 390 --h 844 --wait 1500  (also --w 1280 --h 800; --scroll N; --click "text"), then view the PNG with the Read tool. For interaction tests write puppeteer-core scripts in ${ROOT}\\tools\\qa\\ (see tools/shot.mjs for how Chrome is launched). Fix every console error.
Your final message is returned to the coordinator as data.`

const FINDINGS_SCHEMA = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          file: { type: 'string' },
          severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
          problem: { type: 'string' },
          evidence: { type: 'string' },
          fix: { type: 'string' },
        },
        required: ['file', 'severity', 'problem', 'evidence', 'fix'],
      },
    },
    verdict: { type: 'string' },
  },
  required: ['findings', 'verdict'],
}

phase('Render')
const render = await agent(
  `${RULES}

Before writing any chart code, invoke the "dataviz" skill with the Skill tool and follow it (adapt its palette to this site's tokens: valence needs three distinguishable, colour-blind-safe marks that also survive greyscale printing).

YOUR TASK: write assets/research.js, assets/research.css and _research-preview.html (a development page that includes the site header from _template.html, the three mount points inside stage sections like index.html will have, and the same script order; its name starts with an underscore so it is never deployed).

Stage 00, mount #research-00 (Research & Analysis):
 - A short method line: what was read, when (accessed date), how many apps and reviews.
 - The five apps as a comparison, Watsons first: name, publisher, its role in the comparison, WHY IT WAS CHOSEN (apps[].why), store ratings (App Store average and number of ratings with the five-star distribution drawn as a small proportional bar and the share of 1-star ratings as a figure; Google Play average and number of ratings), how many reviews of it are in the sample, links to its two store pages, and the takeaway. Design it as one comparison a reader can scan across apps, not five separate boxes.
 - The feature matrix: features down, apps across; a filled mark where public evidence exists (activating it shows the verbatim evidence excerpt and a link to the source, reachable by keyboard and touch, and listed in full in print), a neutral dash where none was found, and a legend saying exactly what the dash means. On a 390px screen it must stay usable (for example a sticky first column with horizontal scroll, or one app at a time with a switcher).
 - The cross-app takeaways (narrative.comparison) with their evidence shown as small references that jump to the cited feature row, theme or quote.
Stage 01, mount #research-01 (Empathize: existing reviews):
 - What the sample is and is not (method, sample per app and store, star mix of the sample next to the overall star distribution so the skew is visible), and inter-coder agreement.
 - Themes for Watsons: one horizontal bar per code ordered by count, split by valence (complaint / praise / mixed), the scope of each code marked (interface / engineering / service / other), the base "n of N reviews" on every bar, and a table fallback. A control switches the same chart to each of the other four apps for contrast.
 - For each Watsons theme with quotes: the code's definition and its quotes. Competitor quotes grouped by app after that, collapsed by default.
 - The insights (narrative.insights), each with its "addressable" status shown plainly (what an interface redesign can address, what only partly, what is outside the scope of a prototype), and evidence references.
 - The limitations in full.
Stage 02, mount #research-02 (Define):
 - The heuristic review: the method note, then the findings ordered by severity, each beside a thumbnail of the screenshot it refers to (opens larger on activation), with the heuristic, the observation, why it matters, the severity on the 1-4 scale explained once in a legend, and the tasks it touches; then the strengths of the current app, given equal visual respect.
 - The problem statements (narrative.problems): each as problem -> objective -> how the usability test will measure it, with evidence references. This is the bridge to the later stages, so make the three-part structure unmistakable.
If window.UX_RESEARCH is missing, each mount keeps a plain, honest line saying the desk research data file is not loaded.
Check your work by screenshot at 390 and 1280, in both languages, scrolled through everything, plus a print-media PDF (see tools/report-print.mjs), and by a script that compares at least thirty rendered numbers and ten rendered quotes with values computed independently from research-data.js. If index.html exists by the time you finish, check the sections inside it as well.`,
  { phase: 'Render', label: 'render' },
)

phase('Verify')
const reviews = await parallel([
  () =>
    agent(
      `${RULES}

YOU ARE A DATA-FIDELITY AND INTEGRITY AUDITOR for the research sections rendered by assets/research.js into ${LOCAL}/_research-preview.html (and ${LOCAL}/index.html if it exists and has the mounts). Do not trust the author.
1. Extract every number, every quote and every source link the page shows in BOTH languages (puppeteer script in tools/qa/) and compare each one against values you compute yourself from ${SITE}\\assets\\research-data.js AND, one level deeper, from the original files ${ROOT}\\tools\\research\\stores.json, reviews.json and ${ROOT}\\tools\\research\\out\\coding.json, frequencies.json, agreement.json (recompute: star shares from ratingCounts, theme counts from the final coding, sample sizes). Report every mismatch, rounding inconsistency or number whose base is not stated.
2. Read every sentence the code itself contributes (labels, legends, method notes, empty states) in both languages: flag anything that overclaims (prevalence among all users, "users think", causal claims, anything implying a usability-test result or that the redesign is better), anything that renders "no-evidence" as absence, and any place where the sample's nature or the access date is missing next to the data it qualifies.
3. Quotes: verbatim against reviews.json, no reviewer identity, no personal names inside quotes, translation faithful.
4. Heuristic findings: each thumbnail is the screenshot the finding names; the section is labelled as the team's own expert review.
5. Run: cd ${ROOT} && node tools/research/validate.mjs and report its result.
Quote the offending text exactly.`,
      { phase: 'Verify', label: 'verify:data', schema: FINDINGS_SCHEMA },
    ),
  () =>
    agent(
      `${RULES}

YOU ARE A DESIGN, ACCESSIBILITY AND QA REVIEWER for the research sections at ${LOCAL}/_research-preview.html (and inside ${LOCAL}/index.html if it exists and has the mounts). Screenshot at 390x844 and 1280x800, scrolling through everything in steps, in BOTH languages; open the evidence of several feature cells, switch the theme chart to every app, open a screenshot thumbnail, expand the competitor quotes; produce a print-media PDF with tools/report-print.mjs or your own script and inspect the page breaks. View every image. Report: console errors; anything clipped, overlapping or overflowing at 390px (the feature matrix and the charts are the risk); controls under 44px on mobile or unreachable by keyboard; missing focus styles; charts without a text / table equivalent or that fail in greyscale; evidence that is invisible in print; untranslated or mixed-language strings; unnatural Chinese (must be Taiwanese Traditional Chinese); and every place where the design falls below the rest of the site (crowding, weak hierarchy, a wall of identical boxes, the three stages not reading as one argument from comparison to evidence to problems). Give a concrete fix for each.`,
      { phase: 'Verify', label: 'verify:design', schema: FINDINGS_SCHEMA },
    ),
])

const findings = reviews.filter(Boolean).flatMap((r) => r.findings)
log(`research sections findings: ${findings.length}`)

phase('Fix')
let fix = null
if (findings.length) {
  fix = await agent(
    `${RULES}

YOU ARE THE FIXER for assets/research.js, assets/research.css and _research-preview.html. Reproduce each finding below; fix real ones at the root cause; explain with evidence any that are not real. Blockers and majors are mandatory; do minors where cheap. Integrity and data-fidelity findings come first. If a finding is really a problem in the data file (not in the rendering), do not patch around it in the renderer: report it under "data problems" with the exact field. Re-screenshot at 390 and 1280 in both languages afterwards, and check the sections inside ${LOCAL}/index.html if it exists.

FINDINGS:
${JSON.stringify(findings, null, 1)}

Return each finding with status fixed / not-a-bug / not-fixed / data-problem and one line of evidence.`,
    { phase: 'Fix', label: 'fix' },
  )
}

return { render, verdicts: reviews.filter(Boolean).map((r) => r.verdict), findings, fix }
