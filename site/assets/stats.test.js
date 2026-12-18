/*
 * Known-answer tests for stats.js.
 *   node site/assets/stats.test.js
 *
 * WHERE THE EXPECTED VALUES COME FROM
 * - SUS scores: worked by hand in the comments next to each case.
 * - Paired t-test, Wilcoxon, descriptive statistics, normal and t quantiles:
 *   computed INDEPENDENTLY with the Python standard library only, by
 *   tools/report-stats-reference.py (python -I tools/report-stats-reference.py).
 *   That script shares nothing with stats.js:
 *     · two-tailed t p-value = 1 − Simpson integral of the t density over
 *       [−|t|, |t|] (200 000 panels), density built from math.gamma;
 *     · t critical value = bisection on that integral;
 *     · Wilcoxon exact p = brute-force enumeration of all 2ⁿ sign patterns
 *       with fractions.Fraction (5/512 and 5/16 below are exact);
 *     · normal approximation = math.erfc; normal quantiles =
 *       statistics.NormalDist; mean/SD/median/correlation = statistics module.
 *   Its printed output (Python 3.14) is pasted next to each assertion.
 * - Shapiro–Wilk (Python has no reference implementation in its standard
 *   library, and SciPy is blocked by policy on the build machine), so the
 *   expected values come from published tables and hand arithmetic instead:
 *     · n = 3 has a closed form, worked by hand below;
 *     · the weights are compared with the exact coefficients tabulated in
 *       Shapiro & Wilk (1965), Biometrika 52, Table 5;
 *     · W for that paper's own n = 11 example is recomputed by hand from the
 *       tabulated coefficients;
 *     · the p-value function is compared with the tabulated percentage
 *       points of W (same paper, Table 6): W at the 1 %, 5 % and 50 % points
 *       must give p ≈ .01, .05 and .50 (Royston's approximation and 3-decimal
 *       table rounding leave a small gap, hence the tolerances).
 *   The table values were typed from memory of the published tables, not
 *   copied from the source on this machine — re-check them against the paper
 *   if a Shapiro–Wilk test ever fails.
 */
'use strict';
var S = require('./stats.js');
var fs = require('fs');
var path = require('path');

var passed = 0, failed = 0;
function ok(cond, name) {
  if (cond) { passed++; } else { failed++; console.error('FAIL  ' + name); }
}
function eq(actual, expected, name) {
  var a = JSON.stringify(actual), e = JSON.stringify(expected);
  ok(a === e, name + '  expected ' + e + ' got ' + a);
}
function close(actual, expected, tol, name) {
  var good = typeof actual === 'number' && Math.abs(actual - expected) <= tol;
  ok(good, name + '  expected ' + expected + ' ± ' + tol + ' got ' + actual);
}

// ── SUS, by hand ────────────────────────────────────────────────────────
// all 3s: odd 5×(3−1)=10, even 5×(5−3)=10 → 20 × 2.5 = 50
eq(S.susScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), 50, 'SUS all neutral = 50');
// best possible: odd 5×4=20, even 5×4=20 → 40 × 2.5 = 100
eq(S.susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100, 'SUS best = 100');
eq(S.susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0, 'SUS worst = 0');
// [4,2,5,1,4,2,5,1,4,2]: odd 3+4+3+4+3=17, even 3+4+3+4+3=17 → 34 × 2.5 = 85
eq(S.susScore([4, 2, 5, 1, 4, 2, 5, 1, 4, 2]), 85, 'SUS example = 85');
// [5,3,4,2,3,3,4,2,5,1]: odd 4+3+2+3+4=16, even 2+3+2+3+4=14 → 30 × 2.5 = 75
eq(S.susScore([5, 3, 4, 2, 3, 3, 4, 2, 5, 1]), 75, 'SUS example = 75');
// [2,4,2,5,1,4,3,4,2,5]: odd 1+1+0+2+1=5, even 1+0+1+1+0=3 → 8 × 2.5 = 20
eq(S.susScore([2, 4, 2, 5, 1, 4, 3, 4, 2, 5]), 20, 'SUS example = 20');
// all 5s (straight-lining): odd 5×4=20, even 5×0=0 → 50
eq(S.susScore([5, 5, 5, 5, 5, 5, 5, 5, 5, 5]), 50, 'SUS all 5 = 50');
eq(S.susScore([4, 2, 5, 1, 4, 2, 5, 1, 4]), null, 'SUS 9 answers rejected');
eq(S.susScore([4, 2, 5, 1, null, 2, 5, 1, 4, 2]), null, 'SUS blank answer rejected');
eq(S.susScore([4, 2, 5, 1, 6, 2, 5, 1, 4, 2]), null, 'SUS 6 rejected');
eq(S.susScore([4, 2, 5, 1, 0, 2, 5, 1, 4, 2]), null, 'SUS 0 rejected');
eq(S.susScore([4, 2, 5, 1, 3.5, 2, 5, 1, 4, 2]), null, 'SUS 3.5 rejected');
eq(S.susScore([4, 2, 5, 1, '4', 2, 5, 1, 4, 2]), null, 'SUS string rejected');
eq(S.susValidate([4, 2, 5, 1, null, 2, 5, 1, 4, '']), { valid: false, error: 'incomplete', positions: [5, 10] }, 'susValidate incomplete positions');
eq(S.susValidate([9, 2, 5, 1, null, 2, 5, 1, 4, 2]), { valid: false, error: 'out_of_range', positions: [1] }, 'susValidate out of range wins');

