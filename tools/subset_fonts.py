"""Subset the Traditional Chinese fonts to the glyphs actually used in src/ (+ a safety set).
Run: python -I tools/subset_fonts.py   (re-run whenever Chinese copy or product data changes)."""
import pathlib
from fontTools.ttLib import TTFont
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent
nm = root / 'node_modules' / '@expo-google-fonts'
text = ''.join(p.read_text(encoding='utf-8') for p in (root / 'src').rglob('*.ts*'))
chars = set(ch for ch in text if ord(ch) > 0x2E7F)
# Safety set: digits, punctuation, and characters common in Taiwanese retail UI copy.
chars |= set('０１２３４５６７８９，。、：；！？（）「」『』《》〈〉—…・·．／％＋－＝～')
chars |= set('一二三四五六七八九十百千萬元件個組入送折扣滿減免運費到貨點數會員優惠券活動限定新品熱銷推薦我的購物車結帳訂單查詢收藏分類搜尋品牌保養彩妝身體洗髮口腔男士今日明天週末小時分秒天')
latin = ''.join(chr(c) for c in range(0x20, 0x7F)) + '’‘“”–—•·×→←↑↓'
alltext = ''.join(sorted(chars)) + latin

jobs = [
    (nm / 'noto-sans-tc' / '400Regular' / 'NotoSansTC_400Regular.ttf', 'NotoSansTC-Regular-subset.ttf'),
    (nm / 'noto-sans-tc' / '500Medium' / 'NotoSansTC_500Medium.ttf', 'NotoSansTC-Medium-subset.ttf'),
    (nm / 'noto-sans-tc' / '700Bold' / 'NotoSansTC_700Bold.ttf', 'NotoSansTC-Bold-subset.ttf'),
]
# 源雲明體 GenWanMin 2 (ButTaiwan, SIL OFL 1.1) — static OTFs downloaded to tools/fonts/
display_jobs = [
    (root / 'tools' / 'fonts' / 'GenWanMin2TW-M.otf', 'GenWanMin-Medium-subset.otf'),
    (root / 'tools' / 'fonts' / 'GenWanMin2TW-SB.otf', 'GenWanMin-SemiBold-subset.otf'),
]
out_dir = root / 'assets' / 'fonts'
out_dir.mkdir(exist_ok=True)
for src, name in jobs:
    font = TTFont(src)
    opts = subset.Options()
    opts.layout_features = ['kern', 'liga', 'calt', 'locl', 'palt', 'vert', 'tnum', 'lnum']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(text=alltext)
    sub.subset(font)
    out = out_dir / name
    font.save(out)
    print(f'{name}: {out.stat().st_size // 1024} KB, {len(chars)} CJK glyphs requested')

for src, name in display_jobs:
    font = TTFont(src)
    opts = subset.Options()
    opts.layout_features = ['kern', 'liga', 'locl', 'palt', 'lnum']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(text=alltext)
    sub.subset(font)
    out = out_dir / name
    font.save(out)
    print(f'{name}: {out.stat().st_size // 1024} KB')
