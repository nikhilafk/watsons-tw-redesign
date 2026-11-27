"""Store migration: automatic best-coupon selection (no typed codes) + unit-price helper."""
p = 'src/store/store.tsx'
s = open(p, encoding='utf-8').read()

old = s[s.index("  const coupon = couponCode ? couponByCode(couponCode) : undefined;"):s.index("  const option = deliveryOptions.find((d) => d.id === delivery)!;")]
new = """  // Offer intelligence: with no explicit choice the best eligible coupon is applied
  // automatically — shoppers never have to type a code. `couponCode` is a manual override.
  const eligible = (c: (typeof coupons)[number]) => subtotal >= c.minSpend && (!c.expressOnly || delivery === 'express');
  const manual = couponCode ? couponByCode(couponCode) : undefined;
  const best = lines.length ? [...coupons].filter(eligible).sort((a, b) => b.discount - a.discount)[0] : undefined;
  const coupon = manual ?? best;
  const couponAuto = !manual && !!best;
  let couponError: string | null = null;
  let discount = 0;
  if (coupon) {
    if (coupon.expressOnly && delivery !== 'express') couponError = '此券限閃電送 1 小時訂單';
    else if (subtotal < coupon.minSpend) couponError = `再買 NT$${formatNumber(coupon.minSpend - subtotal)} 即可使用`;
    else discount = coupon.discount;
  }
  // The next better coupon within reach — shown as a gentle nudge.
  const nextCoupon = lines.length
    ? [...coupons]
        .filter((c) => c.discount > discount && subtotal < c.minSpend && (!c.expressOnly || delivery === 'express'))
        .sort((a, b) => a.minSpend - b.minSpend)
        .map((c) => ({ coupon: c, gap: c.minSpend - subtotal }))[0]
    : undefined;

"""
s = s.replace(old, new)
s = s.replace("    coupon,\n    couponError,\n    discount,\n    shipping,", "    coupon,\n    couponAuto,\n    nextCoupon,\n    couponError,\n    discount,\n    shipping,")
s = s.replace("import { couponByCode, deliveryOptions } from '@/data/catalog';", "import { couponByCode, coupons, deliveryOptions } from '@/data/catalog';")

s += """
/** Unit price from a size label such as "453g" or "200ml" — the honest way to compare alternatives. */
export function unitPrice(price: number, label: string): { per: string; value: number } | null {
  const m = /(\\d+(?:\\.\\d+)?)\\s*(ml|g)/i.exec(label);
  if (!m) return null;
  const amount = parseFloat(m[1]);
  const unit = m[2].toLowerCase();
  if (!amount) return null;
  return amount >= 50 ? { per: `每 100${unit}`, value: Math.round((price / amount) * 100) } : { per: `每 1${unit}`, value: Math.round(price / amount) };
}

/** Plain-language explanation of a product's best mechanic, with the real arithmetic. */
export function offerFor(product: Product, price: number): { title: string; detail: string; qty: number } | null {
  if (product.promos.includes('bogo')) return { title: '買 1 送 1', detail: `放入 2 件只付 1 件，平均每件 $${formatNumber(price / 2)}`, qty: 2 };
  if (product.promos.includes('second50')) return { title: '第 2 件 5 折', detail: `買 2 件 $${formatNumber(price * 1.5)}，平均每件 $${formatNumber(price * 0.75)}`, qty: 2 };
  if (product.promos.includes('points')) return { title: '寵i 點數 5 倍', detail: `會員購買約得 ${formatNumber(price * 5)} 點（示意）`, qty: 1 };
  if (product.promos.includes('gift')) return { title: '滿額贈', detail: '指定商品滿 $1,500 送品牌好禮（示意）', qty: 1 };
  return null;
}
"""
open(p, 'w', encoding='utf-8').write(s)

# Neutral product stages: the pastel tints belong to the previous direction.
import re
p = 'src/data/products.ts'
s = open(p, encoding='utf-8').read()
s = re.sub(r"tint: '#[0-9A-Fa-f]{6}'", "tint: '#ECE8E0'", s)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