// interpretation tables (Sauro & Lewis grade; Bangor et al. nearest adjective mean; acceptability)
eq(S.susInterpret(85).grade, 'A+', 'grade 85 = A+');
eq(S.susInterpret(84).grade, 'A', 'grade 84 = A');
eq(S.susInterpret(68).grade, 'C', 'grade 68 = C');
eq(S.susInterpret(51.7).grade, 'D', 'grade 51.7 = D');
eq(S.susInterpret(51.6).grade, 'F', 'grade 51.6 = F');
eq(S.susInterpret(85).adjective.key, 'excellent', '85 nearest 85.5 excellent');
eq(S.susInterpret(68).adjective.key, 'good', '68 nearest 71.4 good');
eq(S.susInterpret(45).adjective.key, 'ok', '45 nearest 50.9 ok');
eq(S.susInterpret(30).adjective.key, 'poor', '30 nearest 35.7 poor');
eq(S.susInterpret(72.5).acceptability.key, 'acceptable', '72.5 acceptable');
eq(S.susInterpret(70).acceptability.key, 'marginal', '70 marginal');
eq(S.susInterpret(50).acceptability.key, 'marginal', '50 marginal');
eq(S.susInterpret(47.5).acceptability.key, 'not_acceptable', '47.5 not acceptable');
eq(S.susInterpret(null), null, 'interpret null');

// interview flags: < 70 invite, < 50 mandatory
eq(S.interviewFlag(47.5), 'mandatory', 'flag 47.5');
eq(S.interviewFlag(50), 'invite', 'flag 50 (not under 50)');
eq(S.interviewFlag(67.5), 'invite', 'flag 67.5');
eq(S.interviewFlag(70), 'none', 'flag 70 (not under 70)');
eq(S.interviewFlag(null), 'unknown', 'flag null');

// ── distributions (Python: statistics.NormalDist, math.erfc, Simpson) ───
// norm 0.9750021048517796 1.9599639845400536 -3.090232306167813 6.0257611517620884e-06 3.397673124730062e-06
close(S.normCDF(1.96), 0.9750021048517796, 1e-13, 'normCDF(1.96)');
close(S.normInv(0.975), 1.9599639845400536, 1e-11, 'normInv(.975)');
close(S.normInv(0.001), -3.090232306167813, 1e-11, 'normInv(.001)');
close(S.erfc(3.2) / 6.0257611517620884e-06, 1, 1e-10, 'erfc(3.2) relative');
close(S.normCDF(-4.5) / 3.397673124730062e-06, 1, 1e-10, 'normCDF(-4.5) relative');
// tcrit df=9 2.2621571627981973 df=4 2.776445105197803 p(t=2.5,df=7) 0.04099221858575286
close(S.tInv(0.975, 9), 2.2621571627981973, 1e-9, 't crit df 9');
close(S.tInv(0.975, 4), 2.776445105197803, 1e-9, 't crit df 4');
close(2 * (1 - S.tCDF(2.5, 7)), 0.04099221858575286, 1e-10, 'two-tailed p t=2.5 df=7');
close(S.incbeta(0.5, 2, 2), 0.5, 1e-12, 'I_0.5(2,2) = 0.5 by symmetry');
close(S.incbeta(0.25, 1, 1), 0.25, 1e-12, 'I_x(1,1) = x');
close(Math.exp(S.lgamma(5)), 24, 1e-9, 'Γ(5) = 24');

