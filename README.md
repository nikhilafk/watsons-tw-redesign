# 屈臣氏 Watsons Taiwan — 「屈臣氏之窗」

An unofficial academic reimagination of the Watsons Taiwan mobile app, built with Expo (SDK 58), Expo Router and React Native. Shopping, payment and membership are simulated for usability testing. Not affiliated with Watsons.

Screenshots of the current app are in `docs/reference/`. The concept exploration (three rendered directions and why this one was chosen) is in `docs/concepts/`. The design system is in `docs/DESIGN_SYSTEM.md`.

## What changed, and why

| Observed in the current app | In this redesign |
|---|---|
| Home is a wall of competing promotions | **今日**: one art-directed theme, then what you might need today |
| Browsing starts from departments and brand logos | **課題**: start from the concern (換季乾癢, 痘痘粉刺…) and get an ordered routine; departments and brands remain as a quiet index |
| Opening a product leaves the list | Products rise as a **sheet** over the current screen; swipe sideways to compare neighbours, with size, unit price and suitability in the same place on every sheet |
| Coupon codes are typed at checkout | The bag picks the **best eligible coupon automatically** and states what it applied and what to do next |
| The bag total is hidden behind a tab | A **bag bar** is always in view with count, total and progress to free delivery |
| Five tabs plus three more layers of shortcuts | A floating **dock**: 今日 / 課題 / 優惠, with search where the thumb rests |
| Member barcode is several taps away | **寵i pass**: one tap from Today to the barcode |

## Design system in brief
- **Two grounds**: 墨綠 `#0F2B28` for immersive moments, 米白 `#F4F1EA` for shopping surfaces.
- **The window**: the logo lozenge's corner rhythm masks photography and product stages (`windowShape`).
- **Brand colour**: the authentic logo keeps its teal and red; elsewhere teal is a small signal and the logo's red is a thin underline under key numbers.
- **Type**: 源雲明體 (GenWanMin, OFL) for headlines, Noto Sans TC for functional text, Outfit for numerals and prices. CJK fonts are subset to the characters used.
- **Imagery**: licensed Pexels photography; real product photographs from Open Beauty Facts (CC BY-SA) cut out to transparent backgrounds; brand logos from Wikimedia Commons; unDraw illustrations. Credits: `docs/PHOTO_CREDITS.md`, `docs/ASSET_CREDITS.md`.

## Structure
```
src/app/(tabs)/           今日 index · 課題 needs · 優惠 offers   (floating dock)
src/app/need/[id]         concern routine
src/app/bag, pass         modal sheets: 購物袋, 寵i pass
src/app/search, category/[id], brands, brand/[id]
src/app/checkout, order/[id], orders, promotion/[id], story/[id]
src/app/points, coupons, wishlist, stores, beauty-profile
src/app/concepts/[id]     design-process frames (a1 … c2)
src/components/shell/     Dock, BagBar
src/components/product/   ProductSheet (global), ProductPane
src/store/store.tsx       state, pricing (買1送1, 第2件5折), automatic coupons, points
src/data/                 products, brands, needs, campaigns, photos
```

## Run
```bash
npm install
npx expo start --web      # browser preview; use a phone-sized viewport (393 × 852)
npx expo start            # device, with a development build
npx tsc --noEmit
```
After changing Chinese copy, regenerate the font subsets (needs `pip install fonttools` and the source fonts in `tools/fonts/`):
```bash
python -I tools/subset_fonts.py
```
Screenshots while the web server runs (`cd tools && npm i` once):
```bash
node tools/shot.mjs /need/dry shot.png --w 393 --h 852 --wait 5500
```

## Known limits
- Prices, promotions, stores, points rules and tracking are simulated. Product photos show EU/US/Thai packs, so Chinese names describe the product pictured rather than the exact Taiwanese SKU.
- Verified in a phone-sized browser; not yet run on a physical device.
