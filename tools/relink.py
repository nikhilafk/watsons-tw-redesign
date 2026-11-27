"""Repoint links from the retired tab screens to the new destinations."""
import glob
import re

files = [f for f in glob.glob('src/**/*.ts*', recursive=True) if 'concepts' not in f]
n = 0
for f in files:
    s = open(f, encoding='utf-8').read()
    o = s
    for a, b in [('/shop', '/needs'), ('/discover', '/offers'), ('/account', '/pass'), ('/promotions', '/offers')]:
        s = re.sub(r"(['\"`])" + re.escape(a) + r"(['\"`?])", lambda m, b=b: m.group(1) + b + m.group(2), s)
    if s != o:
        open(f, 'w', encoding='utf-8').write(s)
        n += 1
print('files updated', n)