// ── descriptive statistics ──────────────────────────────────────────────
var A_old = [42.1, 55.3, 38.7, 61.2, 47.5, 52.8, 66.4, 44.9, 58.1, 49.6];
var A_new = [35.4, 41.2, 39.9, 48.7, 40.1, 45.3, 51.8, 46.2, 44.5, 38.8];
// describe old 51.660000000000004 8.761684262235836 51.2 38.7 66.4 45.39226865507513 57.92773134492488
var dA = S.describe(A_old);
eq(dA.n, 10, 'describe n');
close(dA.mean, 51.66, 1e-12, 'describe mean');
close(dA.sd, 8.761684262235836, 1e-12, 'describe sample SD');
close(dA.median, 51.2, 1e-12, 'describe median');
eq([dA.min, dA.max], [38.7, 66.4], 'describe min max');
close(dA.ci95[0], 45.39226865507513, 1e-8, 'describe CI low');
close(dA.ci95[1], 57.92773134492488, 1e-8, 'describe CI high');
eq(S.describe([null, NaN, 4, undefined, 6]).n, 2, 'describe ignores missing');
eq(S.describe([]).mean, null, 'describe empty');
eq(S.describe([7]).sd, null, 'SD undefined for n = 1');
eq(S.median([3, 1, 2, 10]), 2.5, 'median even n');
eq(S.rank([10, 20, 10, 30]), [1.5, 3, 1.5, 4], 'average ranks');

// ── paired t-test, example A (differences = new − old) ──────────────────
// A paired t  {'n': 10, 'meanDiff': -8.470000000000002, 'sdDiff': 5.882563689035212,
//   't': -4.55320047474387, 'p': 0.0013796106067186509, 'lo': -12.678132559763597,
//   'hi': -4.261867440236408, 'dz': -1.43984841435506, 'dav': -1.2319407772565447,
//   'r': 0.7669826530870991}
var tA = S.pairedT(A_old, A_new);
eq([tA.ok, tA.n, tA.df], [true, 10, 9], 'tA n df');
close(tA.meanDiff, -8.47, 1e-12, 'tA mean difference');
close(tA.sdDiff, 5.882563689035212, 1e-12, 'tA SD of differences');
close(tA.t, -4.55320047474387, 1e-11, 'tA t');
close(tA.p, 0.0013796106067186509, 1e-9, 'tA two-tailed p');
close(tA.ci95[0], -12.678132559763597, 1e-8, 'tA CI low');
close(tA.ci95[1], -4.261867440236408, 1e-8, 'tA CI high');
close(tA.dz, -1.43984841435506, 1e-12, 'tA Cohen dz');
close(tA.dav, -1.2319407772565447, 1e-12, 'tA Cohen dav');
close(tA.r, 0.7669826530870991, 1e-12, 'tA pair correlation');

// example B (small integers, includes a zero difference and ties)
// B paired t  {'n': 8, 'meanDiff': 1.0, 'sdDiff': 2.2677868380553634, 't': 1.2472191289246473,
//   'p': 0.2524258774709751, 'lo': -0.8959172424107869, 'hi': 2.895917242410787,
//   'dz': 0.44095855184409843, ...}
var B_x = [10, 12, 9, 14, 11, 13, 8, 15];
var B_y = [12, 11, 11, 17, 11, 10, 9, 19];
var tB = S.pairedT(B_x, B_y);
close(tB.meanDiff, 1, 1e-12, 'tB mean difference');
close(tB.t, 1.2472191289246473, 1e-11, 'tB t');
close(tB.p, 0.2524258774709751, 1e-9, 'tB p');
close(tB.ci95[0], -0.8959172424107869, 1e-8, 'tB CI low');
close(tB.ci95[1], 2.895917242410787, 1e-8, 'tB CI high');
close(tB.dz, 0.44095855184409843, 1e-12, 'tB dz');

// missing pairs are dropped pairwise; too few pairs is reported, not thrown
eq(S.pairedT([1, null, 3, 4], [2, 5, null, 6]).n, 2, 'pairedT drops incomplete pairs');
eq(S.pairedT([1], [2]).ok, false, 'pairedT n = 1 not ok');
eq(S.pairedT([1, 2, 3], [2, 3, 4]).p, 0, 'identical non-zero differences: p = 0');
eq(S.pairedT([1, 2, 3], [1, 2, 3]).p, 1, 'no differences: p = 1');

