import type { PhotoKey } from '@/data/photos';
import type { Brand, CategoryId } from '@/data/types';

/**
 * Art direction for the browse area: one photograph per department, and a photograph
 * for brands that ship without a lifestyle cover.
 */
export const DEPT_PHOTO: Record<CategoryId, PhotoKey> = {
  skincare: 'campaignLeaf',
  makeup: 'mkCampaignCoral',
  body: 'ritualRobeLight',
  hair: 'portraitBraids',
  oral: 'freshBrushSmile',
  men: 'menCream',
};

/** Photograph for 全部商品 and other scopes without a department. */
export const ALL_PHOTO: PhotoKey = 'skLinenBottles';

const BRAND_FALLBACK: Record<string, PhotoKey> = {
  neutrogena: 'freshMirrorCleanse',
  'head-shoulders': 'portraitPetals',
  listerine: 'friendsSelfie',
  colgate: 'freshBrushSmile',
  sensodyne: 'botLeafTray',
};

/** Every brand gets a photograph — its own cover, or a quiet lifestyle fallback. */
export const brandPhoto = (b: Brand): PhotoKey => b.cover ?? BRAND_FALLBACK[b.id] ?? 'texCreamWaves';

/** Two-digit editorial index: 1 → "01". */
export const pad2 = (n: number) => String(n).padStart(2, '0');
