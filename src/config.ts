// Store and pricing settings for the University Pass (one-off unlock).

export const PASS_NAME = "University Pass";
export const PRICE_LABEL = "£3.99";

/**
 * Where "Unlock" sends buyers: a Stripe Payment Link, Gumroad, Ko-fi or itch.io page that
 * delivers an unlock code after payment. Leave empty until the store is set up; the paywall
 * then offers code redemption only.
 * Google Play builds must use Play Billing instead of an external link (Play policy).
 */
export const CHECKOUT_URL = "";