// ── Wilcoxon signed-rank ────────────────────────────────────────────────
// A wilcoxon  {'n': 10, 'wPlus': 3.0, 'wMinus': 52.0, 'W': 3.0, 'pExact': 0.009765625,
//   'pExactFraction': '5/512', 'z': -2.446306518900603, 'pNormal': 0.014432823938841799}
var wA = S.wilcoxon(A_old, A_new);
eq([wA.n, wA.nZero, wA.wPlus, wA.wMinus, wA.W, wA.hasTies], [10, 0, 3, 52, 3, false], 'wA ranks');
eq(wA.pExact, 5 / 512, 'wA exact p = 5/512');
close(wA.z, -2.446306518900603, 1e-12, 'wA z (continuity corrected)');
close(wA.pNormal, 0.014432823938841799, 1e-12, 'wA normal-approximation p');
eq([wA.method, wA.p], ['exact', 5 / 512], 'wA reports exact p');
// rank-biserial = (W+ − W−) / (n(n+1)/2) = (3 − 52) / 55
close(wA.rankBiserial, -49 / 55, 1e-12, 'wA rank-biserial');

// B wilcoxon  {'n': 7, 'wPlus': 21.0, 'wMinus': 7.0, 'W': 7.0, 'pExact': 0.3125,
//   'pExactFraction': '5/16', 'z': 1.1046341505214272, 'pNormal': 0.26931814709625485}
// by hand: d = 2,−1,2,3,0,−3,1,4 → drop the 0; |d| ranks 1→1.5,1.5  2→3.5,3.5  3→5.5,5.5  4→7
//          W+ = 3.5+3.5+5.5+1.5+7 = 21, W− = 1.5+5.5 = 7
//          ties: three pairs → Σ(t³−t) = 18; σ² = 7·8·15/24 − 18/48 = 34.625
var wB = S.wilcoxon(B_x, B_y);
eq([wB.n, wB.nZero, wB.wPlus, wB.wMinus, wB.W, wB.hasTies], [7, 1, 21, 7, 7, true], 'wB ranks with ties and a zero');
eq(wB.pExact, 5 / 16, 'wB exact conditional p = 5/16');
close(wB.z, 1.1046341505214272, 1e-12, 'wB z with tie correction');
close(wB.pNormal, 0.26931814709625485, 1e-12, 'wB normal p');
eq(S.wilcoxon([1, 2, 3], [1, 2, 3]).ok, false, 'wilcoxon all-zero differences not ok');
// n > 20 falls back to the normal approximation
var big = [], big2 = [], bi;
for (bi = 0; bi < 25; bi++) { big.push(bi); big2.push(bi + (bi % 3 === 0 ? -1 : 2) * (bi + 1)); }
eq([S.wilcoxon(big, big2).method, S.wilcoxon(big, big2).pExact], ['normal', null], 'wilcoxon n > 20 uses normal approximation');
// smallest case by hand: n = 3, all positive → W = 0, p = 2 · 1/8 = 0.25
eq(S.wilcoxon([1, 1, 1], [2, 3, 4]).pExact, 0.25, 'wilcoxon n = 3 exact p = 0.25');

