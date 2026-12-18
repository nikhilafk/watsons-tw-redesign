
// =================================================================================================
// Everything below was rewritten after the brief changed: ONE website (no Figma), the old-version
// prototype exists, desk research is real and sourced, and responses are collected in Google Sheets.
// The foundation above is unchanged, so its cached result is reused on resume.
// =================================================================================================

const SITE = ROOT + '\\site'
const LOCAL = 'http://localhost:4173/watsons-tw-redesign'

const RULES2 = `
PROJECT: ${ROOT}. ONE website for a university UX course project, deployed to GitHub Pages at https://nikhilafk.github.io/watsons-tw-redesign/ :
  /        the PROJECT SITE (what you are building). Source folder: ${SITE}\\  (pages sit directly in it: index.html, test.html, ...; shared files in ${SITE}\\assets\\)
  /old/    the OLD-version prototype: a clickable recreation of the CURRENT Watsons Taiwan app, the experimental baseline. Source: ${SITE}\\old\\ . Another team is finishing it right now: never edit it.
  /new/    the NEW-version prototype: the redesigned app (a single-page web app that runs only over http, never from file://). Never edit it.
The project site is plain static HTML/CSS/JS: no framework, no build step, no CDN, no web fonts from the network, no external requests of any kind except the optional Google Sheets endpoint described below. Use only RELATIVE links ("old/index.html", "new/", "test.html", "assets/site.css").
NOTE: the shared foundation used to live in ${ROOT}\\public\\report\\ and has been MOVED to ${SITE}\\ . Any older note that says public\\report means ${SITE}.

A LOCAL SERVER IS ALREADY RUNNING and serves the whole site exactly as GitHub Pages will: ${LOCAL}/ (project site), ${LOCAL}/old/index.html, ${LOCAL}/new/ . Never start or stop servers.

COURSE CONTEXT: "User Experience Design (B)". A student team redesigns the Watsons Taiwan (台灣屈臣氏) mobile app and compares it with the current app. The professor requires the Design Thinking stages, in this order: 00 Research & Analysis (compare 3-5 similar apps, explain why they were chosen), 01 Empathize (existing reviews, interviews, questionnaires), 02 Define (problems, objectives), 03 Ideate (IA or mind map, 3-5 concepts, select one), 04 Prototype (wireframes, IA, visual interfaces, interactive prototypes: OLD and NEW version), 05 Test (10-30 participants; each participant tests the OLD version first, then the NEW; the researcher measures task completion time in seconds; SUS questionnaire; invite anyone scoring under 70 to an interview, under 50 the interview is mandatory; 3-5 interview questions on usability, efficiency, visual design and user experience, recorded and transcribed; a session lasts at most 30 minutes; each participant takes part only once; record gender, age, department, occupation and app usage frequency). Deliverables: usability testing report (questionnaire statistical analysis + interview findings; suggested sections: experimental design, participant demographics, task completion time old vs new, SUS analysis, statistics with mean / SD / appropriate tests, interview results, discussion, conclusion) due 12/04 and 12/11; final presentation + 1-3 minute video (Empathize -> Define -> Ideate -> Prototype -> Test) on 12/18; final submission 01/08 with a checklist: project name, old-version prototype link, new-version prototype link, questionnaire link, YouTube video link, final report PDF/PPT. Late submissions are not permitted.
THE PROFESSOR HAS EXPLICITLY ALLOWED THIS TEAM TO DELIVER EVERYTHING AS ONE WEBSITE INSTEAD OF FIGMA. The prototype links ARE this site's old/ and new/. Never mention Figma anywhere on the site, not even as something missing or optional.

SHARED CONFIGURATION (read it first, never duplicate its text in a page): ${SITE}\\assets\\config.js defines window.UX_CONFIG = { project { name, course, disclaimer }, prototypes { old { url, storageKey, label }, new { url, quietUrl, storageKey, label } }, testPersona { name, phone, address }, tasks [ { id 1-4, key "t1".."t4", title { zh, en }, scenario { zh, en }, success { zh, en }, answer { zh, en } | null, detect { event, productId | storeId, alsoScreen?, completes }, expected? } ], interviewQuestions [ { topic, zh, en } ], milestones [ { date, title } ], sheets { endpoint } }. Task wording, expected answers, interview prompts and milestones come from there. The four tasks are: t1 搜尋商品, t2 查看優惠價格, t3 加入購物車並結帳, t4 查詢門市.

PROTOTYPE EVENTS: when a prototype runs inside an iframe on this site it posts messages to the parent page: { type: "ux-event", version: "old" | "new", event, ..., t: <epoch ms> } with event = "ready" | "screen" { path } | "search" { query } | "product-view" { productId } | "cart-add" { productId, qty } | "order-placed" { orderId, total, coupon, delivery, productIds, itemCount } | "store-view" { storeId } | "coupon" { code } . (The old version also posts a legacy { type: "ux-task-done", version: "old", task: n } message; treat it as a completion signal for task n.) Only accept messages whose origin equals location.origin. Each prototype keeps its state in localStorage (keys in UX_CONFIG.prototypes.*.storageKey) on this same origin, so a page of this site can reset a prototype by removing that key and reloading the iframe.

GOOGLE SHEETS COLLECTION: the team collects responses in their own Google Sheet through a small Apps Script web app. ${SITE}\\assets\\sheets-client.js (owned by another team: do not edit it; if it is missing or looks older than ${ROOT}\\tools\\google-sheets\\sheets-client.js, copy that file over it with cp) provides window.UXSheets:
  UXSheets.config() -> { endpoint, key, source }          UXSheets.configure({ endpoint, key })       UXSheets.clearConfig()
  UXSheets.ping() -> { ok, keySet, counts { responses, interviews }, publishedAt }                    UXSheets.check() -> { ok } when the key is right
  UXSheets.append(tab, record, { unique, mode }) with tab "responses" | "interviews" -> { ok: true, row, replaced } or a refusal { ok: false, error: "duplicate" | "bad-key" | "no-key-set" | "too-large" | "bad-request", message } or, when the network is down, { ok: false, queued: true } (it is kept in an offline queue and sent later)
  UXSheets.pending() -> number waiting in the offline queue           UXSheets.flush() -> { sent, left, refused }
  UXSheets.rows(tab) -> { ok, header [..], rows [[..]] } (needs the key)
  UXSheets.publish(snapshot) / UXSheets.unpublish() (need the key)    UXSheets.published() -> { ok, publishedAt, snapshot } (public)
  UXSheets.saveContent([ { id, zh, en } ]) (needs the key)            UXSheets.content() -> { ok, items [ { id, zh, en, updatedAt } ] } (public)
  UXSheets.setupLink(pageUrl, { includeKey })   UXSheets.applySetupFromHash()   UXSheets.toTSV(header, rows)   UXSheets.parseTable(text)
  Every call resolves (never rejects); failures look like { ok: false, error, message } with a message in Traditional Chinese you can show as it is. Nothing is sent anywhere unless the team has configured an endpoint. With no endpoint configured every page must still work fully on its own device (localStorage + CSV/TSV copy, download and paste).
  A mock of the Google endpoint may be running for local trials at http://localhost:8787/exec with the key "demo-key-1234" (check with: curl -s "http://localhost:8787/exec?action=ping"). It only accepts localhost when UXSheets.allowLocalEndpoints === true: set that ONLY inside your own test scripts, never in shipped code. If the mock is not running, test the Sheets paths with a stubbed window.UXSheets in your test script and say so in your report.

ABSOLUTE HONESTY RULE: usability-test results do not exist yet. The team will collect them with this site. NEVER invent participants, timings, SUS answers, interview answers, quotes, percentages or conclusions, and never state or imply that the new version performed better. Where the team's own content is missing, render a clearly labelled empty slot ("待填入 / To be filled in by the team") that says exactly what belongs there. Real material you MAY use: ${ROOT}\\docs\\concepts\\README.md and the images in ${ROOT}\\docs\\concepts\\ (three rendered concept directions and the selection rationale), ${ROOT}\\docs\\reference\\*.png (seven screenshots of the current Watsons app), ${ROOT}\\docs\\DESIGN_SYSTEM.md, ${ROOT}\\README.md, screenshots in ${ROOT}\\tools\\shots\\, images already in ${SITE}\\img\\, and screenshots you take yourself of ${LOCAL}/old/ and ${LOCAL}/new/. A synthetic fixture exists only for testing charts (${ROOT}\\tools\\report-fixture.csv, ids start with FIXTURE-): it may appear on a page only after an explicit click and under a persistent, unmissable banner "合成測試資料，非實驗結果 · Synthetic fixture, not study results", on screen and in print.

VISUAL LANGUAGE (match the new prototype's「屈臣氏之窗」system): ink-green #0F2B28 for immersive blocks, rice-paper #F4F1EA canvas, porcelain #FBFAF6 surfaces, charcoal #17201E text, secondary #56605C, hairlines #CFC8BB, logo teal #00A0A0 only as small signals, logo red #E42313 only as a thin underline under key numbers, gold #C9A66B on dark. Large asymmetric corner radii on hero blocks. Headlines in a Ming/serif stack, body in a sans stack, numerals light and large (all defined in assets/site.css). No emoji, no decorative gradients, no grids of identical cards, no heavy shadows. Responsive (reads well at 390px and at 1280px) and printable. The official Watsons logo is at ${SITE}\\img\\ (unmodified) with the line "非官方學術專題 · Unofficial academic project" near it.

LANGUAGE: bilingual with the existing toggle (繁體中文 default, English) using the i18n helper in assets/site.js. Natural Taiwanese Traditional Chinese (never Simplified, never mainland wording), NT$ for money.

SITE NAVIGATION (same on every page, in this order; update the shared header in every page you own and tell the coordinator if assets/site.js needs a change): 流程 Process (index.html) · 原型 Prototypes (prototype.html) · 測試工具 Testing kit (test.html) · 測試報告 Report (results.html) · 繳交 Submission (submit.html) · and a small secondary link 資料收集設定 Data collection (sheets.html).

WORKING RULES: allowed shell commands only: node, npx tsc, python -I, magick, ls, grep, cat, sed -n, cp, mkdir, curl (only to http://localhost). No installs, no external network, no git, no starting or stopping servers, no PowerShell. Create files with the Write tool (long shell heredocs fail on this machine).
To look at a page: cd ${ROOT} && MSYS_NO_PATHCONV=1 APP_URL="${LOCAL}" node tools/shot.mjs /index.html tools/shots/site-<name>.png --w 390 --h 844 --wait 1500   (also --w 1280 --h 800; --scroll N; --click "text", repeatable), then view the PNG with the Read tool. For real interaction tests (typing, multi-step flows, iframes, localStorage, postMessage) write your own puppeteer-core scripts in ${ROOT}\\tools\\qa\\ (puppeteer-core is installed in ${ROOT}\\tools\\node_modules; copy the way tools/shot.mjs launches Chrome). Fix every console error.
Your final message is returned to the coordinator as data: files written, what each does, what you verified and how, anything unverified, open issues.`

