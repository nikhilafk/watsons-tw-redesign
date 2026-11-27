/**
 * 課題 — concern-led discovery. Shoppers arrive with something to fix ("換季乾癢"),
 * not a department name, so each concern is a small world: an ordered routine whose
 * steps offer real alternatives to compare. Product choices are editorial curation
 * for this prototype (no medical claims).
 */
import type { PhotoKey } from './photos';
import { productById } from './products';
import type { Product } from './types';

export type NeedStep = { label: string; why: string; productIds: string[] };

export type Need = {
  id: string;
  title: string;
  tagline: string;
  photo: PhotoKey;
  intro: string;
  steps: NeedStep[];
  tip: string;
  storyId?: string;
};

export const needs: Need[] = [
  {
    id: 'dry',
    title: '換季乾癢',
    tagline: '把水分留住',
    photo: 'campaignSunlight',
    intro: '天氣一冷，肌膚容易緊繃脫屑。由清到潤、由薄到厚，照順序擦，比多擦更重要。',
    steps: [
      { label: '溫和清潔', why: '洗後不緊繃，才留得住水分', productIds: ['cetaphil-daily-cleanser', 'neutrogena-hydroboost-cleanser'] },
      { label: '補水保濕', why: '趁肌膚微濕時擦上', productIds: ['cerave-daily-lotion', 'cetaphil-moisturising-cream'] },
      { label: '鎖水修護', why: '乾燥部位睡前再加強', productIds: ['cerave-moisturizing-cream', 'nivea-creme'] },
    ],
    tip: '嘴唇也會乾：隨身放一支護唇膏。',
    storyId: 'winter-moisture',
  },
  {
    id: 'acne',
    title: '痘痘粉刺',
    tagline: '清爽，但不過度清潔',
    photo: 'freshMirrorCleanse',
    intro: '出油與悶熱讓毛孔容易阻塞。重點是溫和清潔、調理，再補上清爽的保濕。',
    steps: [
      { label: '淨膚清潔', why: '早晚各一次就好', productIds: ['lrp-effaclar-gel', 'avene-cleanance-gel'] },
      { label: '調理毛孔', why: '局部或全臉薄擦', productIds: ['bioderma-sebium-pore'] },
      { label: '清爽保濕', why: '油肌也需要保濕', productIds: ['cerave-daily-lotion'] },
    ],
    tip: '新產品先小範圍試用，觀察幾天再全臉使用。',
  },
  {
    id: 'sensitive',
    title: '敏感泛紅',
    tagline: '越簡單越好',
    photo: 'portraitSereneHand',
    intro: '肌膚不穩定的時候，保養做減法：溫和卸洗、單純保濕，給肌膚時間。',
    steps: [
      { label: '溫和卸妝', why: '用化妝棉輕敷，不來回摩擦', productIds: ['bioderma-sensibio-h2o', 'vichy-micellar'] },
      { label: '溫和清潔', why: '水溫接近體溫', productIds: ['cetaphil-daily-cleanser'] },
      { label: '修護保濕', why: '成分單純的乳霜', productIds: ['cetaphil-moisturising-cream', 'cerave-moisturizing-cream'] },
    ],
    tip: '持續不適請諮詢藥師或皮膚科醫師。',
  },
  {
    id: 'base',
    title: '日常底妝',
    tagline: '五分鐘出門妝',
    photo: 'mkCampaignCoral',
    intro: '一瓶粉底、一支遮瑕、一點唇色。少量多次，需要的地方再疊加。',
    steps: [
      { label: '底妝', why: '由臉中央往外推開', productIds: ['maybelline-fitme-matte'] },
      { label: '遮瑕', why: '點在需要的地方，輕拍開', productIds: ['maybelline-fitme-concealer', 'maybelline-eraser'] },
      { label: '唇與眼', why: '一抹氣色就完成', productIds: ['maybelline-matte-ink', 'maybelline-lifter-gloss', 'maybelline-falsies'] },
    ],
    tip: '色號不確定？到門市請美容顧問協助試色。',
    storyId: 'base-makeup',
  },
  {
    id: 'body',
    title: '身體乾燥',
    tagline: '洗完澡的三分鐘',
    photo: 'ritualRobeLight',
    intro: '小腿、手肘最容易乾。沐浴後趁肌膚微濕擦上身體乳，效果最好。',
    steps: [
      { label: '溫和沐浴', why: '水別太燙', productIds: ['dove-body-wash', 'dove-exfoliating-bar'] },
      { label: '全身保濕', why: '浴後三分鐘內擦上', productIds: ['vaseline-advanced-repair', 'vaseline-essential-healing', 'nivea-creme'] },
      { label: '局部加強', why: '手肘、膝蓋、腳跟', productIds: ['dove-nourishing-cream'] },
    ],
    tip: '護手霜放在包包和床頭，想到就擦。',
  },
  {
    id: 'hair',
    title: '頭皮髮絲',
    tagline: '從頭皮開始',
    photo: 'portraitBraids',
    intro: '洗髮精洗的是頭皮，護髮顧的是髮尾。分開照顧，頭髮更好整理。',
    steps: [
      { label: '洗髮', why: '指腹按摩頭皮，不用指甲抓', productIds: ['hs-classic-2in1', 'loreal-hyaluron-shampoo', 'pantene-classic-clean'] },
      { label: '護髮', why: '只擦髮中到髮尾', productIds: ['loreal-extraordinary-oil'] },
    ],
    tip: '吹風機先吹頭皮，再順著髮流吹髮尾。',
  },
  {
    id: 'oral',
    title: '口腔清新',
    tagline: '每天兩次的小習慣',
    photo: 'friendsSelfie',
    intro: '刷牙之外加上漱口，清新感更持久。牙齒敏感可以選抗敏配方。',
    steps: [
      { label: '刷牙', why: '每次兩分鐘', productIds: ['colgate-max-white', 'sensodyne-extra-fresh'] },
      { label: '漱口', why: '刷牙後使用', productIds: ['listerine-teeth-gum', 'listerine-total-care'] },
    ],
    tip: '隨身瓶漱口水適合外出與旅行。',
  },
  {
    id: 'men',
    title: '男士清爽',
    tagline: '簡單兩步驟',
    photo: 'menCream',
    intro: '不必複雜：保濕一步、清爽一步，整天舒服。',
    steps: [
      { label: '保濕', why: '洗臉後擦上', productIds: ['nivea-men-creme'] },
      { label: '止汗爽身', why: '出門前使用', productIds: ['nivea-men-bw-rollon', 'dove-men-extra-fresh'] },
    ],
    tip: '運動後記得補擦。',
  },
];

export const needById = (id: string) => needs.find((n) => n.id === id);

export const needProducts = (n: Need): Product[] => [...new Set(n.steps.flatMap((s) => s.productIds))].map(productById).filter((p): p is Product => !!p);

/** The concern a product belongs to (first match) — used for "屬於這個課題" links. */
export const needOfProduct = (productId: string) => needs.find((n) => n.steps.some((s) => s.productIds.includes(productId)));