// ── Shapiro–Wilk ────────────────────────────────────────────────────────
// n = 3 closed form, by hand for (1.9, 2.1, 3.4):
//   W = ((x3 − x1)/√2)² / Σ(x − x̄)² = (1.5² / 2) / 1.326667 = 1.125 / 1.326667 = 0.847990
//   p = (6/π)(asin√W − asin√0.75) = 1.909859 × (1.170301 − 1.047198) = 0.23509
var sw3 = S.shapiroWilk([2.1, 3.4, 1.9]);
close(sw3.W, 0.847990, 1e-6, 'Shapiro–Wilk n = 3 W');
close(sw3.p, 0.23509, 1e-4, 'Shapiro–Wilk n = 3 p');
// weights against the exact coefficients in Shapiro & Wilk (1965), Table 5 (largest first)
var SW_TABLE = {
  5: [0.6646, 0.2413],
  10: [0.5739, 0.3291, 0.2141, 0.1224, 0.0399],
  11: [0.5601, 0.3315, 0.2260, 0.1429, 0.0695],
  20: [0.4734, 0.3211, 0.2565, 0.2085, 0.1686, 0.1334, 0.1013, 0.0711, 0.0422, 0.0140]
};
Object.keys(SW_TABLE).forEach(function (n) {
  var a = S.shapiroWilkCoefficients(+n).slice().reverse();
  SW_TABLE[n].forEach(function (v, i) { close(a[i], v, 0.001, 'Shapiro–Wilk weight a' + (i + 1) + ' for n = ' + n); });
  close(a.reduce(function (s, v) { return s + v * v; }, 0), 1, 1e-9, 'Shapiro–Wilk weights have unit length, n = ' + n);
});
// the paper's own example (weights of 11 men), W recomputed by hand from the tabulated coefficients:
//   b = .5601(236−148) + .3315(195−154) + .2260(182−158) + .1429(170−160) + .0695(166−161)
//     = 49.2888 + 13.5915 + 5.4240 + 1.4290 + 0.3475 = 70.0808
//   mean = 1892 / 11 = 172;  Σ(x − 172)² = 576+324+196+144+121+100+36+4+100+529+4096 = 6226
//   W = 70.0808² / 6226 = 4911.32 / 6226 = 0.7888   (the paper reports W = 0.79, below the 1 % point 0.792)
var sw11 = S.shapiroWilk([148, 154, 158, 160, 161, 162, 166, 170, 182, 195, 236]);
close(sw11.W, 0.7888, 0.0006, 'Shapiro–Wilk n = 11 W (hand computation from the 1965 table)');
ok(sw11.p < 0.01 && sw11.p > 0.001, 'Shapiro–Wilk n = 11 significant at 1 % as in the paper, got p = ' + sw11.p);
// percentage points of W (Shapiro & Wilk 1965, Table 6): [n, W, level]
[[10, 0.781, 0.01], [10, 0.842, 0.05], [10, 0.938, 0.50],
  [11, 0.792, 0.01], [11, 0.850, 0.05], [11, 0.940, 0.50],
  [12, 0.805, 0.01], [12, 0.859, 0.05],
  [15, 0.835, 0.01], [15, 0.881, 0.05],
  [20, 0.868, 0.01], [20, 0.905, 0.05], [20, 0.959, 0.50],
  [30, 0.900, 0.01], [30, 0.927, 0.05]].forEach(function (c) {
  var tol = c[2] === 0.01 ? 0.004 : c[2] === 0.05 ? 0.012 : 0.04;
  close(S.shapiroWilkP(c[1], c[0]), c[2], tol, 'Shapiro–Wilk p at the ' + (c[2] * 100) + ' % point, n = ' + c[0]);
});
ok(S.shapiroWilkP(0.95, 20) > S.shapiroWilkP(0.90, 20), 'Shapiro–Wilk p increases with W');
eq(S.shapiroWilk([1, 2]).ok, false, 'Shapiro–Wilk needs n ≥ 3');
eq(S.shapiroWilk([4, 4, 4, 4]).ok, false, 'Shapiro–Wilk constant data not ok');
// sanity: exact normal quantiles look normal, a gross outlier does not
var nq = [], qi;
for (qi = 1; qi <= 15; qi++) nq.push(S.normInv((qi - 0.375) / 15.25));
ok(S.shapiroWilk(nq).W > 0.98 && S.shapiroWilk(nq).p > 0.9, 'normal scores pass');
ok(S.shapiroWilk([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 95]).p < 0.001, 'outlier fails');
eq(S.normalityAdvice([1, 2]).recommended, 'insufficient', 'advice needs 3 pairs');
eq(S.normalityAdvice(nq).recommended, 't', 'advice: normal → t');
eq(S.normalityAdvice([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 95]).recommended, 'wilcoxon', 'advice: non-normal → Wilcoxon');

// ── CSV ─────────────────────────────────────────────────────────────────
eq(S.COLUMNS.length, 43, '43 columns');
eq(S.HEADER.split(',').slice(0, 10), ['participant_id', 'gender', 'age', 'department', 'occupation', 'app_usage_frequency', 't1_old_sec', 't1_old_done', 't1_new_sec', 't1_new_done'], 'header start');
eq(S.HEADER.split(',').slice(-2), ['sus_new_10', 'notes'], 'header end');