const CONTRACT = `
FOUNDATION ALREADY BUILT (read the files before writing): ${SITE}\\assets\\site.css, site.js, stats.js, config.js, ${SITE}\\_template.html, ${SITE}\\_components.html (component gallery), ${SITE}\\data-template.csv.
CSV header (one row per participant): ${foundation ? foundation.csvHeader : '(read data-template.csv)'}
stats.js API: ${foundation ? foundation.statsApi : '(read assets/stats.js)'}
CSS classes: ${foundation ? foundation.cssClasses : '(read assets/site.css)'}
Do not edit assets/site.css, site.js, stats.js or config.js; put page-specific CSS/JS in your own files and report any change you need in them.
The Google Sheet tab "responses" stores exactly the CSV columns above plus three bookkeeping columns the endpoint adds (submitted_at, client_id first). Anything reading rows back must map columns by header name and ignore unknown columns.`

phase('Pages')
const pages = await parallel([
  () =>
    agent(
      `${RULES2}\n${CONTRACT}

YOUR TASK: write ${SITE}\\index.html (+ assets/process.css, assets/process.js as needed): the PROCESS page, the front door of the whole project, telling the story strictly in the professor's order 00 -> 05. It replaces nothing else: it links to everything else.
- Hero: project name (from UX_CONFIG), one-sentence purpose, the old and the new version shown side by side in two phone frames (take fresh screenshots of ${LOCAL}/old/index.html and ${LOCAL}/new/ at 393x852), and two clear links: 開啟舊版原型 (old/index.html) and 開啟新版原型 (new/), plus a link to prototype.html (both in one view).
- A compact "what is on this site" strip that maps the professor's final checklist to where each item lives (old prototype link, new prototype link, questionnaire = test.html, report = results.html, video and files = submit.html).
- A stage rail 00-05 showing at a glance what each stage contains and what still waits for the team's own data (derive it from the page, do not hard-code optimism).
- 00 Research & Analysis, 01 Empathize, 02 Define: another engineer renders the team's sourced desk research into these stages from a data file. You provide the section shells: headings, a one-paragraph introduction of what the stage is for, and EMPTY mount points <div id="research-00" class="research-mount"></div>, <div id="research-01" class="research-mount"></div>, <div id="research-02" class="research-mount"></div>, each containing a short fallback line ("桌面研究內容載入中；若未顯示，請重新整理 / Desk research is loading") that the renderer will replace. At the end of the page load, in this order: assets/config.js, assets/research-data.js, assets/research.js (these two files are written by the other engineer and may not exist yet: the page must not break without them). In 00 also keep the designers' own observation list of the current app with the seven reference screenshots from docs/concepts/README.md, explicitly labelled as the designers' observation from screenshots (not user research). In 01 add labelled empty slots for the team's own interviews and questionnaire before the redesign (待填入), and a sentence that first-hand evidence from the usability test (SUS and interviews) is reported in stage 05.
- 03 Ideate: REAL content: the three concept directions with their rendered frames (docs/concepts/a1.png ... c2.png), the comparison table and the selection rationale from docs/concepts/README.md, and the information architecture drawn as real diagrams in inline SVG: the CURRENT app's IA (首頁 / 分類 / 發現 / 購物袋 / 會員中心 tab bar and what sits under each, from the screenshots and site/old/) next to the NEW app's IA (今日 / 課題 / 優惠 dock + search; product sheet; bag; pass; routes from docs/DESIGN_SYSTEM.md).
- 04 Prototype: (a) wireframes: draw low-fidelity structural wireframes in inline SVG of three key screens in both versions (home, product, checkout), old next to new, labelled as structural layouts; (b) the OLD version: what it is (a recreation of the current app from the seven screenshots, same products, prices, coupons and stores as the new version, deliberately not improved because it is the experimental baseline), four or five of its screens in phone frames (screenshot them from ${LOCAL}/old/: index.html, categories.html, product.html?id=bioderma-sensibio-h2o, bag.html, stores.html; if one is not there yet, skip it and report it), and the link; (c) the NEW version: key screens, the design system in brief, what changed versus the current app (table from README.md), and the link.
- 05 Test: the six-step protocol exactly as required, the four tasks rendered from UX_CONFIG.tasks (title, scenario, success criterion; do NOT print the expected answers here, participants may see this page), what is measured, and links to test.html (run a session), results.html (report) and sheets.html (where the data goes). If UXSheets has an endpoint configured, show "目前已收到 n 份資料" from UXSheets.ping(); otherwise show nothing.
Make it genuinely well designed (editorial rhythm, varied layout, large numerals, real imagery) at 390px and 1280px, and printable. Verify by screenshot at both widths, scrolled through the whole page, in both languages.`,
      { phase: 'Pages', label: 'page:process', schema: PAGE_SCHEMA },
    ),
  () =>
    agent(
      `${RULES2}\n${CONTRACT}

YOUR TASK: write ${SITE}\\test.html (+ assets/test.js, assets/test.css as needed): the TESTING KIT used to run one participant session from start to finish, following the professor's six steps exactly. It is also the project's "questionnaire link". It must work on a phone and on a laptop, offline after loading, and survive a reload at any point (state persisted in localStorage).

Session flow (order enforced, old before new):
 1. Start: the researcher's checklist (consent explained and given verbally, recording allowed or not, device), and participant information: participant code (suggest the next free code such as P01; never a name or student number, say so), gender, age, department, occupation, app usage frequency. A session clock starts here and warns at 25 minutes (the limit is 30).
 2. OLD version: the four tasks from UX_CONFIG.tasks, one at a time, through the TASK RUNNER (below).
 3. SUS for the old version: the 10 standard items, Traditional Chinese and English, 1-5 agreement scale, large touch targets, cannot continue with unanswered items. Make the item wording editable in a settings panel (the team may use their own approved translation) and attribute the instrument (Brooke, 1996).
 4. NEW version: the same four tasks through the runner.
 5. SUS for the new version.
 6. Summary: both SUS scores computed with UXStats, the interview rule applied visibly (under 70: invite to interview; under 50: interview REQUIRED and saving is blocked until the interview section is filled or the researcher records why it could not happen), the interview form with the prompts from UX_CONFIG.interviewQuestions (editable in settings, saved locally; one answer box per question plus general notes; a reminder that it should be recorded and transcribed), all task times in a compact table with manual corrections allowed (every correction marked as edited), and the save step.

TASK RUNNER (the heart of the kit). Two ways to run a task, chosen once per session:
 (a) "這台裝置 / On this device": shows the task card (title + scenario from config) and a big 開始 button. Pressing it resets that prototype (remove its localStorage key, load a fresh copy; use prototypes.new.quietUrl for the new version) inside a full-height iframe in a phone-sized frame (full screen on phones), starts the timer when the prototype reports "ready" or after its load event, and shows only a slim bar above the frame with the task title, a 完成 button and a 放棄 button. Do not show a running clock to the participant (it changes behaviour); the researcher can reveal it. Listen for the prototype events described above: when the task's detect event arrives (matching productId / storeId; for task 4 the new version only reports reaching the screen in "alsoScreen"), record the detection time. If detect.completes is true, stop the timer automatically and show the result; otherwise keep running until the researcher presses 完成 after hearing the answer, and show the expected answer from config to the researcher only after the stop (it must never be visible while the participant is working). For task 3 compare the order-placed event with tasks[2].expected (coupon, total, delivery) and note the outcome ("用了最划算的折價券" or which coupon / total was actually used) in that task's notes.
 (b) "另一台裝置 / On another device": the participant uses the prototype on a second phone (show the address to type or share; use the absolute URL built from location), and the researcher runs a plain large start / stop timer here with the same task cards.
 Either way each task ends with: time in seconds to one decimal, completed yes/no (a task given up or answered wrongly is "no" and its time is still recorded), and an optional note. A task can be redone, with a confirmation, replacing the earlier time.

Saving: a finished session becomes one row with EXACTLY the shared CSV columns (auto-detected times and task-3 outcome go into the notes column as short text), appended to this device's dataset (localStorage) AND, when UXSheets has an endpoint and key configured, sent with UXSheets.append("responses", row, { unique: "participant_id" }); the interview answers are sent with UXSheets.append("interviews", { participant_id, sus_old, sus_new, interview_rule, q1..q5, notes }, { unique: "participant_id", mode: "replace" }). Show the outcome plainly: sent, waiting in the offline queue (with a retry button and the queue count), or refused. Handle "duplicate" as the course rule it is (each participant only once): explain it and offer to change the code or, after an explicit confirmation, replace the earlier row. Whatever happens with the network, the row is already safe on this device: say so.
Also on the page: the list of participants saved on this device with delete / undo; Download CSV, Copy for Google Sheets (tab-separated via UXSheets.toTSV, with or without the header row) and Import CSV/TSV (merge, reject duplicate participant codes); a settings panel (task runner mode, SUS wording, interview prompts, link to sheets.html for the Google Sheets connection and its current status); a short privacy note (what is stored where, nothing leaves the device unless the team connected their own Google Sheet).
Test it for real with puppeteer-core scripts in tools/qa/: one complete session on this device in which your script actually performs task 1 inside the embedded OLD prototype (search, open the product) and inside the embedded NEW prototype and the timer stops by itself; the reset between tasks really empties the bag; SUS scoring matches a hand calculation; the under-50 rule blocks saving; reload in the middle of a session resumes it; the saved row parses back with UXStats; the Sheets paths against the mock endpoint if it is up (otherwise a stub) including duplicate and offline queue. Screenshot every step at 390x844 and the runner at 1280x800 and look at them. Report exactly what you could not exercise.`,
      { phase: 'Pages', label: 'page:testing-kit', schema: PAGE_SCHEMA },
    ),
  () =>
    agent(
      `${RULES2}\n${CONTRACT}

Before writing any chart code, invoke the "dataviz" skill with the Skill tool and follow it (adapt its palette to this site's tokens).

YOUR TASK: write ${SITE}\\results.html and ${SITE}\\submit.html (+ assets/results.js, assets/results.css, assets/submit.js as needed).

RESULTS page: the usability testing report the professor asks for (questionnaire statistical analysis + interview findings), generated only from the team's own data.
- Data sources, chosen with a clear control and remembered: (1) this device's dataset saved by the testing kit (read test.html / assets/test.js for the localStorage key if they exist, otherwise use and document the key "uxreport.dataset.v1"); (2) the team's Google Sheet through UXSheets.rows("responses") and UXSheets.rows("interviews") when an endpoint and key are configured (a 重新整理 button and the time of the last load); (3) pasted or uploaded CSV / tab-separated text copied straight from Google Sheets (UXSheets.parseTable); (4) for visitors without a key, the snapshot the team published (UXSheets.published()), shown read-only with its publish time. With NO data the page shows the full report structure with every number as an empty state and plain instructions: never sample numbers. The synthetic fixture is allowed only as described in the honesty rule, embedded in results.js as clearly named constants.
- Sections, in this order: Experimental design (objectives, the fixed protocol from the brief, the four tasks from UX_CONFIG with their success criteria, plus editable team text); Participant demographics (n, gender, age summary, department / occupation, usage frequency) with a chart; Task completion time old vs new (per task and total: n, mean, SD, median, mean difference, % change, paired t-test t / df / p, Wilcoxon W / p, Cohen's d, 95% CI, completion rate) with a paired / dumbbell or grouped chart; SUS analysis (per-version mean, SD, distribution, grade / adjective, paired test old vs new, the 68 benchmark line and its source) with a chart; a normality note saying which test to report; Interview list (participants under 70 and under 50, auto-derived, with whether an interview record exists) and the interview findings: the raw answers per question when interviews were loaded (collapsed by default, never printed with anything identifying) and an editable findings area grouped by the four required topics (usability, efficiency, visual design, user experience), empty by default; Discussion and Conclusion as editable team text, empty by default, with a neutral auto-generated FACT summary built only from computed numbers, phrased correctly for significant and non-significant results and for n too small to test (n < 3: no test, say why).
- Order effect: every participant uses the old version first, as the course requires. State this limitation in the experimental design and next to the time comparison (practice may favour the second version): it is a fact about the method, not a finding.
- Editable team text (experimental design notes, interview findings, discussion, conclusion) is saved on this device and, when the Sheet is connected, shared with UXSheets.saveContent / UXSheets.content so the whole team and visitors see the same text; show which of the two is in effect.
- Publishing: with a key, a button 發布到網站 sends UXSheets.publish(snapshot). The snapshot contains the computed statistics, anonymous per-participant task times and SUS scores keyed by participant code, AGGREGATED demographics only (counts, never the per-participant department or occupation), the team text, and the publish time. Explain exactly what becomes public before confirming; offer 取消發布.
- All statistics come from UXStats: do not re-implement them. Charts are hand-written SVG, accessible (title / desc, table fallback), legible in print and at 390px.
- 匯出報告 = a print stylesheet producing a clean multi-page PDF (this is the team's "final report PDF"); 下載統計摘要 CSV of the computed statistics.

SUBMISSION page: the professor's final checklist with the links THIS SITE already provides filled in automatically as absolute URLs (project name from config; old-version prototype link = old/index.html; new-version prototype link = new/; questionnaire link = test.html) and the two the team must add (YouTube video link, final report PDF/PPT link: explain that 匯出報告 on the results page makes the PDF), editable and saved on this device and, when the Sheet is connected, shared through UXSheets.saveContent so every visitor sees them; a completed count "n/6"; URL validation; a 複製全部 button that copies the six items as plain text for the course submission form; the course milestones from UX_CONFIG.milestones with how many days remain (computed from the visitor's clock; late submissions not permitted); and a storyboard outline for the 1-3 minute video following Empathize -> Define -> Ideate -> Prototype -> Test: for each beat the suggested length in seconds, what to show (which page or prototype screen of this site), and a narration prompt WITHOUT any invented result (use "（填入實測數字）" where a number will go).
Verify with the synthetic fixture: numbers on the page must equal an independent recomputation you do in Python's standard library for at least the total-time paired t-test and both SUS means; report the comparison. Test the Google Sheets paths against the mock endpoint if it is up (otherwise a stub): load rows, publish, read the published snapshot without a key, save and read team text. Screenshot empty state and fixture state at 390 and 1280 wide and look at them.`,
      { phase: 'Pages', label: 'page:results', schema: PAGE_SCHEMA },
    ),
  () =>
    agent(
      `${RULES2}\n${CONTRACT}

YOUR TASK: write two pages.

1. ${SITE}\\prototype.html (+ assets/prototype.css / .js): BOTH PROTOTYPES IN ONE VIEW. On wide screens the old version and the new version run side by side, each live in an iframe inside a phone frame of 393x852 CSS pixels scaled down to fit the window height (CSS transform, keeping the iframe's own viewport at 393x852 so each prototype lays out as on a phone); on narrow screens a segmented control switches between them and the active one fills the screen. Each frame has: its label from UX_CONFIG, 重新開始 (clears that prototype's saved state using its storageKey and reloads it), 全螢幕開啟 (opens the prototype itself in a new tab), and the address to open it on a phone (absolute URL, with a copy button). Under the frames: a short note of what each version is (the old one is a recreation of the current app from screenshots, with the same products, prices, coupons and stores, kept as the baseline; the new one is the redesign) and a "try the same task on both" list rendered from UX_CONFIG.tasks (title and scenario only). This page is what the team will show in the presentation and record for the video, so it must look composed and calm at 1280x800 and 1440x900.

2. ${SITE}\\sheets.html (+ assets/sheets-page.js / .css): DATA COLLECTION SETUP for the team's Google Sheet, written for design students who have never used Apps Script.
 - Status first: not connected / connected (endpoint host shown shortened, key never shown), result of UXSheets.ping() (how many responses and interviews the Sheet holds, whether a key is set in the Sheet), number of rows waiting in the offline queue with a 立即傳送 button (UXSheets.flush()).
 - A numbered setup guide (about ten minutes): create a Google Sheet; open 擴充功能 > Apps Script; replace the sample code with the project's script (show the script in a scrollable box with a 複製程式碼 button: load it at runtime with fetch from "sheets/Code.gs", a file the coordinator will place there; if it cannot be loaded, say so and point to tools/google-sheets/Code.gs in the repository); save; type a team key of at least 8 characters into cell B1 of the 設定 tab (the script creates the tabs on first run: UX 測試 menu > 建立工作表 / 檢查設定); deploy: 部署 > 新增部署作業 > 類型：網頁應用程式 > 執行身分：我 > 誰可以存取：所有人 > 部署, accept the authorisation prompt (explain the "Google 尚未驗證這個應用程式" screen calmly: it is your own script; 進階 > 前往…); copy the web app URL ending in /exec.
 - The connection form: endpoint URL and team key, 測試連線 (ping then check, with a specific message for each failure including the login-page answer that means the access setting is not 所有人, and "edited the code but did not deploy a new version"), 儲存在這台裝置, 清除. After a successful test offer 產生設定連結 (UXSheets.setupLink for test.html, with a clearly explained choice to include the key or not) so teammates can set up their phones by opening one link, and call UXSheets.applySetupFromHash() on load on this page.
 - What each tab of the Sheet holds (設定, responses, interviews, content, published, log) and a privacy section (participant codes only, never names or student numbers; who can see what; the public part is only what the team publishes).
 - The zero-setup alternative, explained with the same care: collect on one device with the testing kit, press 複製到 Google 試算表 and paste into a Sheet; later copy the Sheet and paste it into the report page.
 - A troubleshooting table: message, cause, fix.
Test both pages with puppeteer-core scripts in tools/qa/: the side-by-side view really loads both prototypes and 重新開始 really clears state (add something to the bag in each, restart, the bag is empty); the setup form against the mock endpoint if it is up (otherwise a stub): wrong URL shape, wrong key, right key, setup link round trip. Screenshot at 390x844, 1280x800 and 1440x900 in both languages and look at them.`,
      { phase: 'Pages', label: 'page:prototypes+sheets', schema: PAGE_SCHEMA },
    ),
])

