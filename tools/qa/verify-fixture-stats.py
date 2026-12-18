# Independent recomputation of the numbers results.html shows for the synthetic fixture.
# Python standard library only. Run:  python -I tools/qa/verify-fixture-stats.py
# It does NOT import stats.js: the point is to check the page against a separate implementation.
import csv, math, io, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(HERE, '..', 'report-fixture.csv')

with io.open(CSV_PATH, 'r', encoding='utf-8-sig', newline='') as fh:
    rows = list(csv.DictReader(fh))

def truthy(v):
    return str(v).strip().lower() in ('yes', 'y', '1', 'true', '是', '完成')

def mean(v):
    return sum(v) / len(v)

def sd(v):
    m = mean(v)
    return math.sqrt(sum((x - m) ** 2 for x in v) / (len(v) - 1))

def median(v):
    s = sorted(v); n = len(s)
    return s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2

# --- Student t distribution, two tailed, via the regularised incomplete beta ---
def betacf(a, b, x):
    MAXIT, EPS, FPMIN = 300, 3e-16, 1e-300
    qab, qap, qam = a + b, a + 1.0, a - 1.0
    c = 1.0
    d = 1.0 - qab * x / qap
    if abs(d) < FPMIN: d = FPMIN
    d = 1.0 / d
    h = d
    for m in range(1, MAXIT + 1):
        m2 = 2 * m
        aa = m * (b - m) * x / ((qam + m2) * (a + m2))
        d = 1.0 + aa * d
        if abs(d) < FPMIN: d = FPMIN
        c = 1.0 + aa / c
        if abs(c) < FPMIN: c = FPMIN
        d = 1.0 / d
        h *= d * c
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
        d = 1.0 + aa * d
        if abs(d) < FPMIN: d = FPMIN
        c = 1.0 + aa / c
        if abs(c) < FPMIN: c = FPMIN
        d = 1.0 / d
        de = d * c
        h *= de
        if abs(de - 1.0) < EPS: break
    return h

def betai(a, b, x):
    if x <= 0: return 0.0
    if x >= 1: return 1.0
    lb = math.lgamma(a + b) - math.lgamma(a) - math.lgamma(b) + a * math.log(x) + b * math.log(1 - x)
    bt = math.exp(lb)
    if x < (a + 1) / (a + b + 2):
        return bt * betacf(a, b, x) / a
    return 1.0 - bt * betacf(b, a, 1 - x) / b

def t_two_tailed_p(t, df):
    return betai(df / 2.0, 0.5, df / (df + t * t))

def t_inv_975(df):
    # bisection on the two-tailed p
    lo, hi = 0.0, 100.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if t_two_tailed_p(mid, df) > 0.05: lo = mid
        else: hi = mid
    return (lo + hi) / 2

def paired_t(x, y):
    """x = old, y = new; differences are y - x (NEW - OLD), matching stats.js."""
    d = [b - a for a, b in zip(x, y)]
    n = len(d)
    md, sdd = mean(d), sd(d)
    se = sdd / math.sqrt(n)
    t = md / se
    df = n - 1
    p = t_two_tailed_p(abs(t), df)
    crit = t_inv_975(df)
    return dict(n=n, df=df, meanX=mean(x), meanY=mean(y), meanDiff=md, sdDiff=sdd, se=se,
                t=t, p=p, dz=md / sdd, ci=(md - crit * se, md + crit * se))

# SUS: odd items score-1, even items 5-score, sum x 2.5
def sus(items):
    tot = 0
    for i, v in enumerate(items):
        tot += (v - 1) if (i % 2 == 0) else (5 - v)
    return tot * 2.5

TASKS = ['t1', 't2', 't3', 't4']
parts = []
for r in rows:
    p = dict(pid=r['participant_id'], tasks={})
    for k in TASKS:
        p['tasks'][k] = dict(
            old_sec=float(r[k + '_old_sec']), old_done=truthy(r[k + '_old_done']),
            new_sec=float(r[k + '_new_sec']), new_done=truthy(r[k + '_new_done']))
    p['sus_old'] = sus([int(r['sus_old_%d' % i]) for i in range(1, 11)])
    p['sus_new'] = sus([int(r['sus_new_%d' % i]) for i in range(1, 11)])
    parts.append(p)

print('fixture rows: %d' % len(parts))
print()

# ---- total time, completed-only pairs (both versions done on all four tasks) ----
tot_old, tot_new, used = [], [], []
for p in parts:
    if all(p['tasks'][k]['old_done'] and p['tasks'][k]['new_done'] for k in TASKS):
        tot_old.append(sum(p['tasks'][k]['old_sec'] for k in TASKS))
        tot_new.append(sum(p['tasks'][k]['new_sec'] for k in TASKS))
        used.append(p['pid'])

tt = paired_t(tot_old, tot_new)
print('TOTAL TIME (all four tasks, completed pairs only)')
print('  included n = %d  excluded = %d  (%s)' % (tt['n'], len(parts) - tt['n'],
      ', '.join(sorted(set(p['pid'] for p in parts) - set(used))) or 'none'))
print('  old  mean = %.4f  sd = %.4f  median = %.4f' % (mean(tot_old), sd(tot_old), median(tot_old)))
print('  new  mean = %.4f  sd = %.4f  median = %.4f' % (mean(tot_new), sd(tot_new), median(tot_new)))
print('  mean difference (new - old) = %.4f   %% change = %.4f%%'
      % (tt['meanDiff'], 100.0 * tt['meanDiff'] / mean(tot_old)))
print('  sd of differences = %.4f' % tt['sdDiff'])
print('  t(%d) = %.4f   p = %.6f   dz = %.4f' % (tt['df'], tt['t'], tt['p'], tt['dz']))
print('  95%% CI of the mean difference = [%.4f, %.4f]' % tt['ci'])
print()

# ---- SUS means ----
so = [p['sus_old'] for p in parts]
sn = [p['sus_new'] for p in parts]
print('SUS')
print('  old  n = %d  mean = %.4f  sd = %.4f  median = %.4f' % (len(so), mean(so), sd(so), median(so)))
print('  new  n = %d  mean = %.4f  sd = %.4f  median = %.4f' % (len(sn), mean(sn), sd(sn), median(sn)))
st = paired_t(so, sn)
print('  paired t(%d) = %.4f   p = %.6f   dz = %.4f   mean difference = %.4f'
      % (st['df'], st['t'], st['p'], st['dz'], st['meanDiff']))
print('  95%% CI = [%.4f, %.4f]' % st['ci'])
print('  per participant old / new:')
for p in parts:
    print('    %-12s %6.1f %6.1f' % (p['pid'], p['sus_old'], p['sus_new']))
print()

# ---- per task ----
print('PER TASK (completed pairs only)')
for k in TASKS:
    o = [p['tasks'][k]['old_sec'] for p in parts if p['tasks'][k]['old_done'] and p['tasks'][k]['new_done']]
    n = [p['tasks'][k]['new_sec'] for p in parts if p['tasks'][k]['old_done'] and p['tasks'][k]['new_done']]
    r = paired_t(o, n)
    print('  %s  n=%2d  old mean=%7.3f sd=%6.3f  new mean=%7.3f sd=%6.3f  diff=%8.3f  t(%d)=%7.4f  p=%.6f  dz=%.4f'
          % (k, r['n'], mean(o), sd(o), mean(n), sd(n), r['meanDiff'], r['df'], r['t'], r['p'], r['dz']))
