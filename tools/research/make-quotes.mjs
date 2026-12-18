// Builds out/quotes.json from the spec below. The spec holds only the excerpt text; the character
// offsets are found in the stored review here, so a published quote can never drift from its source.
// A spec line whose text is not an exact substring of the review, or appears more than once, is an error.
// Usage: node tools/research/make-quotes.mjs
import { here, inOut, readJson, writeJson } from './lib.mjs';
import path from 'node:path';

// [rid, code, verbatim excerpt of reviews.json text, English rendering of that excerpt]
const SPEC = [
 ['watsons-play-01', 'performance-stability', '系統又卡了，會員點數記錄都不見，越更新越爛',
  'The system has frozen again, the member point records are all gone, every update makes it worse.'],
 ['watsons-play-02', 'performance-stability', '很卡不好用網頁都轉很久，東西放購物車沒買就不見了',
  'Very laggy and hard to use, pages spin for ages, and things put in the cart disappear before you buy them.'],
 ['watsons-play-03', 'performance-stability', 'App 卡頓的情況很明顯，可以改善一下嗎？',
  'The app stutters very noticeably. Could you improve it?'],
 ['watsons-play-17', 'login-verification', '連重新設置密碼都收不到簡訊&信箱認證碼也沒有',
  'Even resetting the password fails: no SMS arrives, and no e-mail verification code either.'],
 ['cosmed-play-08', 'login-verification', '怎麼一天到晚被登出？ 常常要重新登入，很煩。',
  'Why am I logged out all day long? Having to sign in again and again is annoying.'],
 ['poya-play-18', 'login-verification', '完全收不到簡訊驗證碼，害我錯過每個月領取會員禮機會',
  'The SMS verification code never arrives at all, which made me miss the monthly member gift.'],
 ['watsons-play-12', 'coupon-handling', '別家都可以在購物袋裡自由計算要用哪個折價劵，這家計算還要等20分鐘（有時候還不只20分）折價才會退回？？',
  'Everywhere else you can freely work out which coupon to use inside the bag; here you have to wait 20 minutes (sometimes more) before the discount is given back??'],
 ['watsons-play-20', 'coupon-handling', '下一筆本來要用一百折價券，結果我猶豫要不要用點數扣，返回猶豫，結果一百折價券也變成已使用',
  'For the next order I meant to use the hundred-dollar coupon, but I hesitated over whether to pay with points, went back to think, and the hundred-dollar coupon turned into "already used" as well.'],
 ['poya-ios-08', 'coupon-handling', '建議在優惠卷新增一鍵全領功能可以一次領取符合資格的卷不然一個一個點很麻煩',
  'Please add a claim-all button to the coupons so every eligible coupon can be taken at once; tapping them one by one is a chore.'],
 ['momo-play-13', 'coupon-handling', '購物車結帳時，勾選折價券，價格竟然偶爾會比沒勾選還高，折價券選擇處也沒顯示折扣後售價多少錢。',
  'At checkout, ticking a coupon sometimes makes the price higher than not ticking it, and the coupon picker does not show what the price after the discount would be.'],
 ['cosmed-ios-10', 'navigation-search', '搜尋已經打了關鍵字 還是會跑出很多不相關的產品',
  'I have typed the keyword into the search and it still throws up a lot of unrelated products.'],
 ['cosmed-play-18', 'navigation-search', '都是在首頁！而不是剛剛看到的商品！',
  'They all land on the home page, not on the product I had just been looking at!'],
 ['momo-ios-05', 'navigation-search', '商品檢索介面清楚，而且精準。',
  'The product-search interface is clear, and it is accurate.'],
 ['cosmed-play-19', 'product-info', '網購很多商品說明跟規格很簡陋',
  'Online, a lot of the product descriptions and specifications are threadbare.'],
 ['poya-play-05', 'product-info', '成分登錄的很完整，很棒，方便選購過敏孩子的零食。',
  'The ingredients are recorded in full, which is great and makes it easy to choose snacks for a child with allergies.'],
 ['watsons-ios-05', 'interface-design', '網路提供購物非常方便，介面設計瀏覽也很清澈',
  'Shopping online is very convenient, and the interface design and browsing are limpid too.'],
 ['watsons-play-04', 'interface-design', '微鈍，但不影響購物，介面清晰',
  'Slightly sluggish, but it does not get in the way of shopping; the interface is clear.'],
 ['oliveyoung-play-03', 'interface-design', '太冗長, 內容不清晰',
  'Far too long-winded, and the content is not clear.'],
 ['watsons-play-15', 'account-orders', '線上訂購很難退貨，根本找不到哪邊可以填退貨單，要開網頁版才有。',
  'Returning an online order is hard: there is simply nowhere to be found to fill in a return form, you have to open the web version for that.'],
 ['cosmed-play-16', 'account-orders', '訂單付款中不小心返回，卻無從在訂單裡繼續付款動作，無奈之下只能取消訂單。',
  'I accidentally went back while the order was being paid, and there was no way to resume the payment from inside the order, so I had no choice but to cancel it.'],
 ['poya-play-15', 'account-orders', '會員條碼和付款碼在不同頁面，刷載具時又無法只顯示載具條碼，導致掃不到',
  'The member barcode and the payment code are on different pages, and when the invoice carrier is scanned there is no way to show the carrier barcode on its own, so it will not scan.'],
 ['watsons-play-14', 'login-checkout-flow', '信用卡很難輸入，一直出現舊信用卡資料是否要輸。填收貨人地址很容易出現地址格式錯誤',
  'The credit card is hard to enter, it keeps asking whether to use the old card details. Filling in the recipient address easily produces an address-format error.'],
 ['watsons-play-05', 'delivery-stock', '明明是店裡都有的商品，從下單開始快要兩個禮拜了都還不能取貨',
  'These are items the store plainly has in stock, yet almost two weeks after ordering they still cannot be picked up.'],
 ['watsons-play-09', 'delivery-stock', '閃電送真的不錯超快',
  'The express delivery really is good, very fast.'],
 ['poya-play-01', 'price-promo', '現在折價卷低消變高（生日卷低消也要2000）',
  'Now the minimum spend on the coupons has gone up (even the birthday coupon needs 2,000).'],
 ['oliveyoung-ios-08', 'language', '希望趕快更新有中文字，不然都要自己找翻譯好麻煩～完全懶得再看一下去的慾望',
  'Please update it with Chinese soon; otherwise I have to go and find a translation myself, which is such a bother that I lose any desire to keep looking.'],
 ['watsons-ios-05', 'customer-service', '撥打客服電話也很難聯繫，遲遲不見有任何專員可以協助！',
  'The customer-service line is also very hard to get through to; no agent ever turns up to help!'],
 ['watsons-ios-03', 'store-experience', '大部分的服務人員態度都很好',
  'Most of the service staff have a very good attitude.'],
];

