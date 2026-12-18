export const meta = {
  name: 'ux-course-report-site',
  description: 'Build the Design Thinking project site (process, testing kit, results with real statistics) and verify it',
  phases: [
    { title: 'Foundation', detail: 'shell, styles, i18n, data schema, statistics engine with tests' },
    { title: 'Pages', detail: 'process, testing kit, results' },
    { title: 'Verify', detail: 'independent statistics check, honesty audit, visual and link QA' },
    { title: 'Fix', detail: 'apply confirmed findings' },
  ],
}

const ROOT = 'C:\\Users\\baswa\\Videos\\app'
const RULES = `
PROJECT: ${ROOT} — an Expo app whose web export is deployed to GitHub Pages at https://nikhilafk.github.io/watsons-tw-redesign/ . Anything in ${ROOT}\\public\\ is copied to the site root, so you are building a plain static site in ${ROOT}\\public\\report\\ (no framework, no build step, no CDN or network dependencies; vanilla HTML/CSS/JS only). It must work both at /watsons-tw-redesign/report/ and when opened from file://, so use only RELATIVE links between report files. The prototype itself lives one level up (href "../").

CONTEXT: a university course "User Experience Design (B)". A student group is redesigning the Watsons Taiwan (台灣屈臣氏) mobile app. The professor requires the five Design Thinking stages preceded by research: 00 Research & Analysis (compare 3–5 similar apps, explain why chosen), 01 Empathize (reviews, interviews, questionnaires), 02 Define (problems, objectives), 03 Ideate (IA or mind map, 3–5 concepts, select one), 04 Prototype (wireframes, IA, visual interfaces, interactive prototypes — old AND new version), 05 Test (10–30 participants; each tests the OLD version first then the NEW; task completion time in seconds; SUS questionnaire; interview anyone under 70, mandatory under 50; 3–5 interview questions on usability, efficiency, visual design, experience; session under 30 minutes; each participant only once). Deliverables: usability testing report with questionnaire statistics and interview findings; final presentation; 1–3 minute video; final checklist = project name, old Figma link, new Figma link, questionnaire link, YouTube video link, final report PDF/PPT.

ABSOLUTE HONESTY RULE: the students' research, participants, SUS answers, timings and interview transcripts are NOT in this project. NEVER invent findings, participants, quotes, numbers, competitor facts, review excerpts or conclusions. Where real content is missing, render a clearly labelled empty slot ("待填入 / To be filled in by the team") that says exactly what belongs there and how to add it. Real material you MAY use: ${ROOT}\\docs\\concepts\\README.md and the images in ${ROOT}\\docs\\concepts\\ (three rendered concept directions and the selection rationale, plus an "observed problems" list that comes only from screenshots of the current app — label it as observation, not user research), ${ROOT}\\docs\\reference\\*.png (seven screenshots of the current Watsons app), ${ROOT}\\docs\\DESIGN_SYSTEM.md, ${ROOT}\\README.md, and screenshots of the new prototype in ${ROOT}\\tools\\shots\\ (e.g. z-final.png, w-A.png, w-B.png, w-C.png, x-2.png). Copy any image you use into ${ROOT}\\public\\report\\img\\ (resize with ImageMagick to at most 1600px wide, JPEG/WebP/PNG as appropriate).

VISUAL LANGUAGE (match the prototype's「屈臣氏之窗」system): ink-green #0F2B28 for immersive blocks, rice-paper #F4F1EA canvas, porcelain #FBFAF6 surfaces, charcoal #17201E text, secondary #56605C, hairlines #CFC8BB, logo teal #00A0A0 only as small signals, logo red #E42313 only as a thin underline under key numbers, gold #C9A66B on dark. Large asymmetric corner radii on hero blocks. Headlines in a Ming/serif stack ("Noto Serif TC","Songti TC","PMingLiU",serif), body in a sans stack ("Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif), numerals light and large. No emoji, no gradients as decoration, no card grids of identical boxes, no heavy shadows. It is a responsive document site (reads well at 390px and at 1280px) and prints cleanly to PDF (print stylesheet) because the team must submit a PDF report.
The official Watsons logo SVG is at ${ROOT}\\assets\\brand\\watsons-logotype.svg — copy it to public/report/img/ and use it unmodified; add the line "非官方學術專題 · Unofficial academic project" near it.

LANGUAGE: bilingual with a toggle (繁體中文 default, English). Implement with data-zh / data-en attributes or paired spans handled by the shared i18n helper in assets/site.js. Natural Taiwanese Traditional Chinese.

WORKING RULES: allowed shell commands only — node, npx tsc, python -I, magick, ls, grep, cat, sed -n, cp, mkdir. No installs, no network, no git, no starting or stopping servers, no PowerShell. To see a page, screenshot it from disk: \`cd ${ROOT} && MSYS_NO_PATHCONV=1 APP_URL="file:///C:/Users/baswa/Videos/app/public" node tools/shot.mjs /report/index.html tools/shots/rep-<name>.png --w 390 --h 844 --wait 1500\` (also --w 1280 --h 800; --scroll N; --click "text"), then view the PNG with the Read tool. Fix any console errors it prints.
Your final message is returned to the coordinator as data: list files written, what each does, anything unverified, and open issues.`

