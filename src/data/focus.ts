import type { PhotoKey } from './photos';

/**
 * Horizontal focal point (0 = left edge, 1 = right edge) for landscape photographs,
 * so portrait product stages keep the packaging in frame when cropped.
 */
export const focusX: Partial<Record<PhotoKey, number>> = {
  skDropperTray: 0.82,
  frSprayBox: 0.36,
  frHand: 0.62,
  botLavender: 0.58,
  mkCompactFlat: 0.56,
  mkFlatlayBeige: 0.58,
  mkFoundationStand: 0.47,
  mkPowdersSpoon: 0.56,
  skLinenBottles: 0.56,
  skPinkJar: 0.45,
  frPlate: 0.3,
  frWhite: 0.55,
  skTubesFabric: 0.45,
  texArmSwatches: 0.32,
  portraitProfileAmber: 0.8,
  portraitPetals: 0.4,
  mkBrushSunlight: 0.56,
};
