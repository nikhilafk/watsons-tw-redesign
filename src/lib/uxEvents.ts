import { Platform } from 'react-native';

/**
 * Usability-test hook. When this prototype runs inside the project's testing kit (an iframe on the
 * same site), it tells the kit what just happened so the researcher's timer can suggest a stop time.
 * It only ever posts event names and catalogue ids to the embedding page: nothing personal, nothing
 * typed by the participant except the search keyword, and nothing at all when the app runs on its own.
 *
 * Message shape, shared with the old-version prototype:
 *   { type: 'ux-event', version: 'new', event, ...detail, t: <epoch ms> }
 */
export type UxEventName = 'ready' | 'screen' | 'search' | 'product-view' | 'cart-add' | 'order-placed' | 'store-view' | 'coupon' | 'sign-in';

export function emitUx(event: UxEventName, detail: Record<string, string | number | boolean | string[] | null> = {}) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    if (!window.parent || window.parent === window) return;
    window.parent.postMessage({ type: 'ux-event', version: 'new', event, ...detail, t: Date.now() }, '*');
  } catch {
    // The kit is optional; never let reporting break the prototype.
  }
}

/** Maps store actions onto test events. Kept here so the store itself stays free of test concerns. */
export function reportAction(action: { type: string } & Record<string, unknown>) {
  switch (action.type) {
    case 'recent/push':
      return emitUx('product-view', { productId: String(action.productId) });
    case 'bag/add':
      return emitUx('cart-add', { productId: String(action.productId), qty: Number(action.qty ?? 1) });
    case 'order/place': {
      const order = action.order as { id: string; total: number; couponCode?: string; delivery: string; lines: { productId: string; qty: number }[] };
      return emitUx('order-placed', {
        orderId: order.id,
        total: order.total,
        coupon: order.couponCode ?? null,
        delivery: order.delivery,
        productIds: order.lines.map((l) => l.productId),
        itemCount: order.lines.reduce((n, l) => n + l.qty, 0),
      });
    }
    case 'pickup/set':
      return emitUx('store-view', { storeId: String(action.storeId) });
    case 'search/remember':
      return emitUx('search', { query: String(action.q) });
    case 'coupon/apply':
      return emitUx('coupon', { code: action.code ? String(action.code) : null });
    case 'member/signIn':
      return emitUx('sign-in');
    default:
      return;
  }
}
