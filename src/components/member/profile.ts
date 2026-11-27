import { concernLabel, skinTypeLabel } from '@/data/catalog';
import type { PhotoKey } from '@/data/photos';
import type { Concern, SkinType } from '@/data/types';
import type { BeautyProfile } from '@/store/store';

export type Undertone = NonNullable<BeautyProfile['undertone']>;

/**
 * Vocabulary shared by the 美肌檔案 quiz, its results and the pass summary.
 * Every option is pictured with photography from the library, cropped by the window.
 */
export const skinTypes: { id: SkinType; note: string; photo: PhotoKey }[] = [
  { id: 'dry', note: '洗臉後緊繃，換季容易脫屑', photo: 'campaignSunlight' },
  { id: 'oily', note: '全臉易出油，午後泛油光', photo: 'portraitStudio' },
  { id: 'combination', note: 'T 字出油、兩頰偏乾', photo: 'portraitProfileSoft' },
  { id: 'sensitive', note: '容易泛紅、刺癢或不適', photo: 'portraitPetals' },
  { id: 'normal', note: '水油平衡，狀態穩定', photo: 'portraitProfileBeige' },
];

export const concerns: { id: Concern; note: string; photo: PhotoKey }[] = [
  { id: 'hydration', note: '緊繃、乾燥脫屑', photo: 'texCreamSwoosh' },
  { id: 'acne', note: '冒痘、粉刺、毛孔', photo: 'freshMirrorCleanse' },
  { id: 'brightening', note: '膚色不均、沒精神', photo: 'ritualRobeLight' },
  { id: 'sensitive', note: '換季泛紅、刺癢', photo: 'portraitSereneHand' },
  { id: 'sun', note: '通勤、戶外防護', photo: 'ritualSunWall' },
  { id: 'aging', note: '乾紋、彈性不足', photo: 'skHandsJar' },
];

export const MAX_CONCERNS = 3;

/** Skin-tone swatches are content (like product shades), not interface colours. */
export const undertones: { id: Undertone; label: string; hint: string; swatches: [string, string, string] }[] = [
  { id: 'cool', label: '冷色調', hint: '手腕血管偏藍紫，銀飾更顯氣色', swatches: ['#F3DAD6', '#DCAA9F', '#A0675B'] },
  { id: 'neutral', label: '中性色調', hint: '血管藍綠參半，金銀飾都適合', swatches: ['#F1DBC6', '#D7AE8D', '#9A6A4D'] },
  { id: 'warm', label: '暖色調', hint: '手腕血管偏綠，金飾更顯氣色', swatches: ['#F2D7B3', '#D9A771', '#9C6B3C'] },
];

export const undertoneLabel = (u?: Undertone) => undertones.find((x) => x.id === u)?.label;

/** "混合肌・保濕・暗沉・暖色調" */
export const profileSummary = (p: BeautyProfile) =>
  [p.skinType ? skinTypeLabel[p.skinType] : undefined, p.concerns.length ? p.concerns.map((c) => concernLabel[c]).join('・') : undefined, undertoneLabel(p.undertone)]
    .filter(Boolean)
    .join('・');
