# 屈臣氏 App 重新設計 · Watsons Taiwan app redesign

An unofficial academic project for the course **User Experience Design (B)**: the Watsons Taiwan (台灣屈臣氏) mobile app is redesigned and compared with the current app in a usability test. Everything the course asks for lives on **one website**. Shopping, payment and membership are simulated. Not affiliated with Watsons.

Live site: https://nikhilafk.github.io/watsons-tw-redesign/

| Address | What it is | Source |
|---|---|---|
| `/` | The project site: the Design Thinking process 00–05 in order, with the research, concepts, wireframes and both prototypes | `site/index.html` |
| `/prototype.html` | Old and new version side by side | `site/prototype.html` |
| `/old/` | **Old version**: the current app recreated from seven screenshots, kept as the experimental baseline | `site/old/` |
| `/new/` | **New version**: the redesign「屈臣氏之窗」(Expo / React Native web export) | `src/` |
| `/test.html` | Testing kit: participant information, timed tasks on both versions, SUS, interview. Also the questionnaire link | `site/test.html` |
| `/results.html` | Usability testing report, computed from the team's data; prints to PDF | `site/results.html` |
| `/submit.html` | Final submission checklist, milestones, video storyboard | `site/submit.html` |
| `/sheets.html` | Connecting the team's Google Sheet for data collection | `site/sheets.html` |

## How the course requirements map to the site