const FOUNDATION_SCHEMA = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' } },
    csvHeader: { type: 'string' },
    statsApi: { type: 'string' },
    cssClasses: { type: 'string' },
    testsPassed: { type: 'boolean' },
    notes: { type: 'string' },
  },
  required: ['files', 'csvHeader', 'statsApi', 'cssClasses', 'testsPassed', 'notes'],
}

const PAGE_SCHEMA = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
    unverified: { type: 'string' },
    emptySlots: { type: 'array', items: { type: 'string' } },
  },
  required: ['files', 'summary', 'unverified', 'emptySlots'],
}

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

phase('Foundation')
const foundation = await agent(
  `${RULES}

YOUR TASK — build the shared foundation in ${ROOT}\\public\\report\\ that three other engineers will build pages on:

1. assets/site.css — the complete stylesheet (tokens as CSS variables, typography, layout primitives, header with the logo + four-page nav (流程 Process: index.html · 測試工具 Testing kit: test.html · 結果 Results: results.html · 繳交 Submission: submit.html) + language toggle, stage section styles with large numerals 00–05, the "empty slot" component, figure/phone-frame components for screenshots, tables, form controls, buttons, a stat block (big number + label + thin red underline), chart container, print stylesheet). Document every reusable class in a comment block at the top.
2. assets/site.js — i18n toggle (persisted in localStorage, default zh), nav highlighting, and tiny DOM helpers. No dependencies.
3. assets/stats.js — a dependency-free statistics engine that works both in the browser (window.UXStats) and in Node (module.exports). It must provide: CSV parse/serialize for the schema below (tolerant of BOM, quoted fields, CRLF, blank lines; reports row-level validation errors instead of throwing); SUS scoring per participant (odd items: score−1, even items: 5−score, sum × 2.5; reject incomplete or out-of-range responses) and the standard adjective/grade interpretation with its source noted in a comment; descriptive statistics (n, mean, sample SD, median, min, max, 95% CI of the mean); paired-samples t-test (t, df, two-tailed p via the regularized incomplete beta function, mean difference, 95% CI, Cohen's d for paired samples); Wilcoxon signed-rank test (W, normal approximation with continuity and tie correction, and an exact p for n ≤ 20); a Shapiro–Wilk or other documented normality check on the paired differences to advise which test to report; per-task and overall time comparisons; and the interview flags (SUS < 70 invite, < 50 mandatory).
   Data schema (one row per participant; define the exact header and document it): participant id, gender, age, department, occupation, app usage frequency, then for each of 4 tasks the completion time in seconds for the old version and for the new version plus completed yes/no, then SUS item 1–10 answers (1–5) for the OLD version and SUS item 1–10 for the NEW version, then free-text notes. Task names are configurable (default labels: 搜尋商品 Find a product / 查看優惠價格 Check a price or offer / 加入購物車並結帳 Add to cart and check out / 查詢門市 Find a store).
4. assets/stats.test.js — a Node test file (\`node public/report/assets/stats.test.js\`) with known-answer tests: SUS examples computed by hand, a paired t-test and Wilcoxon example whose expected values you derive INDEPENDENTLY with Python's standard library (write the reference computation in a comment) — do not just assert what the code outputs. All tests must pass.
5. data-template.csv — header row only (no participants).
6. ${ROOT}\\tools\\report-fixture.csv — a SYNTHETIC 12-row fixture used only to test charts and statistics. It must live in tools/ (never deployed) and its first column values must start with "FIXTURE-" so it can never be mistaken for real data.
7. A minimal page skeleton file _template.html that shows exactly how a page should include the header, nav, toggle and footer, so the other engineers copy it.

Return the exact CSV header string, a precise description of the stats.js API (function names, arguments, return shapes) and the list of CSS classes.`,
  { phase: 'Foundation', label: 'foundation', schema: FOUNDATION_SCHEMA },
)

