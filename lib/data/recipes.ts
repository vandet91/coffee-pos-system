/**
 * Ingredient consumption per product (one serving).
 * Key = product name (must match products in brewdesk-products)
 * Value = { ingredientId: amount } — uses the same IDs as mock.ts ingredients array
 *
 * Ingredient IDs:
 *  1  Coffee Beans (Arabica) — kg
 *  2  Whole Milk              — L
 *  3  Oat Milk                — L
 *  4  Sugar (White)           — kg
 *  5  Vanilla Syrup           — bottle
 *  6  Caramel Syrup           — bottle
 *  7  Chocolate Syrup         — bottle
 *  8  Matcha Powder           — kg
 *  9  Ice                     — kg
 * 10  Paper Cups (Medium)     — pcs
 * 11  Paper Cups (Large)      — pcs
 * 12  Cup Lids                — pcs
 * 13  Whipping Cream          — L
 * 14  Cocoa Powder            — kg
 */
export const RECIPES: Record<string, Record<number, number>> = {
  // ── Coffee ─────────────────────────────────────────────────
  "Espresso":          { 1: 0.018,                          10: 1, 12: 1 },
  "Americano":         { 1: 0.018,                          10: 1, 12: 1 },
  "Latte":             { 1: 0.018, 2: 0.20,                 10: 1, 12: 1 },
  "Cappuccino":        { 1: 0.018, 2: 0.15, 13: 0.02,       10: 1, 12: 1 },
  "Flat White":        { 1: 0.018, 2: 0.18,                 10: 1, 12: 1 },
  "Mocha":             { 1: 0.018, 2: 0.18, 7: 0.03,        10: 1, 12: 1 },
  "Caramel Macchiato": { 1: 0.018, 2: 0.20, 6: 0.03, 5: 0.02, 10: 1, 12: 1 },
  "Cold Brew":         { 1: 0.025, 9: 0.10,                 11: 1, 12: 1 },

  // ── Tea ────────────────────────────────────────────────────
  "Milk Tea":          { 2: 0.10, 4: 0.02,                  11: 1, 12: 1 },
  "Matcha Latte":      { 8: 0.005, 2: 0.20,                 10: 1, 12: 1 },
  "Jasmine Tea":       {                                     10: 1, 12: 1 },
  "Oolong Tea":        {                                     10: 1, 12: 1 },

  // ── Smoothies ──────────────────────────────────────────────
  "Mango Smoothie":    { 2: 0.15, 4: 0.01,                  11: 1, 12: 1 },
  "Berry Blast":       { 2: 0.15,                            11: 1, 12: 1 },
  "Green Detox":       { 2: 0.10,                            11: 1, 12: 1 },

  // ── Desserts ───────────────────────────────────────────────
  "Chocolate Brownie": { 14: 0.05, 7: 0.02 },
  "Cheesecake Slice":  { 13: 0.05 },

  // ── Snacks ─────────────────────────────────────────────────
  "Croissant":         {},
  "Banana Bread":      {},
};
