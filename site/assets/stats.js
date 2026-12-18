/*!
 * UXStats — dependency-free statistics for the old-vs-new usability test.
 * Works in the browser (window.UXStats) and in Node (require('./stats.js')).
 *
 * ──────────────────────────────────────────────────────────────────────────
 * DATA SCHEMA  (one row per participant, 43 columns, UTF-8 CSV)
 * ──────────────────────────────────────────────────────────────────────────
 *   participant_id        required, unique (each participant is tested once)
 *   gender                free text (e.g. 女 / 男 / 其他 / 不透露)
 *   age                   integer years, may be blank
 *   department            free text
 *   occupation            free text
 *   app_usage_frequency   free text (e.g. 每週 / 每月 / 很少 / 從未)
 *   For each task k = 1..4:
 *     t{k}_old_sec        completion time, seconds, OLD version (number > 0)
 *     t{k}_old_done       yes / no   (also accepts y n 1 0 true false 是 否 完成 未完成)
 *     t{k}_new_sec        completion time, seconds, NEW version
 *     t{k}_new_done       yes / no
 *   sus_old_1 … sus_old_10   SUS answers for the OLD version, integers 1–5
 *   sus_new_1 … sus_new_10   SUS answers for the NEW version, integers 1–5
 *   notes                 free text
 *
 * Exact header string: UXStats.HEADER
 * A participant_id starting with "FIXTURE-" marks SYNTHETIC test data; the
 * parser flags it (participant.isFixture, result.hasFixture) so a page can
 * never present it as real results.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * API (all functions are pure; none throws on bad data)
 * ──────────────────────────────────────────────────────────────────────────
 *  Constants
 *    VERSION, COLUMNS (string[43]), HEADER (string), TASK_COUNT (4),
 *    FIXTURE_PREFIX ('FIXTURE-'),
 *    DEFAULT_TASKS  [{key:'t1', zh, en} ×4],
 *    SUS_ITEMS      [{n, zh, en, positive} ×10],
 *    SUS_GRADES, SUS_ADJECTIVES, SUS_AVERAGE (interpretation tables, sources below),
 *    INTERVIEW_LABELS[flag] -> {zh, en},
 *    COURSE { minParticipants:10, maxParticipants:30, interviewInvite:70,
 *             interviewMandatory:50, sessionMinutes:30 }
 *
 *  CSV
 *    parseCSVText(text, delimiter?) -> string[][]   raw RFC-4180 reader; each
 *        record array also carries .line (1-based line in the file)
 *    parseCSV(text) -> { participants, issues, errors, warnings, header:{ok,
 *        missing[], unknown[]}, rowCount, hasFixture, allFixture }
 *        issue = { row, id, column, code, severity:'error'|'warning', zh, en }
 *        (row is the 1-based line of the record in the file; header = 1;
 *        row 0 = a file-level issue) issues = errors ∪ warnings in file order.
 *        Error codes: empty_file, missing_columns, missing_id, duplicate_id,
 *        bad_age, bad_time, bad_completed, sus_out_of_range, sus_incomplete,
 *        mixed_fixture. Warning codes: unknown_columns, extra_cells,
 *        time_implausible, missing_completed, missing_time, task_missing,
 *        sus_missing. Rows with errors are still returned; the bad cell is null.
 *    toCSV(participants, {bom=true, eol='\r\n'}) -> string
 *    validate(participants) -> same shape as parseCSV (the CSV rules applied
 *        to participant objects, e.g. before saving a session)
 *    newParticipant(id?) -> blank participant object
 *    finalizeParticipant(p) -> p   (recomputes p.susOld / p.susNew / p.isFixture)
 *
 *    participant = { row, id, gender, age:number|null, department, occupation,
 *        usage, tasks:[{old:{sec:number|null, done:boolean|null},
 *                       new:{sec, done}} ×4],
 *        susOldItems:(number|null)[10], susNewItems:(number|null)[10],
 *        susOld:number|null, susNew:number|null, notes, isFixture, issueCount }
 *
 *  SUS
 *    susValidate(items) -> { valid, error:null|'incomplete'|'out_of_range',
 *                            positions:number[] }   (1-based item numbers)
 *    susScore(items) -> number 0..100, or null if incomplete / out of range
 *    susInterpret(score) -> { score, grade, adjective:{key,zh,en},
 *        acceptability:{key,zh,en}, aboveAverage:boolean } | null
 *    interviewFlag(score) -> 'mandatory' (<50) | 'invite' (<70) | 'none'
 *                            | 'unknown' (score null)
 *
 *  Descriptive
 *    describe(values) -> { n, mean, sd, se, median, min, max, q1, q3,
 *        ci95:[lo,hi]|null, sum }     (non-finite values are ignored;
 *        sd is the sample SD, n−1; fields are null when undefined)
 *    mean(v), median(v), sd(v), quantile(v, p), rank(v) -> average ranks
 *
 *  Paired tests — both take two equal-length arrays (x = old, y = new) and
 *  drop any pair where either side is missing. Differences are y − x
 *  (NEW − OLD): negative = the new version is faster / lower.
 *    pairedT(x, y) -> { ok, reason, n, df, meanX, meanY, meanDiff, sdDiff,
 *        seDiff, t, p, ci95:[lo,hi], dz, dav, r }  (ok=false when n < 2)
 *        p is two-tailed; dz = meanDiff/sdDiff (Cohen's d for paired samples);
 *        dav = meanDiff / mean(sdX, sdY); r = Pearson correlation of pairs.
 *    wilcoxon(x, y) -> { ok, reason, n, nZero, wPlus, wMinus, W, hasTies, z,
 *        pNormal, pExact:number|null, p, method:'exact'|'normal',
 *        rankBiserial, r, medianDiff, pseudoMedian }
 *        zero differences are dropped (Wilcoxon's original procedure);
 *        n is the number of non-zero differences; W = min(W+, W−);
 *        pExact is given for n ≤ 20; p = pExact when available.
 *        r = |z| / √n with n = the number of non-zero pairs.
 *    shapiroWilk(values) -> { ok, reason, n, W, p }  (Royston 1995, 3 ≤ n ≤ 5000)
 *    shapiroWilkP(W, n) -> p;  shapiroWilkCoefficients(n) -> weights (for tests)
 *    normalityAdvice(diffs) -> { n, W, p, normal:boolean|null,
 *        recommended:'t'|'wilcoxon'|'insufficient', zh, en }
 *    comparePaired(oldValues, newValues) -> { n, old:describe, new:describe,
 *        diff:describe, diffs:number[], pctChange, t:pairedT, wilcoxon,
 *        normality, recommended }
 *
 *  Whole study
 *    analyze(participants, { tasks=DEFAULT_TASKS, completedOnly=true,
 *                            flagOn='new' }) -> {
 *        n, hasFixture, allFixture, options,
 *        sample: { n, min:10, max:30, status:'below'|'ok'|'above', missing },
 *        tasks: [{ key, zh, en, ids, completion:{old:{done,total,rate},
 *                  new:{…}}, nExcluded, nAssumedDone, ...comparePaired }] ×4,
 *        overallTime: { ids, nExcluded, nAssumedDone, ...comparePaired },
 *                                                          // sum of the 4 tasks
 *        sus: { ...comparePaired, oldAll:describe, newAll:describe,
 *               oldInterp, newInterp,
 *               perParticipant:[{id, old, new, diff, flagOld, flagNew,
 *                                interview}] },
 *        interviews: { mandatory:[id], invite:[id], unknown:[id], basis:flagOn },
 *        demographics: { gender:{value:count}, usage:{…}, department:{…},
 *                        occupation:{…}, age:describe } }
 *      (demographic tallies are prototype-less dictionaries; '' = blank)
 *      completedOnly=true (default): a task's time comparison leaves out any
 *      participant who is marked "no" (not completed) on EITHER version —
 *      time-on-task is compared on successful attempts only; nExcluded
 *      counts everyone left out (failed or missing a time). A time whose
 *      completed flag is blank is treated as completed (nAssumedDone counts
 *      those pairs; the parser warns "missing_completed"). Completion rates
 *      count explicit yes/no only. overallTime needs all 4 tasks usable.
 *      sus.old / sus.new describe the PAIRED participants (both forms
 *      complete); sus.oldAll / sus.newAll describe everyone with that form.
 *      flagOn: which SUS decides the interview flag — 'new' (default) |
 *      'old' | 'either' (the lower score decides). The course rule does not
 *      say which version's score counts; confirm with the instructor.
 *
 *  Distributions (exported for tests and charts)
 *    normCDF(z), normInv(p), tCDF(t, df), tInv(p, df), incbeta(x, a, b),
 *    lgamma(x), erfc(x)
 *    fmt(x, digits=2) -> string ('—' for null, U+2212 minus), fmtP(p) -> 'p < .001' style
 *    formatT(pairedTResult)     -> 't(9) = −4.55, p = .001, d = −1.44, 95% CI [−12.68, −4.26]'
 *    formatWilcoxon(wResult)    -> 'W = 3, z = −2.45, p = .010 (exact), r = 0.77'
 *
 * Tests: node site/assets/stats.test.js
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.UXStats = api;
})(this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var TASK_COUNT = 4;

  var DEFAULT_TASKS = [
    { key: 't1', zh: '搜尋商品', en: 'Find a product' },
    { key: 't2', zh: '查看優惠價格', en: 'Check a price or offer' },
    { key: 't3', zh: '加入購物車並結帳', en: 'Add to cart and check out' },
    { key: 't4', zh: '查詢門市', en: 'Find a store' }
  ];

  // System Usability Scale, Brooke (1996). English wording is the standard
  // form with "system" replaced by "app". The Chinese wording is a working
  // translation written for this project — check it against a published
  // Traditional-Chinese SUS before fielding the questionnaire.
  var SUS_ITEMS = [
    { n: 1, positive: true, en: 'I think that I would like to use this app frequently.', zh: '我想我會願意經常使用這個 App。' },
    { n: 2, positive: false, en: 'I found this app unnecessarily complex.', zh: '我覺得這個 App 過於複雜。' },
    { n: 3, positive: true, en: 'I thought this app was easy to use.', zh: '我認為這個 App 很容易使用。' },
    { n: 4, positive: false, en: 'I think that I would need the support of a technical person to be able to use this app.', zh: '我想我需要有人協助才能使用這個 App。' },
    { n: 5, positive: true, en: 'I found the various functions in this app were well integrated.', zh: '我覺得這個 App 的各項功能整合得很好。' },
    { n: 6, positive: false, en: 'I thought there was too much inconsistency in this app.', zh: '我覺得這個 App 有太多不一致的地方。' },
    { n: 7, positive: true, en: 'I would imagine that most people would learn to use this app very quickly.', zh: '我想大部分的人都能很快學會使用這個 App。' },
    { n: 8, positive: false, en: 'I found this app very cumbersome to use.', zh: '我覺得這個 App 用起來很不順手。' },
    { n: 9, positive: true, en: 'I felt very confident using this app.', zh: '我在使用這個 App 時很有信心。' },
    { n: 10, positive: false, en: 'I needed to learn a lot of things before I could get going with this app.', zh: '我需要先學會很多東西，才能開始使用這個 App。' }
  ];

  // ── schema ────────────────────────────────────────────────────────────
  var COLUMNS = (function () {
    var c = ['participant_id', 'gender', 'age', 'department', 'occupation', 'app_usage_frequency'];
    var k, i;
    for (k = 1; k <= TASK_COUNT; k++) {
      c.push('t' + k + '_old_sec', 't' + k + '_old_done', 't' + k + '_new_sec', 't' + k + '_new_done');
    }
    for (i = 1; i <= 10; i++) c.push('sus_old_' + i);
    for (i = 1; i <= 10; i++) c.push('sus_new_' + i);
    c.push('notes');
    return c;
  })();
  var HEADER = COLUMNS.join(',');
  var FIXTURE_PREFIX = 'FIXTURE-';

  // ── special functions ─────────────────────────────────────────────────
  var LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

  /** ln Γ(x), Lanczos approximation (g = 7, 9 terms), x > 0. */
  function lgamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
    x -= 1;
    var a = LANCZOS[0], t = x + 7.5, i;
    for (i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }

  /** Continued fraction for the incomplete beta function (modified Lentz). */
  function betacf(x, a, b) {
    var TINY = 1e-300, EPS = 1e-15, m, m2, aa, del;
    var qab = a + b, qap = a + 1, qam = a - 1;
    var c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < TINY) d = TINY;
    d = 1 / d;
    var h = d;
    for (m = 1; m <= 500; m++) {
      m2 = 2 * m;
      aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d; del = d * c; h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }

  /** Regularized incomplete beta function I_x(a, b). */
  function incbeta(x, a, b) {
    if (!(x > 0)) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(x, a, b) / a;
    return 1 - bt * betacf(1 - x, b, a) / b;
  }

  /** Two-tailed p for Student's t: P(|T| ≥ |t|) = I_{df/(df+t²)}(df/2, 1/2). */
  function tTwoTailed(t, df) {
    if (!isFinite(t)) return isNaN(t) ? NaN : 0;
    return incbeta(df / (df + t * t), df / 2, 0.5);
  }
  function tCDF(t, df) {
    var p2 = tTwoTailed(t, df);
    return t >= 0 ? 1 - p2 / 2 : p2 / 2;
  }
  /** Quantile of Student's t by bisection on tCDF. */
  function tInv(p, df) {
    if (!(p > 0 && p < 1) || !(df > 0)) return NaN;
    if (p === 0.5) return 0;
    var lo = -1, hi = 1, i, mid;
    while (tCDF(lo, df) > p) lo *= 2;
    while (tCDF(hi, df) < p) hi *= 2;
    for (i = 0; i < 200; i++) {
      mid = (lo + hi) / 2;
      if (tCDF(mid, df) < p) lo = mid; else hi = mid;
      if (hi - lo < 1e-13 * Math.max(1, Math.abs(mid))) break;
    }
    return (lo + hi) / 2;
  }

  /** Complementary error function. Series for |x| < 2.5, continued fraction beyond. */
  function erfc(x) {
    var ax = Math.abs(x), r, n, term, sum, f, k;
    if (ax < 2.5) {
      // erf(x) = 2/√π · e^{−x²} · Σ 2ⁿ x^{2n+1} / (1·3·…·(2n+1))   (all-positive terms)
      term = ax; sum = ax;
      for (n = 1; n < 200; n++) {
        term *= 2 * ax * ax / (2 * n + 1);
        sum += term;
        if (term < sum * 1e-17) break;
      }
      r = 1 - 2 / Math.sqrt(Math.PI) * Math.exp(-ax * ax) * sum;
    } else {
      // erfc(x) = e^{−x²}/√π · 1/(x + (1/2)/(x + 1/(x + (3/2)/(x + …))))
      f = ax;
      for (k = 80; k >= 1; k--) f = ax + (k / 2) / f;
      r = Math.exp(-ax * ax) / (Math.sqrt(Math.PI) * f);
    }
    return x >= 0 ? r : 2 - r;
  }
  function normCDF(z) { return 0.5 * erfc(-z / Math.SQRT2); }

  /** Standard normal quantile: Acklam's rational approximation + one Halley step. */
  function normInv(p) {
    if (!(p > 0 && p < 1)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    var q, r, x, e, u;
    if (p < 0.02425) {
      q = Math.sqrt(-2 * Math.log(p));
      x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p > 1 - 0.02425) {
      q = Math.sqrt(-2 * Math.log(1 - p));
      x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else {
      q = p - 0.5; r = q * q;
      x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    e = normCDF(x) - p;
    u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
  }

  // ── descriptive statistics ────────────────────────────────────────────
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function clean(values) { return (values || []).filter(isNum); }
  function sumOf(a) { var s = 0, i; for (i = 0; i < a.length; i++) s += a[i]; return s; }
  function mean(values) { var a = clean(values); return a.length ? sumOf(a) / a.length : null; }
  function sd(values) {
    var a = clean(values), m, s = 0, i;
    if (a.length < 2) return null;
    m = sumOf(a) / a.length;
    for (i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m);
    return Math.sqrt(s / (a.length - 1));
  }
  /** Linear-interpolation quantile (type 7, the Excel / R / NumPy default). */
  function quantile(values, p) {
    var a = clean(values).sort(function (x, y) { return x - y; });
    if (!a.length) return null;
    var h = (a.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
    return a[lo] + (a[hi] - a[lo]) * (h - lo);
  }
  function median(values) { return quantile(values, 0.5); }

  function describe(values) {
    var a = clean(values), n = a.length;
    var out = { n: n, mean: null, sd: null, se: null, median: null, min: null, max: null, q1: null, q3: null, ci95: null, sum: null };
    if (!n) return out;
    out.sum = sumOf(a);
    out.mean = out.sum / n;
    out.median = quantile(a, 0.5);
    out.q1 = quantile(a, 0.25);
    out.q3 = quantile(a, 0.75);
    out.min = Math.min.apply(null, a);
    out.max = Math.max.apply(null, a);
    if (n >= 2) {
      out.sd = sd(a);
      out.se = out.sd / Math.sqrt(n);
      var tc = tInv(0.975, n - 1);
      out.ci95 = [out.mean - tc * out.se, out.mean + tc * out.se];
    }
    return out;
  }

  /** Average ranks (1-based); ties share the mean of the ranks they span. */
  function rank(values) {
    var idx = values.map(function (v, i) { return i; }).sort(function (i, j) { return values[i] - values[j]; });
    var r = new Array(values.length), i = 0, j, k, avg;
    while (i < idx.length) {
      j = i;
      while (j + 1 < idx.length && values[idx[j + 1]] === values[idx[i]]) j++;
      avg = (i + j) / 2 + 1;
      for (k = i; k <= j; k++) r[idx[k]] = avg;
      i = j + 1;
    }
    return r;
  }

  function pairs(x, y) {
    var xs = [], ys = [], i, n = Math.min((x || []).length, (y || []).length);
    for (i = 0; i < n; i++) if (isNum(x[i]) && isNum(y[i])) { xs.push(x[i]); ys.push(y[i]); }
    return { x: xs, y: ys };
  }

  // ── paired-samples t-test ─────────────────────────────────────────────
  function pairedT(x, y) {
    var pr = pairs(x, y), n = pr.x.length, i;
    var out = { ok: false, reason: null, n: n, df: null, meanX: null, meanY: null, meanDiff: null, sdDiff: null, seDiff: null, t: null, p: null, ci95: null, dz: null, dav: null, r: null };
    if (n < 2) { out.reason = 'need at least 2 complete pairs'; return out; }
    var d = pr.x.map(function (v, k) { return pr.y[k] - v; });
    var md = sumOf(d) / n, sdd = sd(d), se = sdd / Math.sqrt(n), df = n - 1;
    var mx = sumOf(pr.x) / n, my = sumOf(pr.y) / n, sx = sd(pr.x), sy = sd(pr.y);
    out.ok = true; out.df = df; out.meanX = mx; out.meanY = my; out.meanDiff = md; out.sdDiff = sdd; out.seDiff = se;
    if (sdd === 0) {
      // every difference identical: t is undefined (0/0) or infinite
      out.t = md === 0 ? 0 : (md > 0 ? Infinity : -Infinity);
      out.p = md === 0 ? 1 : 0;
      out.ci95 = [md, md];
      out.dz = md === 0 ? 0 : null;
    } else {
      out.t = md / se;
      out.p = tTwoTailed(out.t, df);
      var tc = tInv(0.975, df);
      out.ci95 = [md - tc * se, md + tc * se];
      out.dz = md / sdd;
    }
    var sav = (sx + sy) / 2;
    out.dav = sav > 0 ? md / sav : null;
    if (sx > 0 && sy > 0) {
      var sxy = 0;
      for (i = 0; i < n; i++) sxy += (pr.x[i] - mx) * (pr.y[i] - my);
      out.r = sxy / ((n - 1) * sx * sy);
    }
    return out;
  }

  // ── Wilcoxon signed-rank test ─────────────────────────────────────────
  function wilcoxon(x, y) {
    var pr = pairs(x, y), i, j;
    var all = pr.x.map(function (v, k) { return pr.y[k] - v; });
    var d = all.filter(function (v) { return v !== 0; });
    var n = d.length;
    var out = { ok: false, reason: null, n: n, nZero: all.length - n, wPlus: null, wMinus: null, W: null, hasTies: false, z: null, pNormal: null, pExact: null, p: null, method: null, rankBiserial: null, r: null, medianDiff: all.length ? median(all) : null, pseudoMedian: null };
    if (all.length) {
      // Hodges–Lehmann estimator: median of the Walsh averages (all pairs i ≤ j)
      var walsh = [];
      for (i = 0; i < all.length; i++) for (j = i; j < all.length; j++) walsh.push((all[i] + all[j]) / 2);
      out.pseudoMedian = median(walsh);
    }
    if (n < 1) { out.reason = 'no non-zero differences'; return out; }
    var abs = d.map(Math.abs), rk = rank(abs), wp = 0, wm = 0;
    for (i = 0; i < n; i++) { if (d[i] > 0) wp += rk[i]; else wm += rk[i]; }
    // tie correction: Σ(t³ − t) over groups of tied |d|
    var counts = {}, tieSum = 0, key;
    for (i = 0; i < n; i++) counts[rk[i]] = (counts[rk[i]] || 0) + 1;
    for (key in counts) if (counts[key] > 1) { out.hasTies = true; tieSum += Math.pow(counts[key], 3) - counts[key]; }
    var mu = n * (n + 1) / 4;
    var sigma = Math.sqrt(n * (n + 1) * (2 * n + 1) / 24 - tieSum / 48);
    out.ok = true; out.wPlus = wp; out.wMinus = wm; out.W = Math.min(wp, wm);
    // normal approximation with continuity correction (0.5 toward the mean)
    var dev = wp - mu, adj = Math.abs(dev) - 0.5;
    if (adj < 0) adj = 0;
    if (sigma > 0) {
      out.z = (dev < 0 ? -1 : 1) * adj / sigma;
      out.pNormal = Math.min(1, erfc(Math.abs(out.z) / Math.SQRT2));
      out.r = Math.abs(out.z) / Math.sqrt(n);
    }
    out.rankBiserial = (wp - wm) / (n * (n + 1) / 2);
    // exact two-sided p: count the 2ⁿ sign assignments by dynamic
    // programming on doubled ranks (integers even when ranks are tied, so
    // this is the exact conditional null distribution with ties as well).
    if (n <= 20) {
      var r2 = rk.map(function (v) { return Math.round(v * 2); });
      var total = sumOf(r2), dist = new Array(total + 1), s;
      for (s = 0; s <= total; s++) dist[s] = 0;
      dist[0] = 1;
      for (i = 0; i < n; i++) for (s = total; s >= r2[i]; s--) dist[s] += dist[s - r2[i]];
      var lim = Math.round(out.W * 2), cum = 0;
      for (s = 0; s <= lim; s++) cum += dist[s];
      out.pExact = Math.min(1, 2 * cum / Math.pow(2, n));
    }
    out.p = out.pExact !== null ? out.pExact : out.pNormal;
    out.method = out.pExact !== null ? 'exact' : 'normal';
    return out;
  }

  // ── Shapiro–Wilk normality test ───────────────────────────────────────
  // Royston, P. (1995). Remark AS R94: A remark on Algorithm AS 181: The
  // W-test for normality. Applied Statistics, 44(4), 547–551. Same
  // approximation as R's shapiro.test() and scipy.stats.shapiro().
  function poly(c, x) { var r = 0, i; for (i = c.length - 1; i >= 0; i--) r = r * x + c[i]; return r; }

  /** Royston's approximation to the Shapiro–Wilk weights a₁…aₙ (ascending order statistics). */
  function shapiroWilkCoefficients(n) {
    var a = new Array(n), i;
    if (n < 3) return null;
    if (n === 3) { a[0] = -Math.SQRT1_2; a[1] = 0; a[2] = Math.SQRT1_2; return a; }
    var m = new Array(n), summ2 = 0;
    for (i = 0; i < n; i++) { m[i] = normInv((i + 1 - 0.375) / (n + 0.25)); summ2 += m[i] * m[i]; }
    var ssumm2 = Math.sqrt(summ2), rsn = 1 / Math.sqrt(n);
    var c1 = [0, 0.221157, -0.147981, -2.071190, 4.434685, -2.706056];
    var c2 = [0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633];
    var an = m[n - 1] / ssumm2 + poly(c1, rsn), i1, phi;
    if (n > 5) {
      var an1 = m[n - 2] / ssumm2 + poly(c2, rsn);
      phi = (summ2 - 2 * m[n - 1] * m[n - 1] - 2 * m[n - 2] * m[n - 2]) / (1 - 2 * an * an - 2 * an1 * an1);
      a[n - 1] = an; a[0] = -an; a[n - 2] = an1; a[1] = -an1; i1 = 2;
    } else {
      phi = (summ2 - 2 * m[n - 1] * m[n - 1]) / (1 - 2 * an * an);
      a[n - 1] = an; a[0] = -an; i1 = 1;
    }
    for (i = i1; i < n - i1; i++) a[i] = m[i] / Math.sqrt(phi);
    return a;
  }

  /** p-value of a Shapiro–Wilk W for sample size n (exact for n = 3, Royston's normalising transform otherwise). */
  function shapiroWilkP(W, n) {
    if (!(n >= 3) || !isNum(W)) return null;
    if (n === 3) return Math.max(0, Math.min(1, 6 / Math.PI * (Math.asin(Math.sqrt(W)) - Math.asin(Math.sqrt(0.75)))));
    if (W >= 1) return 1;
    var y = Math.log(1 - W), mm, ss;
    if (n <= 11) {
      var gamma = poly([-2.273, 0.459], n);
      if (y >= gamma) return 1e-99;
      y = -Math.log(gamma - y);
      mm = poly([0.544, -0.39978, 0.025054, -6.714e-4], n);
      ss = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n));
    } else {
      var ln = Math.log(n);
      mm = poly([-1.5861, -0.31082, -0.083751, 0.0038915], ln);
      ss = Math.exp(poly([-0.4803, -0.082676, 0.0030302], ln));
    }
    return 0.5 * erfc((y - mm) / ss / Math.SQRT2); // upper tail of the normal
  }

  function shapiroWilk(values) {
    var x = clean(values).sort(function (a, b) { return a - b; }), n = x.length, i;
    var out = { ok: false, reason: null, n: n, W: null, p: null };
    if (n < 3) { out.reason = 'need at least 3 values'; return out; }
    if (n > 5000) { out.reason = 'n > 5000 not supported'; return out; }
    if (x[n - 1] - x[0] < 1e-12 * Math.max(1, Math.abs(x[n - 1]))) { out.reason = 'all values identical'; return out; }
    var a = shapiroWilkCoefficients(n);
    var mx = sumOf(x) / n, ssq = 0, sax = 0;
    for (i = 0; i < n; i++) { ssq += (x[i] - mx) * (x[i] - mx); sax += a[i] * x[i]; }
    var W = Math.min(1, sax * sax / ssq);
    out.ok = true; out.W = W; out.p = shapiroWilkP(W, n);
    return out;
  }

  /**
   * Which paired test to report. Rule used here (state it in the report):
   * Shapiro–Wilk on the paired differences, α = .05. p < .05 → the
   * differences depart from normality → report the Wilcoxon signed-rank
   * test; otherwise report the paired t-test. With small n the test has
   * little power, so both results are always computed and should be shown.
   */
  function normalityAdvice(diffs) {
    var d = clean(diffs), sw = shapiroWilk(d);
    var out = { n: d.length, W: sw.W, p: sw.p, normal: null, recommended: 'insufficient', zh: '', en: '' };
    if (d.length < 3) {
      out.zh = '成對資料不足 3 筆，無法檢定常態性，也不建議做推論統計。';
      out.en = 'Fewer than 3 complete pairs: normality cannot be checked and inferential tests are not advised.';
      return out;
    }
    if (!sw.ok) {
      out.recommended = 'wilcoxon';
      out.zh = '所有差值相同，無法計算 Shapiro–Wilk；請以描述統計呈現。';
      out.en = 'All differences are identical, so Shapiro–Wilk is undefined; report descriptives.';
      return out;
    }
    out.normal = sw.p >= 0.05;
    out.recommended = out.normal ? 't' : 'wilcoxon';
    if (out.normal) {
      out.zh = '差值未顯著偏離常態（Shapiro–Wilk p ≥ .05），建議報告成對樣本 t 檢定，並附上 Wilcoxon 結果作為對照。';
      out.en = 'Differences do not depart significantly from normality (Shapiro–Wilk p ≥ .05): report the paired t-test, with Wilcoxon alongside as a check.';
    } else {
      out.zh = '差值顯著偏離常態（Shapiro–Wilk p < .05），建議報告 Wilcoxon 符號等級檢定。';
      out.en = 'Differences depart from normality (Shapiro–Wilk p < .05): report the Wilcoxon signed-rank test.';
    }
    return out;
  }

  function comparePaired(oldValues, newValues) {
    var pr = pairs(oldValues, newValues);
    var diffs = pr.x.map(function (v, k) { return pr.y[k] - v; });
    var o = describe(pr.x), nw = describe(pr.y), norm = normalityAdvice(diffs);
    return {
      n: pr.x.length,
      old: o,
      new: nw,
      diff: describe(diffs),
      diffs: diffs,
      pctChange: (o.mean !== null && o.mean !== 0) ? (nw.mean - o.mean) / o.mean * 100 : null,
      t: pairedT(pr.x, pr.y),
      wilcoxon: wilcoxon(pr.x, pr.y),
      normality: norm,
      recommended: norm.recommended
    };
  }

  // ── SUS ───────────────────────────────────────────────────────────────
  function susValidate(items) {
    var missing = [], bad = [], i, v;
    if (!items || items.length !== 10) return { valid: false, error: 'incomplete', positions: [] };
    for (i = 0; i < 10; i++) {
      v = items[i];
      if (v === null || v === undefined || v === '') missing.push(i + 1);
      else if (typeof v !== 'number' || !(v >= 1 && v <= 5) || Math.floor(v) !== v) bad.push(i + 1);
    }
    if (bad.length) return { valid: false, error: 'out_of_range', positions: bad };
    if (missing.length) return { valid: false, error: 'incomplete', positions: missing };
    return { valid: true, error: null, positions: [] };
  }

  /**
   * SUS score (Brooke, 1996): odd items contribute (answer − 1), even items
   * (5 − answer); the sum (0–40) × 2.5 gives 0–100. Returns null unless all
   * ten answers are integers 1–5 — an incomplete form is never imputed.
   */
  function susScore(items) {
    if (!susValidate(items).valid) return null;
    var s = 0, i;
    for (i = 0; i < 10; i++) s += (i % 2 === 0) ? items[i] - 1 : 5 - items[i];
    return s * 2.5;
  }

  // Grade: Sauro–Lewis curved grading scale. Sauro, J., & Lewis, J. R.
  // (2016). Quantifying the User Experience (2nd ed.); also Lewis & Sauro
  // (2018), J. Usability Studies 13(3), 158–167, Table 2.
  var SUS_GRADES = [
    { min: 84.1, grade: 'A+' }, { min: 80.8, grade: 'A' }, { min: 78.9, grade: 'A-' },
    { min: 77.2, grade: 'B+' }, { min: 74.1, grade: 'B' }, { min: 72.6, grade: 'B-' },
    { min: 71.1, grade: 'C+' }, { min: 65.0, grade: 'C' }, { min: 62.7, grade: 'C-' },
    { min: 51.7, grade: 'D' }, { min: 0, grade: 'F' }
  ];
  // Adjective: Bangor, A., Kortum, P., & Miller, J. (2009). Determining what
  // individual SUS scores mean: Adding an adjective rating scale. J. Usability
  // Studies 4(3), 114–123. Table 3 gives the MEAN SUS for each adjective
  // (below). Bangor et al. publish no cut-offs; here a score takes the
  // adjective whose mean is nearest (cut at the midpoints) — say so when
  // quoting an adjective. Acceptability ranges (not acceptable < 50,
  // marginal 50–70, acceptable > 70) are from the same authors and match
  // the course's 50 / 70 interview thresholds.
  var SUS_ADJECTIVES = [
    { key: 'worst', mean: 12.5, en: 'Worst imaginable', zh: '糟到難以想像' },
    { key: 'awful', mean: 20.3, en: 'Awful', zh: '很糟' },
    { key: 'poor', mean: 35.7, en: 'Poor', zh: '不佳' },
    { key: 'ok', mean: 50.9, en: 'OK', zh: '尚可' },
    { key: 'good', mean: 71.4, en: 'Good', zh: '良好' },
    { key: 'excellent', mean: 85.5, en: 'Excellent', zh: '優秀' },
    { key: 'best', mean: 90.9, en: 'Best imaginable', zh: '好到難以想像' }
  ];
  var SUS_AVERAGE = 68; // cross-study mean SUS (Sauro & Lewis, 2016)

  function susInterpret(score) {
    if (!isNum(score)) return null;
    var grade = 'F', i, adj = SUS_ADJECTIVES[0], best = Infinity, dist;
    for (i = 0; i < SUS_GRADES.length; i++) if (score >= SUS_GRADES[i].min) { grade = SUS_GRADES[i].grade; break; }
    for (i = 0; i < SUS_ADJECTIVES.length; i++) {
      dist = Math.abs(score - SUS_ADJECTIVES[i].mean);
      if (dist < best) { best = dist; adj = SUS_ADJECTIVES[i]; }
    }
    var acc = score > 70 ? { key: 'acceptable', zh: '可接受', en: 'Acceptable' }
      : score >= 50 ? { key: 'marginal', zh: '邊緣', en: 'Marginal' }
        : { key: 'not_acceptable', zh: '不可接受', en: 'Not acceptable' };
    return { score: score, grade: grade, adjective: { key: adj.key, zh: adj.zh, en: adj.en }, acceptability: acc, aboveAverage: score > SUS_AVERAGE };
  }

  // Course rule: interview anyone whose SUS is under 70; mandatory under 50.
  function interviewFlag(score) {
    if (!isNum(score)) return 'unknown';
    if (score < 50) return 'mandatory';
    if (score < 70) return 'invite';
    return 'none';
  }
  var INTERVIEW_LABELS = {
    mandatory: { zh: '必須訪談（SUS < 50）', en: 'Interview required (SUS < 50)' },
    invite: { zh: '邀請訪談（SUS < 70）', en: 'Invite to interview (SUS < 70)' },
    none: { zh: '不需訪談', en: 'No interview needed' },
    unknown: { zh: 'SUS 未完成', en: 'SUS incomplete' }
  };

  // ── CSV ───────────────────────────────────────────────────────────────
  function sniffDelimiter(text) {
    var line = '', i, ch, q = false, best = ',', bestN = 0;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (ch === '"') q = !q;
      if (!q && (ch === '\n' || ch === '\r')) { if (line.replace(/\s/g, '')) break; line = ''; continue; }
      line += ch;
    }
    [',', ';', '\t'].forEach(function (dl) {
      var n = 0, inQ = false, k;
      for (k = 0; k < line.length; k++) { if (line[k] === '"') inQ = !inQ; else if (!inQ && line[k] === dl) n++; }
      if (n > bestN) { bestN = n; best = dl; }
    });
    return best;
  }

  /**
   * RFC-4180 reader: quoted fields, doubled quotes, line breaks inside
   * quotes, CRLF / LF / CR, leading BOM; the delimiter (comma, semicolon or
   * tab) is detected from the first non-blank line unless given. Unquoted
   * cells are trimmed. Blank records are skipped. Each returned record has
   * its 1-based line number in `.line`.
   */
  function parseCSVText(text, delimiter) {
    text = String(text === null || text === undefined ? '' : text);
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var dl = delimiter || sniffDelimiter(text);
    var rows = [], row = [], field = '', inQ = false, i = 0, ch, line = 1, startLine = 1, quoted = false;
    function endField() { row.push(quoted ? field : field.trim()); field = ''; quoted = false; }
    function endRow() {
      endField();
      var blank = row.every(function (c) { return String(c).trim() === ''; });
      if (!blank) { row.line = startLine; rows.push(row); }
      row = [];
    }
    while (i < text.length) {
      ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        if (ch === '\n') line++;
        field += ch; i++; continue;
      }
      if (ch === '"' && field.trim() === '') { inQ = true; quoted = true; field = ''; i++; continue; }
      if (ch === dl) { endField(); i++; continue; }
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        endRow(); line++; startLine = line; i++; continue;
      }
      field += ch; i++;
    }
    if (field !== '' || row.length) endRow();
    return rows;
  }

  var YES = ['yes', 'y', '1', 'true', 't', '是', '完成', '有', 'v', '○', 'o'];
  var NO = ['no', 'n', '0', 'false', 'f', '否', '未完成', '沒有', '無', 'x', '×'];
  /** true / false, null for blank, undefined when unrecognised. */
  function parseBool(s) {
    var v = String(s).trim().toLowerCase();
    if (v === '') return null;
    if (YES.indexOf(v) >= 0) return true;
    if (NO.indexOf(v) >= 0) return false;
    return undefined;
  }

  function isFixtureId(id) { return String(id || '').toUpperCase().indexOf(FIXTURE_PREFIX) === 0; }

  function newParticipant(id) {
    var tasks = [], k, blank10 = function () { var a = [], i; for (i = 0; i < 10; i++) a.push(null); return a; };
    for (k = 0; k < TASK_COUNT; k++) tasks.push({ old: { sec: null, done: null }, new: { sec: null, done: null } });
    return {
      row: null, id: id || '', gender: '', age: null, department: '', occupation: '', usage: '',
      tasks: tasks, susOldItems: blank10(), susNewItems: blank10(), susOld: null, susNew: null,
      notes: '', isFixture: isFixtureId(id), issueCount: 0
    };
  }
  function finalizeParticipant(p) {
    p.susOld = susScore(p.susOldItems);
    p.susNew = susScore(p.susNewItems);
    p.isFixture = isFixtureId(p.id);
    return p;
  }

  function parseCSV(text) {
    var rows = parseCSVText(text);
    var res = { participants: [], issues: [], errors: [], warnings: [], header: { ok: false, missing: [], unknown: [] }, rowCount: 0, hasFixture: false, allFixture: false };
    function issue(sev, row, id, column, code, zh, en) {
      var it = { row: row, id: id || '', column: column, code: code, severity: sev, zh: zh, en: en };
      res.issues.push(it);
      (sev === 'error' ? res.errors : res.warnings).push(it);
      return it;
    }
    if (!rows.length) {
      issue('error', 1, '', '', 'empty_file', '檔案是空的，找不到標題列。', 'The file is empty: no header row found.');
      return res;
    }
    var head = rows[0].map(function (h) { return String(h).trim().toLowerCase().replace(/\s+/g, '_'); });
    var col = Object.create(null), i;
    head.forEach(function (h, k) { if (h !== '' && !(h in col)) col[h] = k; });
    COLUMNS.forEach(function (c) { if (!(c in col)) res.header.missing.push(c); });
    head.forEach(function (h) { if (h !== '' && COLUMNS.indexOf(h) < 0) res.header.unknown.push(h); });
    res.header.ok = res.header.missing.length === 0;
    if (res.header.missing.length) {
      issue('error', rows[0].line, '', res.header.missing.join(', '), 'missing_columns',
        '標題列缺少欄位：' + res.header.missing.join('、') + '。請使用 data-template.csv 的標題列。',
        'Header is missing columns: ' + res.header.missing.join(', ') + '. Use the header from data-template.csv.');
    }
    if (res.header.unknown.length) {
      issue('warning', rows[0].line, '', res.header.unknown.join(', '), 'unknown_columns',
        '已忽略不認得的欄位：' + res.header.unknown.join('、') + '。',
        'Ignored unrecognised columns: ' + res.header.unknown.join(', ') + '.');
    }
    if (!('participant_id' in col)) return res;

    var seen = Object.create(null);
    for (i = 1; i < rows.length; i++) {
      (function (r) {
        var line = r.line, before = res.issues.length;
        function get(name) { return (name in col && col[name] < r.length) ? String(r[col[name]]).trim() : ''; }
        var id = get('participant_id');
        var p = newParticipant(id);
        p.row = line;
        function err(column, code, zh, en) { issue('error', line, id, column, code, zh, en); }
        function warn(column, code, zh, en) { issue('warning', line, id, column, code, zh, en); }
        if (r.length > head.length) warn('', 'extra_cells', '這一列的欄位數比標題列多，多出的內容已忽略（備註含逗號時請加引號）。', 'This row has more cells than the header; the extras were ignored (quote notes that contain commas).');
        if (id === '') err('participant_id', 'missing_id', '缺少受測者編號。', 'Missing participant id.');
        else if (seen[id]) err('participant_id', 'duplicate_id', '受測者編號「' + id + '」重複（第 ' + seen[id] + ' 列已出現）；每位受測者只能測試一次。', 'Duplicate participant id "' + id + '" (first seen on line ' + seen[id] + '); each participant may be tested only once.');
        else seen[id] = line;

        p.gender = get('gender'); p.department = get('department'); p.occupation = get('occupation');
        p.usage = get('app_usage_frequency'); p.notes = get('notes');
        var age = get('age');
        if (age !== '') {
          var a = Number(age);
          if (!isFinite(a) || a <= 0 || a > 120) err('age', 'bad_age', '年齡「' + age + '」不是有效的數字。', 'Age "' + age + '" is not a valid number.');
          else p.age = a;
        }
        var k;
        for (k = 1; k <= TASK_COUNT; k++) {
          ['old', 'new'].forEach(function (ver) {
            var cs = 't' + k + '_' + ver + '_sec', cd = 't' + k + '_' + ver + '_done';
            var raw = get(cs), rawDone = get(cd), cell = p.tasks[k - 1][ver];
            if (raw !== '') {
              var sec = Number(raw);
              if (!isFinite(sec) || sec <= 0) err(cs, 'bad_time', '秒數「' + raw + '」必須是大於 0 的數字（只填數字，不要加單位）。', 'Time "' + raw + '" must be a number greater than 0 (digits only, no unit).');
              else {
                cell.sec = sec;
                if (sec > 1800) warn(cs, 'time_implausible', '單一任務 ' + raw + ' 秒，超過 30 分鐘，請確認單位是秒。', 'A single task of ' + raw + ' s exceeds 30 minutes — check the unit is seconds.');
              }
            }
            var b = parseBool(rawDone);
            if (b === undefined) err(cd, 'bad_completed', '完成與否「' + rawDone + '」請填 yes 或 no。', 'Completed value "' + rawDone + '" must be yes or no.');
            else if (b === null) {
              if (raw !== '') warn(cd, 'missing_completed', '有秒數但未註明是否完成；時間比較會把它當作已完成，完成率則不計入。請補上 yes 或 no。', 'A time is given but completed is blank; the time comparison treats it as completed and the completion rate leaves it out. Fill in yes or no.');
              else warn(cs, 'task_missing', '任務 ' + k + '（' + (ver === 'old' ? '舊版' : '新版') + '）沒有資料。', 'Task ' + k + ' (' + ver + ' version) has no data.');
            } else {
              cell.done = b;
              if (raw === '' && b === true) warn(cs, 'missing_time', '標記為完成但沒有秒數。', 'Marked completed but no time is given.');
            }
          });
        }
        ['old', 'new'].forEach(function (ver) {
          var items = ver === 'old' ? p.susOldItems : p.susNewItems, blank = 0, j, raw, num;
          for (j = 1; j <= 10; j++) {
            raw = get('sus_' + ver + '_' + j);
            if (raw === '') { blank++; continue; }
            num = Number(raw);
            if (!isFinite(num) || num < 1 || num > 5 || Math.floor(num) !== num) {
              // the cell stays null, so this form cannot be scored
              err('sus_' + ver + '_' + j, 'sus_out_of_range', 'SUS 第 ' + j + ' 題的答案「' + raw + '」必須是 1–5 的整數。', 'SUS item ' + j + ' answer "' + raw + '" must be an integer from 1 to 5.');
            } else items[j - 1] = num;
          }
          var label = ver === 'old' ? '舊版' : '新版';
          if (blank === 10) warn('sus_' + ver + '_1', 'sus_missing', label + ' SUS 問卷尚未填寫。', 'SUS for the ' + ver + ' version has not been filled in.');
          else if (blank > 0) err('sus_' + ver + '_1', 'sus_incomplete', label + ' SUS 問卷有 ' + blank + ' 題未作答，無法計分（不會自動補值）。', 'SUS for the ' + ver + ' version has ' + blank + ' unanswered item(s) and cannot be scored (no imputation).');
        });
        finalizeParticipant(p);
        p.issueCount = res.issues.length - before;
        res.participants.push(p);
      })(rows[i]);
    }
    res.rowCount = res.participants.length;
    var fx = res.participants.filter(function (q) { return q.isFixture; }).length;
    res.hasFixture = fx > 0;
    res.allFixture = fx > 0 && fx === res.participants.length;
    if (res.hasFixture && !res.allFixture) {
      issue('error', 0, '', 'participant_id', 'mixed_fixture', '檔案同時含有模擬資料（FIXTURE-）與其他資料，請移除模擬資料後再分析。', 'The file mixes synthetic FIXTURE- rows with other rows; remove the synthetic rows before analysing.');
    }
    return res;
  }

  function csvCell(v) {
    if (v === null || v === undefined || (typeof v === 'number' && !isFinite(v))) return '';
    var s = String(v);
    return /[",;\t\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(participants, opts) {
    opts = opts || {};
    var eol = opts.eol || '\r\n', lines = [HEADER];
    (participants || []).forEach(function (p) {
      var c = [p.id, p.gender, p.age, p.department, p.occupation, p.usage], k, i;
      for (k = 0; k < TASK_COUNT; k++) {
        ['old', 'new'].forEach(function (ver) {
          var cell = (p.tasks && p.tasks[k] && p.tasks[k][ver]) || {};
          c.push(cell.sec, cell.done === true ? 'yes' : cell.done === false ? 'no' : '');
        });
      }
      for (i = 0; i < 10; i++) c.push(p.susOldItems ? p.susOldItems[i] : '');
      for (i = 0; i < 10; i++) c.push(p.susNewItems ? p.susNewItems[i] : '');
      c.push(p.notes);
      lines.push(c.map(csvCell).join(','));
    });
    // BOM so that Excel opens the UTF-8 Chinese text correctly
    return (opts.bom === false ? '' : '﻿') + lines.join(eol) + eol;
  }

  /** Run the CSV validation rules on participant objects (e.g. before saving a session). Same result shape as parseCSV. */
  function validate(participants) {
    return parseCSV(toCSV(participants, { bom: false }));
  }

  // ── whole-study analysis ──────────────────────────────────────────────
  // Course rules used by the pages (sample size, interview thresholds, session length).
  var COURSE = { minParticipants: 10, maxParticipants: 30, interviewInvite: 70, interviewMandatory: 50, sessionMinutes: 30 };

  /** Count of each distinct value; '' collects blanks. The result has no prototype, so any text is a safe key. */
  function tally(list) {
    var o = Object.create(null);
    list.forEach(function (v) { var k = (v === null || v === undefined) ? '' : String(v); o[k] = (o[k] || 0) + 1; });
    return o;
  }

  function analyze(participants, opts) {
    opts = opts || {};
    var ps = participants || [];
    var tasks = opts.tasks || DEFAULT_TASKS;
    var completedOnly = opts.completedOnly !== false;
    var flagOn = opts.flagOn || 'new';
    var k;

    // A pair is usable when both times exist and (completedOnly) neither side is marked "no".
    // A time with a blank completed flag is treated as completed; nAssumedDone counts those pairs.
    function usable(p, t) {
      var c = p.tasks[t];
      if (!isNum(c.old.sec) || !isNum(c.new.sec)) return false;
      return completedOnly ? (c.old.done !== false && c.new.done !== false) : true;
    }
    function assumed(p, t) { var c = p.tasks[t]; return c.old.done === null || c.new.done === null; }
    function completion(t, ver) {
      var done = 0, total = 0;
      ps.forEach(function (p) { var d = p.tasks[t][ver].done; if (d === true || d === false) { total++; if (d) done++; } });
      return { done: done, total: total, rate: total ? done / total : null };
    }

    var taskOut = [];
    for (k = 0; k < TASK_COUNT; k++) {
      (function (t) {
        var o = [], n = [], ids = [], nAssumed = 0;
        ps.forEach(function (p) {
          if (!usable(p, t)) return;
          o.push(p.tasks[t].old.sec); n.push(p.tasks[t].new.sec); ids.push(p.id);
          if (assumed(p, t)) nAssumed++;
        });
        var cmp = comparePaired(o, n), meta = tasks[t] || DEFAULT_TASKS[t];
        cmp.key = 't' + (t + 1); cmp.zh = meta.zh; cmp.en = meta.en; cmp.ids = ids;
        cmp.completion = { old: completion(t, 'old'), new: completion(t, 'new') };
        cmp.nExcluded = ps.length - o.length;
        cmp.nAssumedDone = nAssumed;
        taskOut.push(cmp);
      })(k);
    }

    var totO = [], totN = [], totIds = [];
    ps.forEach(function (p) {
      var so = 0, sn = 0, t;
      for (t = 0; t < TASK_COUNT; t++) { if (!usable(p, t)) return; so += p.tasks[t].old.sec; sn += p.tasks[t].new.sec; }
      totO.push(so); totN.push(sn); totIds.push(p.id);
    });
    var overall = comparePaired(totO, totN);
    overall.ids = totIds;
    overall.nExcluded = ps.length - totO.length;
    overall.nAssumedDone = ps.filter(function (p) {
      var t, any = false;
      for (t = 0; t < TASK_COUNT; t++) { if (!usable(p, t)) return false; if (assumed(p, t)) any = true; }
      return any;
    }).length;

    var sus = comparePaired(ps.map(function (p) { return p.susOld; }), ps.map(function (p) { return p.susNew; }));
    // each version described on everyone who completed that version's form
    sus.oldAll = describe(ps.map(function (p) { return p.susOld; }));
    sus.newAll = describe(ps.map(function (p) { return p.susNew; }));
    sus.oldInterp = susInterpret(sus.oldAll.mean);
    sus.newInterp = susInterpret(sus.newAll.mean);
    var mandatory = [], invite = [], unknown = [];
    sus.perParticipant = ps.map(function (p) {
      var fo = interviewFlag(p.susOld), fn = interviewFlag(p.susNew), f;
      if (flagOn === 'old') f = fo;
      else if (flagOn === 'either') {
        // the lower score decides; a missing form on either side leaves the decision open unless the other already requires one
        f = (fo === 'mandatory' || fn === 'mandatory') ? 'mandatory' : (fo === 'unknown' || fn === 'unknown') ? 'unknown' : (fo === 'invite' || fn === 'invite') ? 'invite' : 'none';
      } else f = fn;
      if (f === 'mandatory') mandatory.push(p.id);
      if (f === 'invite') invite.push(p.id);
      if (f === 'unknown') unknown.push(p.id);
      return { id: p.id, old: p.susOld, new: p.susNew, diff: (isNum(p.susOld) && isNum(p.susNew)) ? p.susNew - p.susOld : null, flagOld: fo, flagNew: fn, interview: f };
    });

    var fx = ps.filter(function (p) { return p.isFixture; }).length;
    return {
      n: ps.length,
      hasFixture: fx > 0,
      allFixture: fx > 0 && fx === ps.length,
      options: { completedOnly: completedOnly, flagOn: flagOn },
      sample: {
        n: ps.length, min: COURSE.minParticipants, max: COURSE.maxParticipants,
        status: ps.length < COURSE.minParticipants ? 'below' : ps.length > COURSE.maxParticipants ? 'above' : 'ok',
        missing: Math.max(0, COURSE.minParticipants - ps.length)
      },
      tasks: taskOut,
      overallTime: overall,
      sus: sus,
      interviews: { mandatory: mandatory, invite: invite, unknown: unknown, basis: flagOn },
      demographics: {
        gender: tally(ps.map(function (p) { return p.gender; })),
        usage: tally(ps.map(function (p) { return p.usage; })),
        department: tally(ps.map(function (p) { return p.department; })),
        occupation: tally(ps.map(function (p) { return p.occupation; })),
        age: describe(ps.map(function (p) { return p.age; }))
      }
    };
  }

  // ── formatting ────────────────────────────────────────────────────────
  function fmt(x, digits) {
    if (!isNum(x)) return x === Infinity ? '∞' : x === -Infinity ? '−∞' : '—';
    var s = x.toFixed(digits === undefined ? 2 : digits);
    if (/^-0(\.0+)?$/.test(s)) s = s.slice(1);
    return s.replace(/^-/, '−');
  }
  /** APA-style p: "p < .001", otherwise "p = .012" (no leading zero). */
  function fmtP(p) {
    if (!isNum(p)) return 'p = —';
    if (p < 0.001) return 'p < .001';
    if (p > 0.999) return 'p > .999';
    return 'p = ' + p.toFixed(3).replace(/^0/, '');
  }
  /** "t(9) = −4.55, p = .001, d = −1.44, 95% CI [−12.68, −4.26]" from a pairedT result ('—' when not ok). d is dz. */
  function formatT(t, digits) {
    if (!t || !t.ok) return '—';
    var d = digits === undefined ? 2 : digits;
    return 't(' + t.df + ') = ' + fmt(t.t, 2) + ', ' + fmtP(t.p) + ', d = ' + fmt(t.dz, 2) +
      ', 95% CI [' + fmt(t.ci95[0], d) + ', ' + fmt(t.ci95[1], d) + ']';
  }
  /** "W = 3, z = −2.45, p = .010 (exact), r = 0.77" from a wilcoxon result ('—' when not ok). */
  function formatWilcoxon(w) {
    if (!w || !w.ok) return '—';
    return 'W = ' + fmt(w.W, w.W % 1 ? 1 : 0) + ', z = ' + fmt(w.z, 2) + ', ' + fmtP(w.p) +
      (w.method === 'exact' ? ' (exact)' : ' (normal approximation)') + ', r = ' + fmt(w.r, 2);
  }

  return {
    VERSION: VERSION, TASK_COUNT: TASK_COUNT, DEFAULT_TASKS: DEFAULT_TASKS, SUS_ITEMS: SUS_ITEMS,
    COLUMNS: COLUMNS, HEADER: HEADER, FIXTURE_PREFIX: FIXTURE_PREFIX,
    SUS_GRADES: SUS_GRADES, SUS_ADJECTIVES: SUS_ADJECTIVES, SUS_AVERAGE: SUS_AVERAGE, INTERVIEW_LABELS: INTERVIEW_LABELS,
    COURSE: COURSE,
    parseCSVText: parseCSVText, parseCSV: parseCSV, toCSV: toCSV, validate: validate, newParticipant: newParticipant, finalizeParticipant: finalizeParticipant,
    susValidate: susValidate, susScore: susScore, susInterpret: susInterpret, interviewFlag: interviewFlag,
    describe: describe, mean: mean, median: median, sd: sd, quantile: quantile, rank: rank,
    pairedT: pairedT, wilcoxon: wilcoxon, shapiroWilk: shapiroWilk, shapiroWilkP: shapiroWilkP, shapiroWilkCoefficients: shapiroWilkCoefficients,
    normalityAdvice: normalityAdvice, comparePaired: comparePaired,
    analyze: analyze,
    normCDF: normCDF, normInv: normInv, tCDF: tCDF, tInv: tInv, incbeta: incbeta, lgamma: lgamma, erfc: erfc,
    fmt: fmt, fmtP: fmtP, formatT: formatT, formatWilcoxon: formatWilcoxon
  };
});