const CONTRACT = `
FOUNDATION ALREADY BUILT (read the files before writing): ${ROOT}\\public\\report\\assets\\site.css, site.js, stats.js, _template.html, data-template.csv; synthetic test fixture at ${ROOT}\\tools\\report-fixture.csv (rows start with FIXTURE-, never ship it or copy its numbers into a page).
CSV header: ${foundation ? foundation.csvHeader : '(read data-template.csv)'}
stats.js API: ${foundation ? foundation.statsApi : '(read assets/stats.js)'}
CSS classes: ${foundation ? foundation.cssClasses : '(read assets/site.css)'}
Do not edit the shared assets; if you need a change, add page-specific CSS/JS in your own file and report the request.`

phase('Pages')
const pages = await parallel([
  () =>
    agent(
      `${RULES}\n${CONTRACT}

YOUR TASK — write ${ROOT}\\public\\report\\index.html (+ assets/process.css / process.js if needed): the PROCESS page, a designed case study of the whole project organised by the professor's stages.
- Hero: project name, one-sentence purpose, a phone-framed screenshot of the new prototype, and a prominent link "開啟新版原型 Open the new prototype" (href "../").
- A stage rail 00–05 showing at a glance which stages have content and which are waiting on the team (derive it from the page content, do not hard-code optimism).
- 00 Research & Analysis: empty slot for the 3–5 app comparison, rendered as a comparison table skeleton (columns: app, why chosen, strengths, weaknesses, what we learn) with the rows to be filled; plus the real "observed problems in the current Watsons app" list from docs/concepts/README.md with the seven reference screenshots, explicitly labelled as the designers' observation from screenshots, not user research.
- 01 Empathize: empty slots for existing reviews, interview summary, questionnaire summary (say what evidence each needs).
- 02 Define: empty slots for problem statements and design objectives; show the format (e.g. "使用者需要…因為…" / How-might-we) without filling in invented answers.
- 03 Ideate: REAL content — the three concept directions with their rendered frames (docs/concepts/a1.png … c2.png), the comparison table and the selection rationale from docs/concepts/README.md, and the new information architecture drawn as a real diagram in inline SVG (今日 / 課題 / 優惠 dock + search; product sheet; bag; pass; and the routes listed in docs/DESIGN_SYSTEM.md).
- 04 Prototype: the new version — key screens (use tools/shots strips cropped into individual phone frames with ImageMagick), the design system in brief, what changed versus the current app (table from README.md), link to the live prototype; and the OLD version — an honest status block: the course requires an old-version prototype and Figma links for both, the project currently has neither, with what is needed.
- 05 Test: a short description of the required protocol and links to test.html and results.html.
Make it genuinely well designed (editorial rhythm, varied layout, large numerals, real imagery) at 390px and 1280px, and printable. Verify by screenshot at both widths, scrolled through the whole page.`,
      { phase: 'Pages', label: 'page:process', schema: PAGE_SCHEMA },
    ),
  () =>
    agent(
      `${RULES}\n${CONTRACT}

YOUR TASK — write ${ROOT}\\public\\report\\test.html (+ assets/test.js, assets/test.css if needed): the TESTING KIT a researcher uses on a phone or laptop while running one participant session, following the professor's six steps exactly.
- A session flow with clear steps: (1) participant information (id, gender, age, department, occupation, app usage frequency); (2) OLD version first — for each of the 4 tasks a large start/stop timer recording seconds to one decimal, a completed yes/no control, and a field for the link to the old prototype (configurable, stored locally); (3) SUS for the old version; (4) NEW version — same tasks and timers, with the link defaulting to "../"; (5) SUS for the new version; (6) summary showing both SUS scores computed with UXStats, and a clear flag: below 70 → invite to interview, below 50 → interview required, with the interview question prompts area (3–5 questions the team writes themselves, editable and saved locally; provide the four required topics — usability, efficiency, visual design, experience — as headings, not invented questions) and a notes field.
- The order old → new is enforced. A session-length clock warns at 25 minutes (limit is 30).
- SUS: the 10 standard items in Traditional Chinese and English with a 1–5 agreement scale; make the item wording editable in a settings panel because the team may use their own approved translation; say so on the page.
- Task labels and prototype links are editable in the settings panel.
- Saving a session appends a row to a local dataset (localStorage) using EXACTLY the shared CSV schema; show the list of saved participants with delete/undo; "Download CSV", "Copy CSV", and "Import CSV" (merge, reject duplicate participant ids — each participant may take part only once, so warn on a duplicate id). Never transmit data anywhere; state that on the page.
- Accessible, large touch targets, works offline, survives a reload mid-session (state persisted).
Test it for real: use Node with a small DOM-less harness for the pure logic you write, and screenshot the page; simulate one full session through the UI if the screenshot tool's --click allows, otherwise say exactly what was not exercised.`,
      { phase: 'Pages', label: 'page:testing-kit', schema: PAGE_SCHEMA },
    ),
  () =>
    agent(
      `${RULES}\n${CONTRACT}

Before writing any chart code, invoke the "dataviz" skill with the Skill tool and follow it (adapt its palette to this site's tokens).

YOUR TASK — write ${ROOT}\\public\\report\\results.html and ${ROOT}\\public\\report\\submit.html (+ assets/results.js, results.css): 
RESULTS page — the usability testing report the professor asks for (questionnaire statistical analysis + interview findings), generated from the team's own data:
- Data source: reads the dataset saved by the testing kit (same localStorage key — read test.html's code if it exists, otherwise define the key "uxreport.dataset.v1" and document it), or a pasted/uploaded CSV, or ${'`'}data.csv${'`'} next to the page if the team commits one (fetch it relatively and fail quietly under file://). With NO data, the page shows the full report structure with every number as an empty state and plain instructions — never sample numbers. A "Load synthetic fixture" control is allowed ONLY if it requires an explicit click, loads rows whose ids start with FIXTURE-, and then shows a persistent, unmissable banner "合成測試資料，非實驗結果 · Synthetic fixture, not study results" on screen and in print; and the fixture must be embedded in results.js as clearly named constants, not presented as findings.
- Sections, in this order: Experimental design (objectives and procedure — the fixed protocol from the brief, plus editable team text); Participant demographics (n, gender, age summary, department/occupation, usage frequency) with a chart; Task completion time old vs new (per task and total: n, mean, SD, median, mean difference, % change, paired t-test t/df/p, Wilcoxon W/p, Cohen's d, 95% CI, completion rate) with a paired/dumbbell or grouped chart; SUS analysis (per-version mean, SD, distribution, grade/adjective, paired test old vs new, the 68 benchmark line and its source) with a chart; a normality note saying which test to report; Interview list (participants under 70 and under 50, auto-derived) and an editable interview findings area grouped by the four required topics, saved locally — empty by default; Discussion and Conclusion as editable team text, empty by default, with a neutral auto-generated FACT summary sentence built only from computed numbers (e.g. "新版平均完成時間較舊版短 X 秒 (t(df)=…, p=…)"), phrased correctly for significant and non-significant results and for n too small to test (n < 3 → no test, say why).
- All statistics come from UXStats; do not re-implement them. Charts are hand-written SVG, accessible (title/desc, table fallback), legible in print and at 390px.
- "Export report" = print stylesheet producing a clean multi-page PDF; "Download summary CSV" of the computed statistics.
SUBMISSION page — the professor's final checklist (project name, old-version Figma link, new-version Figma link, questionnaire link, YouTube video link, final report PDF/PPT) as editable fields saved locally with a completed count "n/6", link validation (must be reachable-looking URLs; flag that the brief asks for Figma links while the new version is currently a coded prototype at ../), the course milestones with dates (12/04 and 12/11 usability testing report, 12/18 final presentation + 1–3 minute video, 01/08 final submission, late submissions not permitted), and a storyboard outline for the 1–3 minute video following Empathize → Define → Ideate → Prototype → Test (structure only, no invented results).
Verify with the synthetic fixture: numbers on the page must equal an independent recomputation you do in Python's standard library for at least the total-time paired t-test and both SUS means; report the comparison. Screenshot empty state and fixture state at 390 and 1280 wide.`,
      { phase: 'Pages', label: 'page:results', schema: PAGE_SCHEMA },
    ),
])

