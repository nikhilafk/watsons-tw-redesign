# 「屈臣氏之窗」— design system and screen-builder brief

Unofficial academic redesign of the 台灣屈臣氏 app (Expo SDK 58, expo-router, React Native 0.88, reanimated 4). Everything commercial is simulated.

## The concept
- **Architecture**: a floating dock (今日 / 課題 / 優惠 + search in thumb reach) and an always-visible bag bar. Products never navigate away: `useProductSheet().open(id, siblingIds)` raises a sheet over the current screen and neighbours swipe sideways for comparison. The bag (`/bag`) and member pass (`/pass`) are modal sheets. Coupons apply automatically (no typed codes).
- **Two grounds**: 墨綠 `color.tealInk` for immersive moments (heroes, statements, primary buttons, the dock) and 米白 `color.canvas` / `color.porcelain` for shopping surfaces. On dark use `color.onDark`, `color.onDark2`, `color.lineDark`, `color.gold`.
- **The window**: `windowShape(size)` from `@/theme` — the logo lozenge's corner rhythm — masks photography and product stages. Large asymmetric corner radii on hero blocks (e.g. `borderBottomRightRadius: 64`).
- **Brand colour discipline**: logo teal `color.teal` only as small signals (2px marks, dots, progress), `color.tealDeep` for text links. `color.logoRed` only as a thin underline under a key number. `color.red` only for genuinely discounted prices. No large teal, pink, coral or pastel fills. No hard-coded hex colours — tokens only.
- **Type**: 源雲明體 via `display / hero / h1 / h2 / h3`; Outfit Light numerals via `figure / numL / latin` (big balances, step numbers "01", amounts); Noto Sans TC for everything functional; `eyebrow` for small tracked labels. Prices `price / priceL / priceS`.
- **Product presentation**: real cut-outs with `ProductImage` on `color.stage`, usually inside `windowShape`, with `ContactShadow`. Lists pass `siblings` to `ProductCard` so the sheet can compare. Show unit price (`unitPrice`) and offer arithmetic (`offerFor`) where it helps.
- **Composition**: photography first (`Photo` + keys in `src/data/photos.ts`), hairline rules (`color.lineStrong`), ruled editorial lists instead of card grids and icon grids, varied proportions, numbered sequences. Avoid: repeated rounded cards, coloured icon squares, coupon "blocks", heavy shadows, gradients as decoration, emoji, English headings.
- **Copy**: natural Taiwanese Traditional Chinese, NT$ (`$1,499`), keep （示意） on simulated rules.

## Reference implementations (read these first; match their level)
`src/app/(tabs)/index.tsx` (今日), `src/app/(tabs)/needs.tsx`, `src/app/need/[id].tsx`, `src/app/(tabs)/offers.tsx`, `src/app/bag.tsx`, `src/app/pass.tsx`, `src/components/product/ProductPane.tsx`, `src/components/ProductCard.tsx`, `src/components/shell/Dock.tsx`.
Rendered: `tools/shots/r-A.png`, `tools/shots/r-B.png`, concept frames in `docs/concepts/`.

## Shared code — use, don't edit
`src/theme/*`, `src/components/{T,Icon,primitives,ProductCard,Sheet,chrome}.tsx`, `src/components/product/*`, `src/components/shell/*`, `src/components/promo/CampaignArt.tsx`, `src/components/brand/*`, `src/store/store.tsx` (useStore, useBag incl. `coupon`, `couponAuto`, `nextCoupon`, `savings`, points; `unitPrice`, `offerFor`, `memberTier`, `pointsBalance`, `formatNumber`), `src/data/*` (products, brands, brandLogos, catalog, needs, illustrations, photos).
Need something shared changed? Don't edit it — say so in your report.

## Routes
`/` 今日 · `/needs` 課題 · `/offers` 優惠 · `/need/[id]` · `/search?q=` · `/category/[id]` (`all` or a department; `?sub=`, `?promo=`, `?brand=`) · `/brands` · `/brand/[id]` · `/product/[id]` (deep link only) · `/bag` · `/checkout` · `/order/[id]` · `/orders` · `/promotion/[id]` · `/story/[id]` · `/pass` · `/points` · `/coupons` · `/wishlist` · `/stores` · `/beauty-profile`. Typed routes: cast dynamic hrefs `as Href`.

## Working rules (important)
- Only these shell commands, so nothing stalls on a permission prompt: `npx tsc --noEmit`, `MSYS_NO_PATHCONV=1 node tools/shot.mjs …`, `magick …`, `ls`, `grep`, `sed -n` / `cat` for reading. No installs, no network, no git, no deleting folders, no starting or stopping servers, no PowerShell. Change files with the Write/Edit tools.
- The web dev server is already running on http://localhost:8081. If it is down, stop and report.
- Screenshot at the primary viewport: `MSYS_NO_PATHCONV=1 node tools/shot.mjs /route tools/shots/<name>.png --w 393 --h 852 --wait 5500` (`--scroll N`, `--click "text"` repeatable, `--seed '<json>'` for localStorage key `watsons.tw.v2`, also check `--w 360 --h 700`). View with Read. Fix printed console errors.
- New Chinese characters in headlines may render in a fallback font in your screenshots — expected; the coordinator regenerates the font subset. Don't run `tools/subset_fonts.py`.
- Typecheck your own files clean. Keep all behaviour working. At least two substantive visual passes per screen, judged as a creative director: would this sit in an award-winning portfolio?
- Final report (to the coordinator): files changed, what each screen now does, shared-change requests, known issues, final screenshot paths.