phase('Verify')
const built = pages.filter(Boolean)
log(`pages built: ${built.length}/4`)
const PAGE_LIST = 'index.html, prototype.html, test.html, results.html, submit.html, sheets.html'
const reviews = await parallel([
  () =>
    agent(
      `${RULES2}

YOU ARE AN INDEPENDENT STATISTICS AUDITOR. Do not trust the authors. Audit ${SITE}\\assets\\stats.js and how ${SITE}\\assets\\results.js and test.js use it.
1. Re-derive expected values yourself in Python (standard library only: implement the t distribution CDF via the regularized incomplete beta function or numerical integration, the exact Wilcoxon signed-rank distribution by enumeration, SUS scoring by the published rule) for the synthetic fixture ${ROOT}\\tools\\report-fixture.csv AND for at least three adversarial datasets you construct: ties and zero differences, n=2 and n=3, all-identical values (zero variance), missing / incomplete SUS answers, a participant who did not complete a task, extreme outliers, rows read back from Google Sheets (extra columns submitted_at and client_id, numbers arriving as strings, "是/否" or TRUE/FALSE or yes/no in the completed columns).
2. Run the same data through stats.js in Node and compare to at least 6 significant figures where applicable.
3. Check the wording the results page generates from those numbers (significant vs not, direction of improvement: lower time is better, higher SUS is better; degrees of freedom; one- vs two-tailed; what happens to incomplete tasks; whether the SUS grade thresholds match their cited source; that the order-effect limitation is stated).
Report every discrepancy with the dataset, expected value, actual value and the line responsible. Default to reporting when unsure.`,
      { phase: 'Verify', label: 'verify:statistics', schema: FINDINGS_SCHEMA },
    ),
  () =>
    agent(
      `${RULES2}

YOU ARE AN ACADEMIC-INTEGRITY AND REQUIREMENTS AUDITOR. Read every file under ${SITE}\\ except the old\\ folder (HTML, JS, CSS, CSV), in full, in both languages, and view the rendered pages (${PAGE_LIST}) at ${LOCAL}/ .
(a) Integrity: find ANY content that presents invented material as the team's research or results: fabricated participants, numbers, percentages, quotes, interview findings, conclusions, "users said", claims that the redesign improved anything, predicted results. The desk research in stages 00-02 is rendered from ${SITE}\\assets\\research-data.js (if present): spot-check twenty of its numbers and quotes against ${ROOT}\\tools\\research\\stores.json, reviews.json and ${ROOT}\\tools\\research\\out\\*.json, check it is labelled as desk research on public store data with the access date and its limitations, and that the designers' heuristic review is labelled as the team's own expert review. Check that the synthetic fixture can only appear after an explicit click and is unmistakably labelled on screen and in print; data-template.csv has no participant rows; tools/report-fixture.csv was not copied into site/ as data; nothing implies affiliation with Watsons; the SUS wording is the standard instrument and is attributed; expected task answers are never visible to a participant.
(b) No Figma: the word must not appear anywhere on the site.
(c) Requirements coverage: go through the professor's requirements in COURSE CONTEXT one by one (every stage 00-05 and what it must contain; all six usability-testing steps; the report sections; the final checklist; the video; the milestones) and for each say where the site covers it, or report it as missing. "Covered" means a visitor finds it without help.
(d) Privacy: participant codes only; no place asks for a name, student number, e-mail or phone of a real participant; the published snapshot cannot contain per-participant department or occupation; the team key is never displayed, logged, or put in a URL except the optional setup link where that is explained.
Quote the offending text exactly and give the file.`,
      { phase: 'Verify', label: 'verify:integrity', schema: FINDINGS_SCHEMA },
    ),
  () =>
    agent(
      `${RULES2}

YOU ARE A DESIGN AND QA REVIEWER. For each of ${PAGE_LIST} at ${LOCAL}/ : screenshot at 390x844 and 1280x800, scrolling through the whole page in steps, in BOTH languages (click the language toggle), and for results.html in both the empty state and after loading the synthetic fixture. View every screenshot. Report: console errors; broken or absolute links and missing images (check every href / src resolves and is relative; the links to old/index.html and new/ must work on the local server); text overflow, clipped or overlapping elements, untranslated strings, mixed-language leftovers; controls under 44px on mobile; the navigation being identical and in the same order on every page; anything unreadable in print (emulate print media with puppeteer for results.html and index.html and save a PDF to tools/shots/ to inspect page breaks); charts that are illegible at 390px or lack a table fallback; places where the design falls below the standard of the new prototype's visual system (generic card grids, default form styling, weak hierarchy, crowded sections) with a concrete fix. Judge index.html hardest: it is what the professor opens first and it must read as one story in order 00 -> 05.`,
      { phase: 'Verify', label: 'verify:design-qa', schema: FINDINGS_SCHEMA },
    ),
  () =>
    agent(
      `${RULES2}

YOU ARE AN END-TO-END TESTER playing a researcher running real sessions. Use puppeteer-core scripts in ${ROOT}\\tools\\qa\\ against ${LOCAL}/ . Do everything through the user interface, the way a person would.
1. Run TWO complete participant sessions in test.html on this device, in "On this device" mode, actually performing all four tasks inside the embedded OLD prototype and then inside the embedded NEW prototype exactly as UX_CONFIG.tasks describes them (search and open the product; find the offer; buy two jars with store pickup and the best coupon, typing the code by hand in the old version; find the store hours). Record for each task whether the automatic detection fired, at the right moment, exactly once; whether the reset between tasks left a clean prototype (empty bag, signed out, no previous search); whether the expected answer stayed hidden until the stop; whether the times are plausible against your script's own clock (within 0.3 s).
2. Answer both SUS questionnaires with known values and check the scores by hand; force one participant under 50 and confirm the interview is required; try to save a second session with the same participant code.
3. With the mock Google endpoint if it is up (otherwise say so and use a stub): connect on sheets.html, save a session and find the row through results.html loading from the Sheet; go offline (block the endpoint in puppeteer), save another, see it queued, come back online, flush, and confirm exactly one row arrived; publish from results.html and open results.html in a fresh browser profile without a key to see the published report.
4. Check what a participant could learn in advance: is any expected answer or coupon hint reachable from the pages a participant sees?
5. Try to break it: reload mid-task, press the browser back button inside the runner, double-click 開始, finish the old version and try to jump straight to the summary, rotate to 844x390, run a task with the prototype still loading.
Report every problem with exact reproduction steps and the script that shows it. Also report honestly anything you could not exercise and why.`,
      { phase: 'Verify', label: 'verify:end-to-end', schema: FINDINGS_SCHEMA },
    ),
])

