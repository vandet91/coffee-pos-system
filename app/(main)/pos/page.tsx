"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { products as MOCK_PRODUCTS, categories, customers as MOCK_CUSTOMERS, ingredients as MOCK_INGREDIENTS } from "@/lib/data/mock";
import { RECIPES } from "@/lib/data/recipes";
import { DEFAULT_CUP_OPTIONS, CUP_LS_KEY, loadCupOptions, getActiveSizes, type CupOption, type BrewDetection } from "@/lib/data/cupSettings";
import { formatKHR } from "@/lib/utils";
import { lsGet, lsSet } from "@/lib/storage";
import { getUsdRate } from "@/lib/utils";

type Product = typeof MOCK_PRODUCTS[0];
type CartItem = { id: number; name: string; price: number; qty: number; image: string; cupId: string | null; sizeId: string | null };
type Customer = { id: number; name: string; phone: string; points: number; tier: string; visits: number; totalSpent: number; lastVisit: string; favoriteItem: string; email: string };
type SaleRecord = {
  id: number; orderNo: number; items: CartItem[];
  subtotal: number; discount: number; discountAmt: number;
  taxRate: number; tax: number; total: number;
  payment: "Cash" | "QR" | "Card"; tableNo: string; note: string; timestamp: string;
  customerId?: number; customerName?: string; pointsEarned?: number;
};

function isImg(s: string) {
  return s.startsWith("data:") || s.startsWith("http") || s.startsWith("/");
}

function ProductImg({ src, size = 48, radius = 12 }: { src: string; size?: number; radius?: number }) {
  if (isImg(src)) {
    return <img src={src} alt="" style={{ width: size, height: size, objectFit: "cover", borderRadius: radius, display: "block" }} />;
  }
  return <span style={{ fontSize: size * 0.55, lineHeight: 1 }}>{src}</span>;
}