| Requirement | Where |
|---|---|
| 00 Research & Analysis: compare 3–5 similar apps | Process page, stage 00 (desk research on five apps' public store listings) |
| 01 Empathize: existing reviews, interviews, questionnaires | Stage 01 (coded analysis of public store reviews; slots for the team's own interviews and questionnaire) |
| 02 Define: problems, objectives | Stage 02 (heuristic review of the current app, problem statements, objectives, metrics) |
| 03 Ideate: IA, 3–5 concepts, select one | Stage 03 (three rendered concept directions, selection rationale, old and new IA) |
| 04 Prototype: wireframes, IA, visual interfaces, interactive prototypes, old and new | Stage 04, `/old/`, `/new/`, `/prototype.html` |
| 05 Test: tasks, participant data, old then new, times in seconds, SUS, interviews | `/test.html`, `/results.html` |
| Usability testing report | `/results.html` → 匯出報告 (PDF) |
| Final checklist and video outline | `/submit.html` |

## What is real and what is not yet there

- **Desk research is real and sourced.** `tools/research/` reads the public App Store and Google Play pages of five apps (ratings, listings and the reviews the stores display), two independent coders code the reviews with a shared codebook, disagreements are reconciled, and `validate.mjs` checks that every quote on the site is a verbatim excerpt. It is desk research on public data, not interviews.
- **Usability-test results do not exist until the team runs sessions.** The report page shows empty states until real data is loaded. Nothing on the site invents participants, timings, scores or quotes. A synthetic fixture (`tools/report-fixture.csv`, ids `FIXTURE-…`) exists only to test charts and is never deployed as data.
- **The old version is a recreation**, built from the seven screenshots in `docs/reference/` with the same products, prices, coupons and stores as the new version, and deliberately not improved.

## The usability test

The four tasks, their wording, expected answers and the events that mark them are defined once in `site/assets/config.js`. Each participant does all four on the old version first, then on the new one (the course's required order). Both prototypes post the same event messages (`ux-event`) to the testing kit, so a task can stop its own timer when its end state is reached; the researcher's stop remains the authority for tasks answered aloud.

Responses are collected in the team's own **Google Sheet** through a small Apps Script web app (`tools/google-sheets/Code.gs`; setup guide in `docs/google-sheets-setup.md` and on `/sheets.html`). The team key is typed into the Sheet and stored per device; it is never committed. Without a Sheet, the kit still works on one device with CSV / copy-and-paste.

Statistics (`site/assets/stats.js`): SUS scoring, descriptive statistics, paired t-test, Wilcoxon signed-rank, Cohen's d, a normality check, and the interview rule (under 70 invite, under 50 mandatory, applied to the lower of a participant's two SUS scores). Known-answer tests: `node site/assets/stats.test.js`.

## Run

```bash
npm install
npx tsc --noEmit                      # typecheck the new prototype
node site/assets/stats.test.js        # statistics tests
node --test tools/google-sheets/test/ # Google Sheets endpoint and client tests

node tools/build-site.mjs             # export the new prototype and assemble dist/ (the whole website)
node tools/serve-site.mjs             # preview dist/ exactly as GitHub Pages serves it
#   http://localhost:4173/watsons-tw-redesign/

# while editing the project site:
npx expo export --platform web --output-dir dist-app   # once
node tools/serve-site.mjs --live      # serves site/ directly, /new/ from dist-app/

# while editing the new prototype itself:
npx expo start --web                  # use a phone-sized viewport (393 × 852)
```

Pushing to `main` deploys the assembled site to GitHub Pages (`.github/workflows/pages.yml`).

After changing Chinese copy in the new prototype, regenerate its font subsets (`python -I tools/subset_fonts.py`, needs `pip install fonttools` and the source fonts in `tools/fonts/`). After changing `src/data/`, regenerate the old version's data so both versions stay equal: `node tools/gen-old-data.mjs`.

## Structure

```
site/                     the project site (plain HTML/CSS/JS, no build step)
  assets/config.js        tasks, prototype addresses, interview prompts, milestones
  assets/stats.js         statistics engine (+ stats.test.js)
  assets/sheets-client.js Google Sheets client with an offline queue
  assets/research-data.js desk research data (generated)
  old/                    old-version prototype
src/                      new-version prototype (Expo Router)
  app/(tabs)/             今日 index · 課題 needs · 優惠 offers   (floating dock)
  app/need/[id]           concern routine
  app/bag, pass           modal sheets: 購物袋, 寵i pass
  components/product/     ProductSheet (global), ProductPane
  store/store.tsx         state, pricing (買1送1, 第2件5折), automatic coupons, points
  lib/uxEvents.ts         usability-test event messages
  data/                   products, brands, needs, campaigns, photos (shared with the old version)
tools/
  build-site.mjs          assemble dist/         serve-site.mjs   local preview
  research/               store data fetcher, coding scripts, validator, site data generator
  google-sheets/          Apps Script endpoint, client, fake runtime and tests
  qa/                     browser checks (puppeteer-core)
docs/
  research/               desk research report
  concepts/               three concept directions and the selection rationale
  reference/              seven screenshots of the current app
  DESIGN_SYSTEM.md        the new version's design system
```

## The redesign in brief

| Observed in the current app | In the new version |
|---|---|
| Home is a wall of competing promotions | **今日**: one art-directed theme, then what you might need today |
| Browsing starts from departments and brand logos | **課題**: start from the concern and get an ordered routine; departments and brands remain as an index |
| Opening a product leaves the list | Products rise as a **sheet** over the current screen; swipe sideways to compare neighbours |
| Coupon codes are typed at checkout | The bag picks the **best eligible coupon automatically** and says what it applied |
| The bag total is hidden behind a tab | A **bag bar** is always in view with count, total and progress to free delivery |
| Five tabs plus three more layers of shortcuts | A floating **dock**: 今日 / 課題 / 優惠, with search where the thumb rests |
| Member barcode is several taps away | **寵i pass**: one tap from Today to the barcode |

Whether these changes help is exactly what the usability test measures; this table describes intent, not results.

## Credits and limits

- Official Watsons logo used unmodified for an academic project; no affiliation is implied. Product photographs from Open Beauty Facts (CC BY-SA), brand logos from Wikimedia Commons, photography from Pexels, illustrations from unDraw: `docs/PHOTO_CREDITS.md`, `docs/ASSET_CREDITS.md`.
- Prices, promotions, stores, points rules and order tracking are simulated. Product photos show EU / US / Thai packs, so Chinese names describe the product pictured rather than the exact Taiwanese SKU.
- Both prototypes were verified in phone-sized browsers; neither has been run as a native build on a device.
