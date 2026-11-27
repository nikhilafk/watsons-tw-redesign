import type { PhotoKey } from './photos';
import type { ProductImageKey } from './productImages';

/** 商品分類 — mirrors the Watsons Taiwan app's top-level departments. */
export type CategoryId = 'skincare' | 'makeup' | 'body' | 'hair' | 'oral' | 'men';

/**
 * Promotion mechanics used by Watsons Taiwan.
 * bogo 買1送1 · second50 第2件5折 · online 網路限定 · new 新品 · express 閃電送 1 小時 ·
 * points 寵i點數加碼 · gift 滿額贈
 */
export type Promo = 'bogo' | 'second50' | 'online' | 'new' | 'express' | 'points' | 'gift';

export type Shade = { id: string; name: string; hex: string };
export type SizeOption = { id: string; label: string; price: number; compareAt?: number };

export type SkinType = 'dry' | 'oily' | 'combination' | 'sensitive' | 'normal';
export type Concern = 'hydration' | 'acne' | 'brightening' | 'sensitive' | 'sun' | 'aging';

export type Brand = {
  id: string;
  /** Display name as used by Watsons Taiwan, e.g. "CeraVe 適樂膚". */
  name: string;
  /** Latin name only, e.g. "CeraVe". */
  nameEn: string;
  /** One-line Traditional Chinese positioning. */
  tagline: string;
  /** Brand accent colour for brand-zone compositions. */
  accent: string;
  /** Optional lifestyle photograph for the brand zone. */
  cover?: PhotoKey;
  origin?: string; // e.g. 法國, 美國, 日本
};

export type Product = {
  id: string;
  brandId: string;
  /** Full Watsons-style product name, e.g. "適樂膚 長效潤澤修護霜". */
  name: string;
  category: CategoryId;
  subcategory: string; // e.g. 乳液/乳霜, 洗面乳, 防曬, 粉底, 唇彩, 洗髮精 …
  sizes: SizeOption[]; // first = default
  shades?: Shade[];
  /** Main packshot (real product photo, background removed / on white). */
  image: ProductImageKey;
  /** Extra real product views; may include lifestyle PhotoKeys. */
  gallery: (ProductImageKey | PhotoKey)[];
  /** Short selling points shown as chips — only facts printed on the real pack. */
  highlights: string[];
  description: string;
  howToUse: string[];
  /** Key ingredients as printed on pack. */
  keyIngredients: string[];
  skinTypes?: SkinType[];
  concerns?: Concern[];
  promos: Promo[];
  /** Product ids that pair well (same routine). */
  pairsWith: string[];
  /** Background tint for product stages (light, from the pack colour). */
  tint: string;
  /** Open Beauty Facts barcode the photo came from (for credits). */
  sourceCode: string;
};

export type Collection = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  cover: PhotoKey;
  accent: string;
  productIds: string[];
};

/** 優惠活動 */
export type Campaign = {
  id: string;
  title: string; // e.g. 冬季保濕季
  kicker: string; // e.g. 全館指定品
  headline: string; // e.g. 第2件5折
  period: string; // e.g. 11/20–12/10
  description: string;
  rules: string[];
  cover: PhotoKey;
  accent: string;
  productIds: string[];
  /** Optional coupon code tied to the campaign. */
  code?: string;
};

export type Coupon = {
  code: string;
  title: string;
  minSpend: number;
  discount: number;
  note: string;
  expires: string;
  expressOnly?: boolean;
  /** Only for signed-in 寵i members. */
  memberOnly?: boolean;
};

export type DeliveryMethod = 'express' | 'pickup' | 'home';

export type Store = {
  id: string;
  name: string;
  district: string;
  hours: string;
  services: string[];
  expressReady: boolean;
};

export type Story = {
  id: string;
  title: string;
  dek: string;
  cover: PhotoKey;
  readMinutes: number;
  body: { heading?: string; text: string; image?: PhotoKey }[];
  productIds: string[];
};