phase('Verify')
const built = pages.filter(Boolean)
log(`pages built: ${built.length}/3`)
const reviews = await parallel([
  () =>
    agent(
      `${RULES}

YOU ARE AN INDEPENDENT STATISTICS AUDITOR. Do not trust the authors. Audit ${ROOT}\\public\\report\\assets\\stats.js and how ${ROOT}\\public\\report\\assets\\results.js and test.js use it.
1. Re-derive expected values yourself in Python (standard library only: implement the t distribution CDF via the regularized incomplete beta function or numerical integration, the exact Wilcoxon signed-rank distribution by enumeration, SUS scoring by the published rule) for the synthetic fixture ${ROOT}\\tools\\report-fixture.csv AND for at least three adversarial datasets you construct: ties and zero differences, n=2 and n=3, all-identical values (zero variance), missing/incomplete SUS answers, a participant who did not complete a task, extreme outliers.
2. Run the same data through stats.js in Node and compare to at least 6 significant figures where applicable.
3. Check the wording the results page generates from those numbers (significant vs not, direction of improvement — lower time is better, higher SUS is better — degrees of freedom, one- vs two-tailed, what happens to incomplete tasks, whether the SUS grade thresholds match their cited source).
Report every discrepancy with the dataset, expected value, actual value and the line responsible. Default to reporting when unsure.`,
      { phase: 'Verify', label: 'verify:statistics', schema: FINDINGS_SCHEMA },
    ),
  () =>
    agent(
      `${RULES}

YOU ARE AN ACADEMIC-INTEGRITY AUDITOR. Read every file under ${ROOT}\\public\\report\\ (HTML, JS, CSV) in full, in both languages. Find ANY content that presents invented material as if it were the team's research or results: fabricated participants, numbers, percentages, quotes, review excerpts, competitor facts, personas, interview findings, conclusions, "users said", claims that the redesign improved anything, or filled-in problem statements/objectives. Check that: the synthetic fixture can only appear after an explicit click and is unmistakably labelled on screen and in print; data-template.csv has no participant rows; tools/report-fixture.csv was not copied into public/ as data.csv; the "observed problems" list is labelled as designers' observation from screenshots; the page does not claim Figma prototypes or an old-version prototype exist; claims about the prototype match ${ROOT}\\README.md and ${ROOT}\\docs\\concepts\\README.md; nothing implies affiliation with Watsons; the SUS item wording is the standard instrument and is attributed. Also check each stage against the professor's requirements listed above and report any requirement the site neither covers nor flags as outstanding. Quote the offending text exactly.`,
      { phase: 'Verify', label: 'verify:integrity', schema: FINDINGS_SCHEMA },
    ),
  () =>
    agent(
      `${RULES}

YOU ARE A DESIGN AND QA REVIEWER. For each of index.html, test.html, results.html, submit.html in ${ROOT}\\public\\report\\: screenshot at 390×844 and 1280×800, scrolling through the whole page in steps, in BOTH languages (click the language toggle), and for results.html in both the empty state and after loading the synthetic fixture. View every screenshot. Report: console errors; broken or absolute links and missing images (check every href/src resolves on disk and is relative); text overflow, clipped or overlapping elements, untranslated strings, mixed-language leftovers; controls under 44px on mobile; anything unreadable in print (check the print stylesheet by reading it and by screenshotting with the screen media if you cannot emulate print — say which); charts that are illegible at 390px or lack a table fallback; places where the design falls below the standard of the prototype's visual system (generic card grids, default form styling, weak hierarchy) with a concrete fix. Also exercise the testing kit end to end as far as the screenshot tool allows (clicks) and report exactly what you could not exercise.`,
      { phase: 'Verify', label: 'verify:design-qa', schema: FINDINGS_SCHEMA },
    ),
])

