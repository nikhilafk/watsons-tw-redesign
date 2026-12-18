# Independent reference values for site/assets/stats.test.js.
# Python standard library only (run: python -I tools/report-stats-reference.py).
# Nothing here shares code or formulas-as-code with stats.js: the t p-value is
# a Simpson integration of the t density, the Wilcoxon exact p enumerates all
# 2^n sign assignments with exact fractions.
import math, statistics, itertools
from fractions import Fraction

def t_pdf(x, df):
    return math.gamma((df + 1) / 2) / (math.sqrt(df * math.pi) * math.gamma(df / 2)) * (1 + x * x / df) ** (-(df + 1) / 2)

def simpson(f, a, b, n=200000):
    h = (b - a) / n
    s = f(a) + f(b)
    for i in range(1, n):
        s += f(a + i * h) * (4 if i % 2 else 2)
    return s * h / 3

def t_two_tailed(t, df):          # 1 - integral over [-|t|, |t|]
    return 1 - simpson(lambda x: t_pdf(x, df), -abs(t), abs(t))

def t_crit(df, p=0.975):          # bisection on the integrated density
    lo, hi = 0.0, 50.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if 0.5 + simpson(lambda x: t_pdf(x, df), 0, mid, 20000) < p: lo = mid
        else: hi = mid
    return (lo + hi) / 2

def paired_t(old, new):
    d = [b - a for a, b in zip(old, new)]
    n = len(d); md = statistics.fmean(d); sd = statistics.stdev(d); se = sd / math.sqrt(n)
    t = md / se; tc = t_crit(n - 1)
    return dict(n=n, meanDiff=md, sdDiff=sd, t=t, p=t_two_tailed(t, n - 1), lo=md - tc * se, hi=md + tc * se, dz=md / sd,
                dav=md / ((statistics.stdev(old) + statistics.stdev(new)) / 2), r=statistics.correlation(old, new))

def avg_ranks(v):
    s = sorted(v)
    return [Fraction(2 * s.index(x) + 1 + s.count(x), 2) for x in v]   # mean of the tied positions

def wilcoxon(old, new):
    d = [round(b - a, 9) for a, b in zip(old, new)]
    d = [x for x in d if x != 0]
    n = len(d); rk = avg_ranks([abs(x) for x in d])
    wp = sum(r for r, x in zip(rk, d) if x > 0); wm = sum(rk) - wp; W = min(wp, wm)
    hits = sum(1 for signs in itertools.product((0, 1), repeat=n) if sum(r for r, s in zip(rk, signs) if s) <= W)
    p_exact = min(Fraction(1), Fraction(2 * hits, 2 ** n))
    ties = sum(c ** 3 - c for c in (rk.count(r) for r in set(rk)))
    mu = n * (n + 1) / 4; sigma = math.sqrt(n * (n + 1) * (2 * n + 1) / 24 - ties / 48)
    z = (abs(float(wp) - mu) - 0.5) / sigma * (1 if wp > mu else -1)
    return dict(n=n, wPlus=float(wp), wMinus=float(wm), W=float(W), pExact=float(p_exact), pExactFraction=str(p_exact), z=z, pNormal=math.erfc(abs(z) / math.sqrt(2)))

old = [42.1, 55.3, 38.7, 61.2, 47.5, 52.8, 66.4, 44.9, 58.1, 49.6]
new = [35.4, 41.2, 39.9, 48.7, 40.1, 45.3, 51.8, 46.2, 44.5, 38.8]
print('A paired t ', paired_t(old, new))
print('A wilcoxon ', wilcoxon(old, new))
x = [10, 12, 9, 14, 11, 13, 8, 15]
y = [12, 11, 11, 17, 11, 10, 9, 19]
print('B paired t ', paired_t(x, y))
print('B wilcoxon ', wilcoxon(x, y))
print('describe old', statistics.fmean(old), statistics.stdev(old), statistics.median(old), min(old), max(old),
      statistics.fmean(old) - t_crit(9) * statistics.stdev(old) / math.sqrt(10), statistics.fmean(old) + t_crit(9) * statistics.stdev(old) / math.sqrt(10))
nd = statistics.NormalDist()
print('norm', nd.cdf(1.96), nd.inv_cdf(0.975), nd.inv_cdf(0.001), math.erfc(3.2), nd.cdf(-4.5))
print('tcrit df=9', t_crit(9), 'df=4', t_crit(4), 'p(t=2.5,df=7)', t_two_tailed(2.5, 7))