const findings = reviews.filter(Boolean).flatMap((r) => r.findings)
const serious = findings.filter((f) => f.severity !== 'minor')
log(`findings: ${findings.length} total, ${serious.length} blocker/major`)

phase('Fix')
let fix = null
if (findings.length) {
  const groups = [
    { key: 'kit', match: (f) => /test\.(html|js|css)|runner|sheets-page|sheets\.html|prototype\.(html|js|css)/i.test(f.file), owns: 'test.html, assets/test.js, assets/test.css, prototype.html, assets/prototype.*, sheets.html, assets/sheets-page.*' },
    { key: 'report', match: (f) => /results|submit|stats/i.test(f.file), owns: 'results.html, submit.html, assets/results.*, assets/submit.js, assets/stats.js, assets/stats.test.js, tools/report-fixture.csv' },
  ]
  const taken = new Set()
  const buckets = groups.map((g) => {
    const mine = findings.filter((f) => !taken.has(f) && g.match(f))
    mine.forEach((f) => taken.add(f))
    return { ...g, findings: mine }
  })
  buckets.push({ key: 'process', owns: 'index.html, assets/process.*, assets/site.css, assets/site.js, and anything not owned by the other two fixers', findings: findings.filter((f) => !taken.has(f)) })
  fix = await parallel(
    buckets
      .filter((b) => b.findings.length)
      .map((b) => () =>
        agent(
          `${RULES2}

YOU ARE A FIXER for the project site in ${SITE}\\ . Two other fixers are working at the same time on other files, so edit ONLY the files you own: ${b.owns}. If a fix needs a change in a file you do not own, describe the exact change in your reply instead of making it.
Independent reviewers reported the findings below. For each one: reproduce it yourself first; if it is real, fix it at the root cause; if it is not real, say why with evidence. Blockers and majors are mandatory; do minors where cheap. Statistics fixes must keep "node site/assets/stats.test.js" passing and need a regression test each. Integrity findings take priority over everything: when in doubt, remove the content and leave a labelled empty slot. After fixing, re-run the relevant test scripts in tools/qa/ and re-screenshot the affected pages at 390 and 1280.

FINDINGS:
${JSON.stringify(b.findings, null, 1)}

Return each finding with status fixed / not-a-bug / not-fixed / needs-change-elsewhere and one line of evidence, plus the final test output.`,
          { phase: 'Fix', label: `fix:${b.key}` },
        ),
      ),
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