var raw = S.parseCSVText('﻿a,b,c\r\n1,"x, ""y""",3\r\n\r\n  \r\n4,"line1\nline2",6\n');
eq(raw.map(function (r) { return r.slice(); }), [['a', 'b', 'c'], ['1', 'x, "y"', '3'], ['4', 'line1\nline2', '6']], 'BOM, CRLF, quotes, embedded newline, blank lines');
eq(raw.map(function (r) { return r.line; }), [1, 2, 5], 'line numbers survive blank lines');
eq(S.parseCSVText('a;b\n1;2').map(function (r) { return r.slice(); }), [['a', 'b'], ['1', '2']], 'semicolon delimiter detected');

function row(over) {
  var base = { participant_id: 'T-1', gender: 'F', age: '21', department: 'D', occupation: 'O', app_usage_frequency: 'weekly', notes: '' };
  var k, i;
  for (k = 1; k <= 4; k++) { base['t' + k + '_old_sec'] = String(40 + k); base['t' + k + '_old_done'] = 'yes'; base['t' + k + '_new_sec'] = String(20 + k); base['t' + k + '_new_done'] = 'yes'; }
  for (i = 1; i <= 10; i++) { base['sus_old_' + i] = '3'; base['sus_new_' + i] = i % 2 ? '5' : '1'; }
  for (k in over) base[k] = over[k];
  return S.COLUMNS.map(function (c) { var v = base[c]; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',');
}
function codes(res) { return res.issues.map(function (e) { return e.severity[0] + ':' + e.code + '@' + e.row; }); }

var good = S.parseCSV('﻿' + S.HEADER + '\r\n' + row({}) + '\r\n\r\n' + row({ participant_id: 'T-2', notes: 'said "ok", then left' }) + '\r\n');
eq([good.rowCount, good.errors.length, good.warnings.length, good.header.ok], [2, 0, 0, true], 'clean file parses with no issues');
eq([good.participants[0].susOld, good.participants[0].susNew], [50, 100], 'SUS scored on parse');
eq(good.participants[0].tasks[2], { old: { sec: 43, done: true }, new: { sec: 23, done: true } }, 'task cell parsed');
eq(good.participants[1].notes, 'said "ok", then left', 'quoted note with comma and quotes');
eq(good.participants[1].row, 4, 'row number counts the blank line');
eq([good.participants[0].age, good.participants[0].usage], [21, 'weekly'], 'demographics parsed');

var bad = S.parseCSV(S.HEADER + '\n' +
  row({ participant_id: '' }) + '\n' +                                   // line 2
  row({ participant_id: 'T-9' }) + '\n' +                                // line 3
  row({ participant_id: 'T-9' }) + '\n' +                                // line 4 duplicate
  row({ participant_id: 'T-3', t1_old_sec: 'abc', t2_new_done: 'maybe', age: 'old' }) + '\n' +  // line 5
  row({ participant_id: 'T-4', sus_old_3: '6', sus_new_2: '', sus_new_9: '' }) + '\n' +         // line 6
  row({ participant_id: 'T-5', t3_old_sec: '', t3_old_done: 'no', t4_new_sec: '-4' }) + '\n');  // line 7
eq(bad.rowCount, 6, 'bad rows are still returned');
eq(codes(bad), ['e:missing_id@2', 'e:duplicate_id@4', 'e:bad_age@5', 'e:bad_time@5', 'e:bad_completed@5', 'e:sus_out_of_range@6', 'e:sus_incomplete@6', 'e:bad_time@7'], 'row-level validation codes');
eq([bad.participants[4].susOld, bad.participants[4].susNew], [null, null], 'invalid / incomplete SUS is not scored');
eq(bad.participants[5].tasks[2].old, { sec: null, done: false }, 'failed task without a time is allowed');
eq(bad.participants[3].tasks[0].old.sec, null, 'bad time becomes null');
ok(bad.errors.every(function (e) { return e.zh && e.en; }), 'every issue has zh and en text');

var hdr = S.parseCSV('participant_id,gender,extra\nP1,F,1\n');
eq([hdr.header.ok, hdr.header.missing.length, hdr.header.unknown], [false, 41, ['extra']], 'missing and unknown columns reported');
eq(S.parseCSV('').errors[0].code, 'empty_file', 'empty file reported');
eq(S.parseCSV(S.HEADER + '\n').rowCount, 0, 'header-only file has no participants');
eq(S.parseCSV(S.HEADER + '\n').issues.length, 0, 'header-only file has no issues');
eq(S.parseCSV('  Participant_ID , Gender\nP1,F\n').participants[0].id, 'P1', 'header is case / space tolerant');
eq(S.parseCSV(S.HEADER + '\n' + row({ participant_id: 'FIXTURE-01' }) + '\n' + row({ participant_id: 'P2' })).errors.map(function (e) { return e.code; }), ['mixed_fixture'], 'mixing fixture and real rows is an error');

// round trip
var rt = S.parseCSV(S.toCSV(good.participants));
eq(JSON.stringify(rt.participants.map(function (p) { p.row = 0; return p; })), JSON.stringify(good.participants.map(function (p) { p.row = 0; return p; })), 'toCSV → parseCSV round trip');
ok(S.toCSV([]).charCodeAt(0) === 0xFEFF && S.toCSV([], { bom: false }) === S.HEADER + '\r\n', 'toCSV BOM option');

// shipped files
var tpl = fs.readFileSync(path.join(__dirname, '..', 'data-template.csv'), 'utf8');
eq(tpl.replace(/^﻿/, '').trim(), S.HEADER, 'data-template.csv is exactly the header');
eq(S.parseCSV(tpl).rowCount, 0, 'data-template.csv has no participants');

// ── analyze ─────────────────────────────────────────────────────────────
function P(id, times, done, so, sn) {
  var p = S.newParticipant(id), k;
  for (k = 0; k < 4; k++) {
    p.tasks[k].old.sec = times[k][0]; p.tasks[k].new.sec = times[k][1];
    p.tasks[k].old.done = done[k][0]; p.tasks[k].new.done = done[k][1];
  }
  p.susOldItems = so; p.susNewItems = sn;
  return S.finalizeParticipant(p);
}
var Y = [true, true], allY = [Y, Y, Y, Y];
var s50 = [3, 3, 3, 3, 3, 3, 3, 3, 3, 3], s85 = [4, 2, 5, 1, 4, 2, 5, 1, 4, 2], s20 = [2, 4, 2, 5, 1, 4, 3, 4, 2, 5], s75 = [5, 3, 4, 2, 3, 3, 4, 2, 5, 1];
var study = [
  P('a', [[40, 30], [20, 10], [90, 60], [30, 20]], allY, s50, s85),
  P('b', [[50, 30], [30, 20], [80, 70], [40, 20]], allY, s20, s75),
  P('c', [[60, 45], [25, 20], [100, 60], [35, 30]], [Y, Y, [false, true], Y], s50, s50),
  P('d', [[70, 35], [null, 15], [110, 90], [45, 25]], allY, s75, s20)
];
var an = S.analyze(study);
eq(an.n, 4, 'analyze n');
// task 1: old 40,50,60,70 mean 55; new 30,30,45,35 mean 35; diff mean −20; % change −36.36…
eq([an.tasks[0].n, an.tasks[0].old.mean, an.tasks[0].new.mean, an.tasks[0].diff.mean], [4, 55, 35, -20], 'task 1 means');
close(an.tasks[0].pctChange, -36.36363636, 1e-6, 'task 1 % change');
// task 2: participant d has no old time → 3 pairs; task 3: c failed the old version → 3 pairs
eq([an.tasks[1].n, an.tasks[1].nExcluded, an.tasks[2].n, an.tasks[2].nExcluded], [3, 1, 3, 1], 'incomplete / failed pairs excluded');
eq(an.tasks[2].completion.old, { done: 3, total: 4, rate: 0.75 }, 'completion rate');
eq(an.tasks[2].ids, ['a', 'b', 'd'], 'ids used for task 3');
// overall: only a and b have all four tasks usable: old 180, 200; new 120, 140
eq([an.overallTime.n, an.overallTime.old.mean, an.overallTime.new.mean, an.overallTime.nExcluded], [2, 190, 130, 2], 'overall time uses complete participants');
eq(S.analyze(study, { completedOnly: false }).tasks[2].n, 4, 'completedOnly=false keeps failed attempts');
// SUS: old 50,20,50,75 mean 48.75; new 85,75,50,20 mean 57.5
eq([an.sus.oldAll.mean, an.sus.newAll.mean, an.sus.n], [48.75, 57.5, 4], 'SUS means');
eq(an.sus.perParticipant.map(function (x) { return x.interview; }), ['none', 'none', 'invite', 'mandatory'], 'interview flags on the new version');
eq(an.interviews, { mandatory: ['d'], invite: ['c'], unknown: [], basis: 'new' }, 'interview lists');
eq(S.analyze(study, { flagOn: 'either' }).interviews.mandatory, ['b', 'd'], 'flagOn either');
eq(S.analyze(study, { flagOn: 'old' }).interviews, { mandatory: ['b'], invite: ['a', 'c'], unknown: [], basis: 'old' }, 'flagOn old');
// a participant whose new-version SUS is unfinished cannot be classified
var halfDone = P('e', [[40, 30], [20, 10], [90, 60], [30, 20]], allY, s50, [4, 2, 5, 1, null, 2, 5, 1, 4, 2]);
eq(S.analyze([halfDone]).interviews.unknown, ['e'], 'incomplete SUS → interview decision unknown');
eq(S.analyze([halfDone], { flagOn: 'either' }).sus.perParticipant[0].interview, 'unknown', 'either: one form missing → unknown');
// a time with a blank completed flag counts as completed for times, and is left out of the completion rate
var noFlag = P('f', [[40, 30], [20, 10], [90, 60], [30, 20]], [[null, null], Y, Y, Y], s50, s85);
var anF = S.analyze([study[0], noFlag]);
eq([anF.tasks[0].n, anF.tasks[0].nAssumedDone, anF.tasks[0].completion.old, anF.overallTime.nAssumedDone],
  [2, 1, { done: 1, total: 1, rate: 1 }, 1], 'blank completed flag: used for time, not for completion rate');
eq([an.sample, S.analyze(new Array(10).fill(study[0])).sample.status, S.COURSE.minParticipants, S.COURSE.maxParticipants],
  [{ n: 4, min: 10, max: 30, status: 'below', missing: 6 }, 'ok', 10, 30], 'course sample-size rule 10–30');
eq(JSON.stringify(an.demographics.gender), '{"":4}', 'tally of blanks');
var oddNames = [S.newParticipant('constructor'), S.newParticipant('constructor'), S.newParticipant('__proto__')];
oddNames[0].gender = 'constructor'; oddNames[1].gender = 'constructor'; oddNames[2].gender = '__proto__';
eq(S.analyze(oddNames).demographics.gender.constructor, 2, 'tally is safe for values named like object members');
eq(S.validate(oddNames).errors.map(function (e) { return e.code; }), ['duplicate_id'], 'validate(): duplicate ids named like object members');
eq(S.validate([study[0]]).issues.length, 0, 'validate(): a complete participant has no issues');
eq(an.tasks[0].zh, '搜尋商品', 'default task label');
eq(S.analyze(study, { tasks: [{ zh: '甲', en: 'A' }] }).tasks[0].en, 'A', 'custom task label');
eq([an.hasFixture, S.analyze([]).n, S.analyze([]).tasks[0].t.ok], [false, 0, false], 'empty study does not throw');

// the synthetic fixture (tools/, never deployed) must parse clean and be flagged
var fxPath = path.join(__dirname, '..', '..', 'tools', 'report-fixture.csv');
if (fs.existsSync(fxPath)) {
  var fx = S.parseCSV(fs.readFileSync(fxPath, 'utf8'));
  eq([fx.rowCount, fx.errors.length, fx.allFixture], [12, 0, true], 'fixture: 12 clean rows, all flagged synthetic');
  ok(fx.participants.every(function (p) { return p.id.indexOf('FIXTURE-') === 0 && p.isFixture; }), 'fixture ids start with FIXTURE-');
  var fa = S.analyze(fx.participants);
  eq([fa.allFixture, fa.tasks.length, fa.sus.n], [true, 4, 12], 'fixture analyses end to end');
}

// formatting
eq([S.fmt(1.005, 1), S.fmt(-2.5, 1), S.fmt(null), S.fmt(-0.001, 2)], ['1.0', '−2.5', '—', '0.00'], 'fmt');
eq([S.fmtP(0.0004), S.fmtP(0.0123), S.fmtP(0.5), S.fmtP(null)], ['p < .001', 'p = .012', 'p = .500', 'p = —'], 'fmtP');
// strings written out by hand from the Python reference values for example A (rounded half-up to 2 decimals)
eq(S.formatT(tA), 't(9) = −4.55, p = .001, d = −1.44, 95% CI [−12.68, −4.26]', 'formatT');
eq(S.formatWilcoxon(wA), 'W = 3, z = −2.45, p = .010 (exact), r = 0.77', 'formatWilcoxon');
eq([S.formatT(S.pairedT([1], [2])), S.formatWilcoxon(S.wilcoxon([], []))], ['—', '—'], 'format helpers on empty results');

console.log((failed ? 'FAILED' : 'OK') + ': ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