const findings = reviews.filter(Boolean).flatMap((r) => r.findings)
const serious = findings.filter((f) => f.severity !== 'minor')
log(`findings: ${findings.length} total, ${serious.length} blocker/major`)

phase('Fix')
let fix = null
if (findings.length) {
  fix = await agent(
    `${RULES}

YOU ARE THE FIXER. Independent reviewers audited the report site in ${ROOT}\\public\\report\\. Below are their findings as JSON. For each one: reproduce it yourself first; if it is real, fix it at the root cause (you may edit any file under public/report/ including the shared assets, and tools/report-fixture.csv); if it is not real, say why with evidence. Blockers and majors are mandatory; do minors where cheap. Statistics fixes must keep \`node public/report/assets/stats.test.js\` passing and you must add a regression test for each statistics bug. After fixing, re-screenshot the affected pages at 390 and 1280 and re-run the tests. Integrity findings take priority over everything: when in doubt, remove the content and leave a labelled empty slot.

FINDINGS:
${JSON.stringify(findings, null, 1)}

Return a list of each finding with status fixed / not-a-bug / not-fixed and one line of evidence, plus the final test output.`,
    { phase: 'Fix', label: 'fix:apply-findings' },
  )
}

return {
  foundation,
  pages: built,
  verdicts: reviews.filter(Boolean).map((r) => r.verdict),
  findingCount: findings.length,
  seriousCount: serious.length,
  findings,
  fix,
}