const reviews = readJson(path.join(here, 'reviews.json')).reviews;
const coded = readJson(inOut('coded.json'));
const byRid = new Map(reviews.map((r) => [r.rid, r]));
const codesByRid = new Map(coded.final.map((f) => [f.rid, f.codes]));

const errors = [];
const quotes = SPEC.map(([rid, code, text, en], i) => {
  const id = 'q' + String(i + 1).padStart(2, '0');
  const r = byRid.get(rid);
  if (!r) { errors.push(`${id}: unknown rid ${rid}`); return null; }
  const first = r.text.indexOf(text);
  if (first < 0) { errors.push(`${id} (${rid}): excerpt is not a substring of the review text`); return null; }
  if (r.text.indexOf(text, first + 1) >= 0) errors.push(`${id} (${rid}): excerpt appears more than once; make it unique so the offsets are unambiguous`);
  const codes = codesByRid.get(rid) ?? {};
  if (!(code in codes)) errors.push(`${id} (${rid}): the final coding does not carry "${code}"`);
  return { id, rid, code, valence: codes[code] ?? null, start: first, end: first + text.length, quote: text, en };
});
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

writeJson(inOut('quotes.json'), { note: 'Verbatim excerpts of tools/research/reviews.json. start/end are character offsets into the review\'s "text" field; quote === text.slice(start, end). Generated by tools/research/make-quotes.mjs - do not edit by hand.', quotes });
console.log(`wrote out/quotes.json: ${quotes.length} quotes over ${new Set(quotes.map((q) => q.code)).size} codes`);
