/*
 * Empty-state & campaign illustrations from unDraw (https://undraw.co, unDraw licence:
 * free for commercial/non-commercial use, no attribution required), recoloured to
 * Watsons teal #00A0A0 with a #E42313 / soft-coral accent. Transparent PNG, 900px wide.
 */
export const illustrations = {
  emptyCart: require('@/assets/illustrations/empty-cart.png'),
  emptyFavorites: require('@/assets/illustrations/empty-favorites.png'),
  noResults: require('@/assets/illustrations/no-results.png'),
  orderSuccess: require('@/assets/illustrations/order-success.png'),
  express: require('@/assets/illustrations/express.png'),
  delivered: require('@/assets/illustrations/delivered.png'),
  gifts: require('@/assets/illustrations/gifts.png'),
  selfCare: require('@/assets/illustrations/self-care.png'),
  coupons: require('@/assets/illustrations/coupons.png'),
  shopping: require('@/assets/illustrations/shopping.png'),
} as const;

export type IllustrationKey = keyof typeof illustrations;