export default function POSPage() {
  const router = useRouter();
  const [selectedCat, setSelectedCat] = useState("All");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [tableNo, setTableNo] = useState("Takeaway");
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<"Cash" | "QR" | "Card">("Cash");
  const [showPayment, setShowPayment] = useState(false);
  const [orderDone, setOrderDone] = useState(false);
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [taxRate, setTaxRate] = useState(10);
  const [roundTotal, setRoundTotal] = useState(false);
  const [usdRate, setUsdRate] = useState(4100);
  const [orderNo, setOrderNo] = useState(1043);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [cupOptions, setCupOptions] = useState<CupOption[]>(DEFAULT_CUP_OPTIONS);
  const [mode, setMode] = useState<"normal" | "advanced">("normal");
  const [isVip, setIsVip] = useState(false);
  const [isTakeaway, setIsTakeaway] = useState(false);
  const [vipDiscountKHR, setVipDiscountKHR] = useState(1000);
  const [takeawayDiscountKHR, setTakeawayDiscountKHR] = useState(500);
  const [isOwnCup, setIsOwnCup] = useState(false);
  const [posView, setPosView] = useState<"products" | "cart">("products");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    function load() {
      setMode(lsGet<"normal" | "advanced">("brewdesk-mode", "normal"));
      const savedCups = loadCupOptions(lsGet<CupOption[]>(CUP_LS_KEY, DEFAULT_CUP_OPTIONS));
      setCupOptions(savedCups);
    }
    setProducts(lsGet<Product[]>("brewdesk-products", MOCK_PRODUCTS));
    const shop = lsGet<{ taxRate?: string | number; usdRate?: string | number }>("brewdesk-shop", {});
    const parsedTax = parseFloat(String(shop.taxRate));
    setTaxRate(isNaN(parsedTax) ? 10 : parsedTax);
    const pos = lsGet<{ defaultPayment?: "Cash" | "QR" | "Card"; roundTotal?: boolean; vipDiscountKHR?: number; takeawayDiscountKHR?: number }>("brewdesk-pos", {});
    setRoundTotal(pos.roundTotal ?? false);
    if (pos.defaultPayment) setPayment(pos.defaultPayment);
    setVipDiscountKHR(pos.vipDiscountKHR ?? 1000);
    setTakeawayDiscountKHR(pos.takeawayDiscountKHR ?? 500);
    setUsdRate(getUsdRate());
    setOrderNo(lsGet<number>("brewdesk-order-counter", 1042) + 1);
    setCustomers(lsGet<Customer[]>("brewdesk-customers", MOCK_CUSTOMERS as Customer[]));
    load();
    setReady(true);
    window.addEventListener("brewdesk-mode-change", load);
    return () => window.removeEventListener("brewdesk-mode-change", load);
  }, []);

  function productBrewType(productId: number): BrewDetection {
    const p = products.find(pr => pr.id === productId);
    if (!p) return "hot";
    return p.category === "Smoothies" || /cold|iced/i.test(p.name) ? "cold" : "hot";
  }

  const filtered = products.filter((p) => {
    const matchCat = selectedCat === "All" || p.category === selectedCat;
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  function addToCart(p: Product) {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === p.id);
      if (existing) return prev.map((c) => c.id === p.id ? { ...c, qty: c.qty + 1 } : c);

      let cupId: string | null = null;
      let sizeId: string | null = null;

      // In Advanced mode: default cup comes from recipe; Normal mode: no default cup
      if (lsGet<"normal" | "advanced">("brewdesk-mode", "normal") === "advanced") {
        const savedRecipes = lsGet<Record<string, Record<number, number>>>("brewdesk-recipes", RECIPES);
        const recipe: Record<number, number> = savedRecipes[p.name] ?? RECIPES[p.name] ?? {};
        const isCold = p.category === "Smoothies" || /cold|iced/i.test(p.name);
        if (15 in recipe) {
          const plastic = cupOptions.find(c => c.id === "plastic");
          if (plastic?.sizes) { cupId = "plastic"; sizeId = plastic.sizes.find(s => s.isDefault)?.id ?? null; }
        } else if (10 in recipe || 11 in recipe) {
          const paper = cupOptions.find(c => c.id === "paper");
          if (paper) {
            cupId = "paper";
            const sizes = isCold ? (paper.coldSizes ?? []) : (paper.hotSizes ?? []);
            const recipeIngId = 11 in recipe ? 11 : 10;
            sizeId = sizes.find(s => s.ingId === recipeIngId)?.id ?? sizes.find(s => s.isDefault)?.id ?? null;
          }
        }
      }

      return [...prev, { id: p.id, name: p.name, price: p.price, qty: 1, image: p.image, cupId, sizeId }];
    });
    // Auto-switch to cart view on mobile after first add
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setPosView("cart");
    }
  }

  function updateQty(id: number, delta: number) {
    setCart((prev) =>
      prev.map((c) => c.id === id ? { ...c, qty: c.qty + delta } : c).filter((c) => c.qty > 0)
    );
  }

  function setItemCup(id: number, cupId: string | null, sizeId: string | null) {
    setCart(prev => prev.map(c => c.id === id ? { ...c, cupId, sizeId } : c));
  }

  function setItemSize(id: number, sizeId: string | null) {
    setCart(prev => prev.map(c => c.id === id ? { ...c, sizeId } : c));
  }

  const toUSD = (khr: number) => `$${(khr / usdRate).toFixed(2)}`;

  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const totalQty = cart.reduce((s, c) => s + c.qty, 0);

  const cupDiscountAmt = cart.reduce((sum, item) => {
    const cup = cupOptions.find(c => c.id === item.cupId);
    return sum + (cup?.discount ?? 0) * item.qty;
  }, 0);

  const sizeDeductionAmt = cart.reduce((sum, item) => {
    const cup = cupOptions.find(c => c.id === item.cupId);
    const brew = productBrewType(item.id);
    const sizes = getActiveSizes(cup ?? null, brew);
    const size = sizes.find(s => s.id === item.sizeId);
    return sum + (size?.deduction ?? 0) * item.qty;
  }, 0);

  const ownCupOption = cupOptions.find(c => c.id === "own");
  const normalOwnCupDisc = (mode === "normal" && isOwnCup) ? ((ownCupOption?.discount ?? 0) * totalQty) : 0;
  const effectiveCupDisc = mode === "normal" ? normalOwnCupDisc : (cupDiscountAmt + sizeDeductionAmt);

  const discountAmt      = Math.round(subtotal * (discount / 100));
  const vipDiscountAmt   = isVip      ? vipDiscountKHR      : 0;
  const takeawayDiscAmt  = isTakeaway ? takeawayDiscountKHR : 0;
  const taxBase = subtotal - discountAmt - effectiveCupDisc - vipDiscountAmt - takeawayDiscAmt;
  const tax = Math.round(taxBase * (taxRate / 100));
  const rawTotal = taxBase + tax;
  const total = roundTotal ? Math.round(rawTotal / 100) * 100 : rawTotal;

  function placeOrder() {
    const pointsEarned = selectedCustomer ? Math.floor(total / 1000) : 0;

    const cupSummary = cart.map(item => {
      const cup = item.cupId ? cupOptions.find(c => c.id === item.cupId) : null;
      if (!cup) return null;
      const brew = productBrewType(item.id);
      const sizes = getActiveSizes(cup, brew);
      const size = item.sizeId ? sizes.find(s => s.id === item.sizeId) : null;
      return `${item.name}: ${cup.label}${size ? ` ${size.label}(${size.oz})` : ""}`;
    }).filter(Boolean).join(" | ") || "None";

    const record: SaleRecord = {
      id: Date.now(),
      orderNo,
      items: [...cart],
      subtotal, discount, discountAmt,
      taxRate, tax, total,
      payment, tableNo, note,
      timestamp: new Date().toISOString(),
      ...(selectedCustomer ? {
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.name,
        pointsEarned,
      } : {}),
      cupType: cupSummary,
      cupDiscount: cupDiscountAmt + sizeDeductionAmt,
      vipDiscount: vipDiscountAmt,
      takeawayDiscount: takeawayDiscAmt,
      isVip,
      isTakeaway,
    } as SaleRecord & { cupType: string; cupDiscount: number; vipDiscount: number; takeawayDiscount: number; isVip: boolean; isTakeaway: boolean };
    lsSet("brewdesk-sales", [record, ...lsGet<SaleRecord[]>("brewdesk-sales", [])]);
    const nextNo = orderNo + 1;
    lsSet("brewdesk-order-counter", nextNo);

    const updatedProducts = products.map(prod => {
      const soldItem = cart.find(c => c.id === prod.id);
      return soldItem ? { ...prod, stock: Math.max(0, prod.stock - soldItem.qty) } : prod;
    });
    lsSet("brewdesk-products", updatedProducts);
    setProducts(updatedProducts);

    // Only deduct ingredients and cups in Advanced mode
    if (lsGet<"normal" | "advanced">("brewdesk-mode", "normal") === "advanced") {
      const CUP_ING_IDS = new Set([10, 11]);
      const savedRecipes = lsGet<Record<string, Record<number, number>>>("brewdesk-recipes", RECIPES);
      const ingOverrides = lsGet<Record<number, number>>("brewdesk-inventory", {});
      const newIngOverrides = { ...ingOverrides };
      cart.forEach(item => {
        const recipe = savedRecipes[item.name] ?? RECIPES[item.name];
        if (!recipe) return;
        Object.entries(recipe).forEach(([ingIdStr, amtPerUnit]) => {
          const ingId = parseInt(ingIdStr);
          if (CUP_ING_IDS.has(ingId)) return;
          const mockIng = MOCK_INGREDIENTS.find(i => i.id === ingId);
          if (!mockIng) return;
          const currentStock = ingId in newIngOverrides ? newIngOverrides[ingId] : mockIng.stock;
          newIngOverrides[ingId] = Math.max(0, Math.round((currentStock - amtPerUnit * item.qty) * 1e6) / 1e6);
        });
      });
      cart.forEach(item => {
        if (!item.cupId) return;
        const cup = cupOptions.find(c => c.id === item.cupId);
        if (!cup) return;
        const brew = productBrewType(item.id);
        const sizes = getActiveSizes(cup, brew);
        const size = item.sizeId ? sizes.find(s => s.id === item.sizeId) : null;
        const cupIngId = size?.ingId ?? cup.ingId;
        if (cupIngId === null) return;
        const cupIng = MOCK_INGREDIENTS.find(i => i.id === cupIngId);
        if (!cupIng) return;
        const currentStock = cupIngId in newIngOverrides ? newIngOverrides[cupIngId] : cupIng.stock;
        newIngOverrides[cupIngId] = Math.max(0, currentStock - item.qty);
      });
      lsSet("brewdesk-inventory", newIngOverrides);
    }

    if (selectedCustomer) {
      const mostBought = [...cart].sort((a, b) => b.qty - a.qty)[0]?.name ?? selectedCustomer.favoriteItem;
      const newPts = selectedCustomer.points + pointsEarned;
      const newTier = newPts >= 2000 ? "Platinum" : newPts >= 1000 ? "Gold" : newPts >= 500 ? "Silver" : "Bronze";
      const updatedCustomers = customers.map(c =>
        c.id === selectedCustomer.id
          ? { ...c, points: newPts, tier: newTier, visits: c.visits + 1, totalSpent: c.totalSpent + total,
              lastVisit: new Date().toISOString().slice(0, 10), favoriteItem: mostBought }
          : c
      );
      lsSet("brewdesk-customers", updatedCustomers);
      setCustomers(updatedCustomers);
    }

    setOrderDone(true);
    setTimeout(() => {
      setCart([]);
      setDiscount(0);
      setNote("");
      setShowPayment(false);
      setOrderDone(false);
      setOrderNo(nextNo);
      setSelectedCustomer(null);
      setCustomerSearch("");
      setIsVip(false);
      setIsTakeaway(false);
      setIsOwnCup(false);
      setPosView("products");
    }, 2000);
  }

  return (
    <div className="flex flex-col lg:flex-row lg:h-screen lg:overflow-hidden" style={{ background: "#FAF3EC" }}>

      {/* Mobile: Products / Cart tab switcher */}
      <div className="lg:hidden flex gap-2 px-4 py-3 sticky top-0 z-10"
        style={{ background: "#FAF3EC", borderBottom: "1px solid rgba(200,150,90,0.15)" }}>
        <button
          onClick={() => setPosView("products")}
          className="flex-1 py-3 rounded-2xl text-sm font-bold transition-all"
          style={posView === "products"
            ? { background: "#2C1810", color: "#F5E6D3", boxShadow: "0 2px 10px rgba(44,24,16,0.25)" }
            : { background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>
          🛍️ Products
        </button>
        <button
          onClick={() => setPosView("cart")}
          className="relative flex-1 py-3 rounded-2xl text-sm font-bold transition-all"
          style={posView === "cart"
            ? { background: "#2C1810", color: "#F5E6D3", boxShadow: "0 2px 10px rgba(44,24,16,0.25)" }
            : { background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>
          🛒 Cart
          {totalQty > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full text-xs font-bold flex items-center justify-center"
              style={{ background: "#C8965A", color: "#FAF3EC" }}>{totalQty}</span>
          )}
        </button>
      </div>

      {/* Left: product grid */}
      <div className={`${posView === "cart" ? "hidden lg:flex" : "flex"} flex-col overflow-hidden lg:flex-1`}>
        <div className="px-5 pt-5 pb-3" style={{ background: "#FAF3EC", borderBottom: "1px solid rgba(200,150,90,0.12)" }}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h1 className="text-xl font-bold" style={{ color: "#2C1810" }}>POS Terminal</h1>
              <p className="text-xs" style={{ color: "#8B5A3C" }}>Order #{orderNo} · Table: {tableNo}{ready && ` · 1 USD = ${usdRate.toLocaleString()} ៛`}</p>
            </div>
            <select
              value={tableNo}
              onChange={(e) => setTableNo(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl outline-none font-medium"
              style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.3)", color: "#2C1810" }}
            >
              <option>Takeaway</option>
              {Array.from({ length: 10 }, (_, i) => <option key={i + 1}>T{i + 1}</option>)}
            </select>
          </div>

          <div className="relative mb-3">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm">🔍</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products…"
              className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm outline-none"
              style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCat(cat)}
                className="pos-btn whitespace-nowrap px-4 py-1.5 rounded-xl text-xs font-semibold transition-all"
                style={selectedCat === cat
                  ? { background: "#2C1810", color: "#F5E6D3" }
                  : { background: "#fff", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)" }
                }
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtered.map((p) => {
              const inCart = cart.find((c) => c.id === p.id);
              const catStyle: Record<string, { bg: string; icon: string }> = {
                Coffee:    { bg: "linear-gradient(135deg,#C8965A,#7B4B2A)", icon: "rgba(255,220,160,0.25)" },
                Tea:       { bg: "linear-gradient(135deg,#56ab2f,#2d6a0a)", icon: "rgba(180,255,130,0.2)"  },
                Smoothies: { bg: "linear-gradient(135deg,#e96cba,#7b2ff7)", icon: "rgba(255,180,230,0.2)"  },
                Desserts:  { bg: "linear-gradient(135deg,#f7971e,#f44336)", icon: "rgba(255,200,120,0.2)"  },
                Snacks:    { bg: "linear-gradient(135deg,#f7b733,#fc4a1a)", icon: "rgba(255,230,130,0.2)"  },
              };
              const cs = catStyle[p.category] ?? catStyle.Coffee;
              return (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  className="pos-btn relative rounded-2xl p-3 text-left transition-all active:scale-95"
                  style={{
                    background: inCart ? "rgba(200,150,90,0.12)" : "#fff",
                    border: inCart ? "2px solid #C8965A" : "1px solid rgba(200,150,90,0.15)",
                    boxShadow: inCart ? "0 4px 12px rgba(200,150,90,0.2)" : "0 2px 8px rgba(44,24,16,0.04)",
                  }}
                >
                  {inCart && (
                    <div className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "#C8965A", color: "#FAF3EC" }}>
                      {inCart.qty}
                    </div>
                  )}
                  <div className="w-12 h-12 rounded-xl mb-2.5 flex items-center justify-center overflow-hidden"
                    style={{ background: cs.bg, boxShadow: `0 4px 10px ${cs.icon}`, flexShrink: 0 }}>
                    <ProductImg src={p.image} size={48} radius={0} />
                  </div>
                  <div className="text-xs font-bold leading-tight mb-0.5" style={{ color: "#2C1810" }}>{p.name}</div>
                  <div className="text-xs mb-1.5" style={{ color: "#8B5A3C" }}>{p.category}</div>
                  <div className="text-sm font-bold" style={{ color: "#C8965A" }}>{formatKHR(p.price)}</div>
                  <div className="text-xs" style={{ color: "#8B5A3C" }}>{toUSD(p.price)}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: cart */}
      <div className={`${posView === "products" ? "hidden lg:flex" : "flex"} flex-col w-full lg:w-72 xl:w-80`} style={{ background: "#2C1810" }}>
        <div className="px-5 py-4" style={{ borderBottom: "1px solid rgba(200,150,90,0.15)" }}>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="font-bold text-base" style={{ color: "#F5E6D3" }}>Current Order</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setCart([]); setDiscount(0); setNote(""); setIsVip(false); setIsTakeaway(false); setIsOwnCup(false); setSelectedCustomer(null); setCustomerSearch(""); setPosView("products"); }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl font-bold text-sm active:scale-95 transition-transform"
                style={{ background: "rgba(239,68,68,0.18)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.25)" }}
              >
                🗑️ Clear
              </button>
              <button
                onClick={() => { localStorage.removeItem("brewdesk-auth"); router.push("/login"); }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl font-bold text-sm active:scale-95 transition-transform"
                style={{ background: "rgba(200,150,90,0.12)", color: "rgba(200,150,90,0.8)", border: "1px solid rgba(200,150,90,0.2)" }}
              >
                ↩
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setIsVip(v => !v)}
              className="flex-1 py-2 rounded-xl text-xs font-bold transition-all"
              style={isVip
                ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC", boxShadow: "0 2px 8px rgba(200,150,90,0.4)" }
                : { background: "rgba(200,150,90,0.1)", color: "rgba(200,150,90,0.6)" }}>
              ⭐ VIP
            </button>
            {mode === "normal" && ownCupOption && (
              <button
                onClick={() => setIsOwnCup(v => !v)}
                className="flex-1 py-2 rounded-xl text-xs font-bold transition-all"
                style={isOwnCup
                  ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC", boxShadow: "0 2px 8px rgba(200,150,90,0.4)" }
                  : { background: "rgba(200,150,90,0.1)", color: "rgba(200,150,90,0.6)" }}>
                🫙 Own Cup
              </button>
            )}
            <button
              onClick={() => setIsTakeaway(v => !v)}
              className="flex-1 py-2 rounded-xl text-xs font-bold transition-all"
              style={isTakeaway
                ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC", boxShadow: "0 2px 8px rgba(200,150,90,0.4)" }
                : { background: "rgba(200,150,90,0.1)", color: "rgba(200,150,90,0.6)" }}>
              🥡 Takeaway
            </button>
          </div>
        </div>

        {/* Cart items */}
        <div className="lg:flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-center">
              <div className="text-3xl mb-2">🛒</div>
              <p className="text-xs" style={{ color: "rgba(245,230,211,0.4)" }}>Tap a product to add</p>
            </div>
          ) : (
            cart.map((item) => {
              const brew = productBrewType(item.id);
              const itemCup = item.cupId ? cupOptions.find(c => c.id === item.cupId) ?? null : null;
              const itemSizes = getActiveSizes(itemCup, brew);
              return (
                <div key={item.id} className="rounded-xl p-3" style={{ background: "rgba(255,255,255,0.05)" }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden shrink-0"
                        style={{ background: "rgba(200,150,90,0.15)" }}>
                        <ProductImg src={item.image} size={32} radius={0} />
                      </div>
                      <div>
                        <div className="text-xs font-semibold" style={{ color: "#F5E6D3" }}>{item.name}</div>
                        <div className="text-xs" style={{ color: "rgba(200,150,90,0.7)" }}>{formatKHR(item.price)} / {toUSD(item.price)}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-xs" style={{ color: "#C8965A" }}>{formatKHR(item.price * item.qty)}</div>
                      <div className="text-xs" style={{ color: "rgba(200,150,90,0.5)" }}>{toUSD(item.price * item.qty)}</div>
                    </div>
                  </div>

                  {/* Qty controls */}
                  <div className="flex items-center gap-2 mt-2">
                    <button onClick={() => updateQty(item.id, -1)} className="w-6 h-6 rounded-lg text-sm font-bold flex items-center justify-center" style={{ background: "rgba(200,150,90,0.15)", color: "#C8965A" }}>−</button>
                    <span className="text-xs font-bold min-w-[20px] text-center" style={{ color: "#F5E6D3" }}>{item.qty}</span>
                    <button onClick={() => updateQty(item.id, 1)} className="w-6 h-6 rounded-lg text-sm font-bold flex items-center justify-center" style={{ background: "rgba(200,150,90,0.15)", color: "#C8965A" }}>+</button>
                  </div>

                  {/* Per-item cup selector — advanced mode only */}
                  {mode === "advanced" && (
                  <div className="mt-2 pt-2" style={{ borderTop: "1px solid rgba(200,150,90,0.1)" }}>
                        <div className="flex gap-1 flex-wrap">
                          <button
                            onClick={() => setItemCup(item.id, null, null)}
                            className="px-2 py-1 rounded-lg text-xs font-semibold transition-all"
                            style={!item.cupId
                              ? { background: "rgba(200,150,90,0.3)", color: "#F5E6D3" }
                              : { background: "rgba(200,150,90,0.06)", color: "rgba(200,150,90,0.35)" }}>
                            🚫
                          </button>
                          {cupOptions.filter(c => c.id !== "none").map(cup => (
                            <button key={cup.id}
                              onClick={() => {
                                if (item.cupId === cup.id) {
                                  setItemCup(item.id, null, null);
                                } else {
                                  const sizes = brew === "hot"
                                    ? (cup.hotSizes ?? cup.sizes ?? [])
                                    : (cup.coldSizes ?? cup.sizes ?? []);
                                  setItemCup(item.id, cup.id, sizes.find(s => s.isDefault)?.id ?? null);
                                }
                              }}
                              className="px-2 py-1 rounded-lg text-xs font-semibold transition-all"
                              style={item.cupId === cup.id
                                ? { background: "#C8965A", color: "#FAF3EC" }
                                : { background: "rgba(200,150,90,0.08)", color: "rgba(200,150,90,0.5)" }}>
                              {cup.icon} {cup.label}
                              {ready && cup.discount > 0 && (
                                <span style={{ opacity: 0.75 }}> −{cup.discount.toLocaleString()}</span>
                              )}
                            </button>
                          ))}
                        </div>
                        {itemSizes.length > 0 && (
                          <div className="flex gap-1 mt-1">
                            {itemSizes.map(size => (
                              <button key={size.id}
                                onClick={() => setItemSize(item.id, size.id)}
                                className="flex-1 py-1 rounded-lg text-xs font-semibold transition-all"
                                style={item.sizeId === size.id
                                  ? { background: "rgba(200,150,90,0.35)", color: "#F5E6D3" }
                                  : { background: "rgba(200,150,90,0.06)", color: "rgba(200,150,90,0.4)" }}>
                                {size.label}{size.oz ? ` ${size.oz}` : ""}
                                {size.deduction > 0 && (
                                  <span className="block" style={{ fontSize: 10, opacity: 0.75 }}>−{size.deduction.toLocaleString()}៛</span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                  </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Note — advanced only */}
        {mode === "advanced" && (
          <div className="px-4 pb-2">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Customer note…"
              rows={2}
              className="w-full px-3 py-2 rounded-xl text-xs resize-none outline-none"
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(200,150,90,0.15)", color: "#F5E6D3" }}
            />
          </div>
        )}

        {/* Discount — advanced only */}
        {mode === "advanced" && (
          <div className="px-4 pb-3 flex items-center gap-2">
            <span className="text-xs" style={{ color: "rgba(245,230,211,0.6)" }}>Discount</span>
            {[0, 5, 10, 15].map((d) => (
              <button
                key={d}
                onClick={() => setDiscount(d)}
                className="flex-1 py-1 rounded-lg text-xs font-bold transition-all"
                style={discount === d
                  ? { background: "#C8965A", color: "#FAF3EC" }
                  : { background: "rgba(200,150,90,0.1)", color: "rgba(200,150,90,0.7)" }
                }
              >
                {d}%
              </button>
            ))}
          </div>
        )}

        {/* Totals */}
        <div className="px-4 pb-3 space-y-1.5" style={{ borderTop: "1px solid rgba(200,150,90,0.15)", paddingTop: "12px" }}>
          <div className="flex justify-between text-xs" style={{ color: "rgba(245,230,211,0.5)" }}>
            <span>Subtotal</span>
            <span>{formatKHR(subtotal)} <span style={{ color: "rgba(245,230,211,0.35)" }}>/ {toUSD(subtotal)}</span></span>
          </div>
          {mode === "advanced" && discountAmt > 0 && (
            <div className="flex justify-between text-xs" style={{ color: "#10B981" }}>
              <span>Discount ({discount}%)</span>
              <span>−{formatKHR(discountAmt)} / {toUSD(discountAmt)}</span>
            </div>
          )}
          {vipDiscountAmt > 0 && (
            <div className="flex justify-between text-xs" style={{ color: "#10B981" }}>
              <span>⭐ VIP</span>
              <span>−{formatKHR(vipDiscountAmt)} / {toUSD(vipDiscountAmt)}</span>
            </div>
          )}
          {takeawayDiscAmt > 0 && (
            <div className="flex justify-between text-xs" style={{ color: "#10B981" }}>
              <span>🥡 Takeaway</span>
              <span>−{formatKHR(takeawayDiscAmt)} / {toUSD(takeawayDiscAmt)}</span>
            </div>
          )}
          {effectiveCupDisc > 0 && (
            <div className="flex justify-between text-xs" style={{ color: "#10B981" }}>
              <span>🫙 Own Cup savings</span>
              <span>−{formatKHR(effectiveCupDisc)} / {toUSD(effectiveCupDisc)}</span>
            </div>
          )}
          {mode === "advanced" && (
            <div className="flex justify-between text-xs" style={{ color: "rgba(245,230,211,0.5)" }}>
              <span>Tax ({ready ? taxRate : "…"}%)</span>
              <span>{formatKHR(tax)} <span style={{ color: "rgba(245,230,211,0.35)" }}>/ {toUSD(tax)}</span></span>
            </div>
          )}
          <div className="pt-1" style={{ borderTop: "1px solid rgba(200,150,90,0.15)" }}>
            <div className="flex justify-between font-bold text-lg" style={{ color: "#C8965A" }}>
              <span>Total</span>
              <span>{formatKHR(total)}</span>
            </div>
            <div className="flex justify-end text-sm font-semibold" style={{ color: "rgba(200,150,90,0.6)" }}>
              {toUSD(total)}
            </div>
          </div>
        </div>

        {/* Payment method */}
        <div className="px-4 pb-3 flex gap-2">
          {(["Cash", "QR", "Card"] as const)
            .filter(m => mode !== "normal" || m !== "Card")
            .map((m) => (
              <button
                key={m}
                onClick={() => setPayment(m)}
                className="flex-1 rounded-xl font-semibold transition-all"
                style={{
                  padding: mode === "normal" ? "14px 0" : "8px 0",
                  fontSize: mode === "normal" ? 14 : 12,
                  ...(payment === m
                    ? { background: "#C8965A", color: "#FAF3EC" }
                    : { background: "rgba(200,150,90,0.1)", color: "rgba(200,150,90,0.7)" }),
                }}
              >
                {m === "Cash" ? "💵" : m === "QR" ? "📱" : "💳"} {m}
              </button>
            ))}
        </div>

        {/* Charge button */}
        <div className="px-4 pb-5">
          <button
            onClick={() => cart.length > 0 && setShowPayment(true)}
            disabled={cart.length === 0}
            className="w-full py-4 rounded-2xl font-bold text-base transition-all"
            style={cart.length > 0
              ? { background: "linear-gradient(135deg, #C8965A, #8B5A3C)", color: "#FAF3EC", boxShadow: "0 4px 20px rgba(200,150,90,0.4)" }
              : { background: "rgba(200,150,90,0.1)", color: "rgba(200,150,90,0.3)", cursor: "not-allowed" }
            }
          >
            {cart.length > 0 ? `Charge ${formatKHR(total)}` : "Charge"}
          </button>
          {cart.length > 0 && (
            <div className="text-center text-xs mt-1" style={{ color: "rgba(200,150,90,0.5)" }}>{toUSD(total)}</div>
          )}
        </div>
      </div>

      {/* Payment modal */}
      {showPayment && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.8)" }}>
          <div className="rounded-3xl p-6 sm:p-8 w-[calc(100vw-32px)] max-w-[400px] text-center animate-fade-in" style={{ background: "#FAF3EC" }}>
            {orderDone ? (
              <div className="space-y-3">
                <div className="text-6xl">✅</div>
                <h3 className="text-xl font-bold" style={{ color: "#2C1810" }}>Payment Complete!</h3>
                <p className="text-sm" style={{ color: "#8B5A3C" }}>Receipt printed · Order #{orderNo}</p>
                {selectedCustomer && (
                  <p className="text-sm font-semibold" style={{ color: "#C8965A" }}>
                    +{Math.floor(total / 1000)} pts → {selectedCustomer.name}
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="text-4xl mb-4">{payment === "Cash" ? "💵" : payment === "QR" ? "📱" : "💳"}</div>
                <h3 className="text-xl font-bold mb-1" style={{ color: "#2C1810" }}>Confirm Payment</h3>
                <p className="text-sm mb-3" style={{ color: "#8B5A3C" }}>Method: {payment} · Table: {tableNo}</p>
                <div className="rounded-2xl p-4 mb-5" style={{ background: "rgba(200,150,90,0.1)" }}>
                  <div className="text-3xl font-bold" style={{ color: "#C8965A" }}>{formatKHR(total)}</div>
                  <div className="text-lg font-semibold mt-1" style={{ color: "#8B5A3C" }}>{toUSD(total)}</div>
                </div>
                {payment === "QR" && (
                  <div className="mx-auto mb-4 w-32 h-32 rounded-2xl flex items-center justify-center text-5xl" style={{ background: "#fff", border: "2px dashed rgba(200,150,90,0.3)" }}>
                    📲
                  </div>
                )}

                <div className="mb-4 text-left">
                  <div className="text-xs font-semibold mb-1.5" style={{ color: "#2C1810" }}>
                    👤 Customer (optional — earns 1 pt per 1,000 ៛)
                  </div>
                  {selectedCustomer ? (
                    <div className="flex items-center justify-between px-3 py-2.5 rounded-xl"
                      style={{ background: "rgba(200,150,90,0.1)", border: "1px solid rgba(200,150,90,0.25)" }}>
                      <div>
                        <div className="text-sm font-bold" style={{ color: "#2C1810" }}>{selectedCustomer.name}</div>
                        <div className="text-xs" style={{ color: "#8B5A3C" }}>
                          {selectedCustomer.points.toLocaleString()} pts · +{Math.floor(total / 1000)} pts this order
                        </div>
                      </div>
                      <button onClick={() => { setSelectedCustomer(null); setCustomerSearch(""); }}
                        className="text-xs px-2 py-1 rounded-lg" style={{ color: "#8B5A3C" }}>✕</button>
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        value={customerSearch}
                        onChange={e => setCustomerSearch(e.target.value)}
                        placeholder="Search by name or phone…"
                        className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                        style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                      />
                      {customerSearch.trim().length > 0 && (() => {
                        const matches = customers.filter(c =>
                          c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
                          c.phone.includes(customerSearch)
                        ).slice(0, 4);
                        return matches.length > 0 ? (
                          <div className="absolute left-0 right-0 top-full mt-1 rounded-xl overflow-hidden shadow-lg z-10"
                            style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)" }}>
                            {matches.map(c => (
                              <button key={c.id} onClick={() => { setSelectedCustomer(c); setCustomerSearch(""); }}
                                className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-amber-50 transition-colors">
                                <div>
                                  <div className="text-sm font-semibold" style={{ color: "#2C1810" }}>{c.name}</div>
                                  <div className="text-xs" style={{ color: "#8B5A3C" }}>{c.phone}</div>
                                </div>
                                <div className="text-xs font-semibold" style={{ color: "#C8965A" }}>{c.points.toLocaleString()} pts</div>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="absolute left-0 right-0 top-full mt-1 rounded-xl px-4 py-3 text-xs shadow-lg"
                            style={{ background: "#fff", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)" }}>
                            No customer found
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setShowPayment(false)} className="flex-1 py-3 rounded-xl font-semibold text-sm" style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Cancel</button>
                  <button onClick={placeOrder} className="flex-1 py-3 rounded-xl font-bold text-sm" style={{ background: "linear-gradient(135deg, #C8965A, #8B5A3C)", color: "#FAF3EC" }}>Confirm</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
