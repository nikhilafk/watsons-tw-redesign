# Shared brief — Watsons TW redesign course site

PROJECT: `C:\Users\baswa\Videos\app`. ONE static website for a university UX course project.
Source `site\`; served locally exactly as it deploys: **http://localhost:4173/watsons-tw-redesign/**
(a server is already running — never start or stop servers).

    /                 project site (pages sit directly in site\, shared files in site\assets\)
    /old/             OLD prototype: the current Watsons TW app recreated from 7 screenshots (the test baseline)
    /new/             NEW prototype: the redesign (Expo web export; runs only over http)

Never edit `site\old\`, `src\`, or anything under `/new/`. Plain HTML/CSS/JS: no framework, no build
step, no CDN, no network fonts, **relative links only** (`old/index.html`, `new/`, `assets/site.css`).

COURSE: "User Experience Design (B)". Design Thinking stages in order: 00 Research & Analysis
(compare 3–5 similar apps, say why chosen) · 01 Empathize (existing reviews, interviews,
questionnaires) · 02 Define (problems, objectives) · 03 Ideate (IA/mind map, 3–5 concepts, pick one)
· 04 Prototype (wireframes, IA, visual interfaces, interactive prototypes — OLD and NEW) · 05 Test.
Testing protocol: 10–30 participants; record gender, age, department, occupation, app usage
frequency; each participant does the tasks on the **OLD version first, then the NEW**; the researcher
measures task completion time in **seconds**; **SUS** questionnaire; SUS under 70 → invite to
interview, under 50 → interview **mandatory**; 3–5 interview questions on usability, efficiency,
visual design and user experience, recorded and transcribed; a session lasts at most 30 minutes;
each participant takes part **only once**.
Deliverables: usability testing report (questionnaire statistics + interview findings) · final
presentation + 1–3 minute video (Empathize→Define→Ideate→Prototype→Test) · final checklist (project
name, old-version prototype link, new-version prototype link, questionnaire link, YouTube video
link, final report PDF/PPT). **The professor has allowed this team to deliver everything as one
website instead of Figma. The prototype links ARE this site's `old/` and `new/`. Never write the
word Figma anywhere on the site, not even as something missing.**

SHARED CONFIG — read `site\assets\config.js` first; never duplicate its text in a page.
`window.UX_CONFIG` = project{name,course,disclaimer}, prototypes{old{url,storageKey,label},
new{url,quietUrl,storageKey,label}}, testPersona{name,phone,address,invoiceCarrier},
tasks[4]{id,key"t1..t4",title{zh,en},scenario{zh,en},success{zh,en},answer{zh,en}|null,
detect{event,productId|storeId,alsoScreen,completes},expected?}, interviewQuestions[{topic,zh,en}],
milestones[{date,title}], sheets{endpoint}.
The four tasks: t1 搜尋商品 · t2 查看優惠價格 · t3 加入購物車並結帳 · t4 查詢門市.

PROTOTYPE EVENTS — inside an iframe on this site both prototypes post to the parent:
`{type:'ux-event', version:'old'|'new', event, …, t}` with event =
`ready` · `screen{path,query}` · `search{query}` · `product-view{productId}` · `cart-add{productId,qty}` ·
`order-placed{orderId,total,coupon,delivery,productIds,itemCount}` · `store-view{storeId}` · `coupon{code}`.
(The old one also posts a legacy `{type:'ux-task-done',version:'old',task:n}`.) Accept only messages
whose `origin === location.origin`. Each prototype's state is in localStorage under its
`storageKey` on this same origin, so a page here can reset it by removing that key and reloading
the iframe. Verified working: both versions emit these; t3 ends at NT$1,399 on both.

GOOGLE SHEETS — the team collects responses in their own Google Sheet via an Apps Script web app.
`site\assets\sheets-client.js` provides `window.UXSheets`:
`config()` `configure({endpoint,key})` `clearConfig()` `ping()` `check()`
`append(tab,record,{unique,mode})` → `{ok:true,row,replaced}` | `{ok:false,error:'duplicate'|'bad-key'|
'no-key-set'|'too-large'|'bad-request',message}` | `{ok:false,queued:true}` (offline queue)
`pending()` `flush()` `rows(tab)` `publish(snapshot)` `unpublish()` `published()` `content()`
`saveContent(items)` `setupLink(url,{includeKey})` `applySetupFromHash()` `toTSV(header,rows)`
`parseTable(text)`. Every call resolves (never rejects); failures are `{ok:false,error,message}`
with a Traditional Chinese message you can show as-is. **Every page must work fully with no
endpoint configured** (localStorage + CSV/TSV copy and download).

HONESTY (the first requirement): usability-test results **do not exist yet** — the team will collect
them with this site. Never invent participants, timings, SUS answers, interview answers, quotes,
percentages or conclusions, and never state or imply the new version performed better. Where the
team's own content is missing, render a clearly labelled `.slot` ("待填入 / To be filled in by the
team") saying exactly what belongs there. The synthetic fixture `tools\report-fixture.csv` (ids
`FIXTURE-…`) may appear only after an explicit click and under a persistent, unmissable banner
"合成測試資料，非實驗結果 · Synthetic fixture, not study results", on screen and in print.

FOUNDATION (read before writing; do not edit these): `site\assets\site.css` (full class index in the
comment at the top — use these classes, invent as little as possible), `site\assets\site.js`
(`window.Site`: `lang() setLang() onLang() t(zh,en) apply(root) $ $$ el() svg() bi() clear() ready()
store(key) download() readFile() decodeText() fetchText() observeWidth()`), `site\assets\stats.js`
(`window.UXStats`), `site\assets\config.js`, `site\_template.html` (page skeleton — copy its header,
nav, language toggle and footer exactly), `site\_components.html` (every component rendered),
`site\data-template.csv` (the CSV header = one row per participant).
Images already prepared in `site\img\`: `watsons-logotype.svg`; `old-01-splash.jpg`…`old-07-home-lower.jpg`
(the seven screenshots of the current app); `concept-a1/a2/b1/b2/c1/c2.jpg` + `concept-all.jpg`;
`new-*.jpg` (new prototype screens); `process-old-*.jpg` and `process-new-*.jpg` (both prototypes).

NAVIGATION — identical on every page, in this order:
流程 Process `index.html` · 原型 Prototypes `prototype.html` · 測試工具 Testing kit `test.html` ·
測試報告 Report `results.html` · 繳交 Submission `submit.html` · and a smaller secondary link
資料收集設定 Data collection `sheets.html`. Copy the header markup from an existing page
(`site\prototype.html` is finished and correct) so every page matches.

VISUAL LANGUAGE (matches the new prototype「屈臣氏之窗」): ink-green #0F2B28 immersive blocks,
rice-paper #F4F1EA canvas, porcelain #FBFAF6 surfaces, charcoal text, hairlines, logo teal #00A0A0
only as small signals, logo red #E42313 only as a thin underline under key numbers, gold on dark.
Large asymmetric corners. Editorial and calm: no emoji, no decorative gradients, no heavy shadows,
no grids of identical cards. Reads well at 390px and 1280px and prints cleanly.
LANGUAGE: bilingual via the existing toggle (`data-zh` / `data-en`, then `Site.apply()`), natural
Taiwanese Traditional Chinese (never Simplified or mainland wording), NT$ for money.

WORKING RULES: allowed commands only — node, python -I, magick, ls, grep, cat, sed -n, cp, mkdir,
curl (localhost only). No installs, no external network, no git, no servers, no PowerShell.
Create files with the Write tool (long shell heredocs fail on this machine).
Look at a page: `cd C:\Users\baswa\Videos\app && MSYS_NO_PATHCONV=1 APP_URL="http://localhost:4173/watsons-tw-redesign" node tools/shot.mjs /index.html tools/shots/x.png --w 390 --h 844 --wait 1800`
(also `--w 1280 --h 800`, `--scroll N`, `--click "text"`), then view the PNG with the Read tool.
For interaction tests write puppeteer-core scripts in `tools\qa\` (copy how `tools/shot.mjs` launches
Chrome; `import puppeteer from 'puppeteer-core'`). Useful existing checks: `node tools/qa/site-links.mjs`
(broken links / console errors on every page). **Fix every console error.** Check your pages at both
widths in both languages before reporting done.
