export type CupSize = {
  id: string;
  label: string;
  oz?: string;
  deduction: number;    // KHR cheaper than default size (0 = default/no deduction)
  ingId: number | null;
  isDefault: boolean;
};

export type BrewType = "hot" | "cold" | "any";

export type CupOption = {
  id: string;
  label: string;
  icon: string;
  description: string;
  discount: number;        // flat discount per drink (e.g. own-cup discount)
  ingId: number | null;    // ingredient to deduct (for cups without sizes)
  brewType: BrewType;
  hotSizes?: CupSize[];    // paper cup: sizes when order is hot brew
  coldSizes?: CupSize[];   // paper cup: sizes when order is cold/iced
  sizes?: CupSize[];       // plastic cup: sizes (always shown for cold)
};

/** Ingredient IDs from mock.ts */
const ING = {
  paperMedium: 10, // Paper Cups (Medium) — 8oz hot-small / 12oz cold-medium
  paperLarge:  11, // Paper Cups (Large)  — 12oz hot-medium / 22oz cold-large
  plastic:     15, // Plastic Cups
} as const;

export const DEFAULT_CUP_OPTIONS: CupOption[] = [
  {
    id: "none",
    label: "—",
    icon: "🚫",
    description: "Not selected yet",
    discount: 0,
    ingId: null,
    brewType: "any",
  },
  {
    id: "paper",
    label: "Paper",
    icon: "☕",
    description: "Paper cup (default)",
    discount: 0,
    ingId: null,
    brewType: "any",
    hotSizes: [
      { id: "medium", label: "Medium", oz: "12oz", deduction: 0,    ingId: ING.paperLarge,  isDefault: true  },
      { id: "small",  label: "Small",  oz: "8oz",  deduction: 1000, ingId: ING.paperMedium, isDefault: false },
    ],
    coldSizes: [
      { id: "large",  label: "Large",  oz: "22oz", deduction: 0,    ingId: ING.paperLarge,  isDefault: true  },
      { id: "medium", label: "Medium", oz: "12oz", deduction: 1000, ingId: ING.paperMedium, isDefault: false },
    ],
  },
  {
    id: "plastic",
    label: "Plastic",
    icon: "🥤",
    description: "Plastic cup — cold & iced drinks only",
    discount: 0,
    ingId: null,
    brewType: "cold",
    sizes: [
      { id: "large",  label: "Large",  oz: "22oz", deduction: 0,   ingId: ING.plastic, isDefault: true  },
      { id: "medium", label: "Medium", oz: "16oz", deduction: 500, ingId: ING.plastic, isDefault: false },
    ],
  },
  {
    id: "ceramic",
    label: "Ceramic",
    icon: "🏺",
    description: "Ceramic cup — hot drinks (dine-in)",
    discount: 200,
    ingId: null,
    brewType: "hot",
  },
  {
    id: "own",
    label: "Own Cup",
    icon: "🫙",
    description: "Customer brings their own cup",
    discount: 500,
    ingId: null,
    brewType: "any",
  },
];

export const NO_CUP = DEFAULT_CUP_OPTIONS[0];
export const CUP_LS_KEY = "brewdesk-cups";

export function loadCupOptions(stored: CupOption[]): CupOption[] {
  return DEFAULT_CUP_OPTIONS.map(def => {
    const match = stored.find(s => s.id === def.id);
    return match ? { ...def, discount: match.discount } : def;
  });
}

export type BrewDetection = "hot" | "cold" | "mixed" | "none";

/** Determine if the current cart is hot, cold, mixed, or empty */
export function detectBrewType(
  cart: { id: number }[],
  products: { id: number; name: string; category: string }[],
): BrewDetection {
  if (cart.length === 0) return "none";
  const isCold = (p: { name: string; category: string }) =>
    p.category === "Smoothies" || /cold|iced/i.test(p.name);
  const prods = cart
    .map(c => products.find(p => p.id === c.id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  if (prods.length === 0) return "none";
  const anyCold = prods.some(isCold);
  const anyHot  = prods.some(p => !isCold(p));
  if (anyCold && anyHot)  return "mixed";
  if (anyCold)            return "cold";
  return "hot";
}

/** Get the sizes to show for a cup given brew type */
export function getActiveSizes(cup: CupOption | null, brew: BrewDetection): CupSize[] {
  if (!cup) return [];
  if (cup.sizes) return cup.sizes;
  if (brew === "hot")              return cup.hotSizes  ?? [];
  if (brew === "cold")             return cup.coldSizes ?? [];
  if (brew === "mixed") {
    // Show cold sizes (larger) as the safer default for mixed orders
    return cup.coldSizes ?? cup.hotSizes ?? [];
  }
  return [];
}
