"use client";
import { useState, useEffect } from "react";
import { products as INITIAL, categories } from "@/lib/data/mock";
import { formatKHR, formatUSD } from "@/lib/utils";
import { lsGet, lsSet } from "@/lib/storage";

type Product = typeof INITIAL[0];

const EMPTY: Omit<Product, "id"> = { name: "", category: "Coffee", price: 0, cost: 0, image: "☕", stock: 100, unit: "cups" };

const CATEGORY_ICONS: Record<string, string> = {
  Coffee: "☕", Tea: "🍵", Smoothies: "🥤", Desserts: "🍰", Snacks: "🥐",
};

const CATEGORY_STYLE: Record<string, string> = {
  Coffee: "linear-gradient(135deg,#C8965A,#7B4B2A)",
  Tea: "linear-gradient(135deg,#56ab2f,#2d6a0a)",
  Smoothies: "linear-gradient(135deg,#e96cba,#7b2ff7)",
  Desserts: "linear-gradient(135deg,#f7971e,#f44336)",
  Snacks: "linear-gradient(135deg,#f7b733,#fc4a1a)",
};

const ICON_GROUPS = [
  { label: "Hot Coffee", icons: ["☕","🫖","🍶","🥛","🍵","♨️"] },
  { label: "Iced & Cold", icons: ["🧊","❄️","🥤","🧋","🫗","🍧","🍦","🥶","🫙","💧","🌊","🫐"] },
  { label: "Cold Drinks", icons: ["🧃","🍹","🍸","🥥","🍺","🥂"] },
  { label: "Tea", icons: ["🍵","🌿","🌸","🌺","🫖","🍃","🌱"] },
  { label: "Fruits", icons: ["🥭","🍓","🍇","🍊","🍋","🍑","🍒","🥝","🍎","🍉","🫐","🍌","🍍","🍈","🍏","🍐"] },
  { label: "Food", icons: ["🥐","🍰","🎂","🍫","🍮","🍯","🧁","🍩","🍪","🥖","🍞","🥑","🧇","🥨","🥧","🧆"] },
  { label: "Other", icons: ["⭐","🌟","💎","🔥","🌈","🍬","🌾","🪴","🫚","🌻","🎋"] },
];

const NAME_HINTS: Array<[string, string]> = [
  // Hot coffee
  ["espresso","☕"],["americano","☕"],["latte","☕"],["cappuccino","☕"],
  ["flat white","🍶"],["mocha","🍫"],["caramel macchiato","🍯"],["macchiato","☕"],
  // Iced / cold coffee
  ["iced latte","🧊"],["iced americano","🧊"],["iced mocha","🧊"],["iced coffee","🧊"],
  ["iced","🧊"],["ice","🧊"],["cold brew","🥤"],["frappe","❄️"],["frappuccino","❄️"],
  ["frozen","❄️"],["slush","❄️"],["blended","🍧"],
  // Tea
  ["matcha","🍵"],["thai","🧋"],["jasmine","🌸"],["oolong","🫖"],["bubble","🧋"],
  ["boba","🧋"],["milk tea","🧋"],["green tea","🍵"],["black tea","🍵"],["herbal","🌿"],
  // Smoothie / juice
  ["smoothie","🥤"],["juice","🍹"],["blend","🥤"],
  // Fruits
  ["mango","🥭"],["berry","🍓"],["strawberry","🍓"],["blueberry","🫐"],
  ["orange","🍊"],["lemon","🍋"],["apple","🍎"],["grape","🍇"],["coconut","🥥"],
  ["pineapple","🍍"],["watermelon","🍉"],["peach","🍑"],["kiwi","🥝"],["cherry","🍒"],
  // Food & desserts
  ["chocolate","🍫"],["cheesecake","🍰"],["brownie","🍫"],["croissant","🥐"],
  ["banana","🍌"],["avocado","🥑"],["cake","🎂"],["muffin","🧁"],["donut","🍩"],
  ["cookie","🍪"],["bread","🍞"],["toast","🍞"],["waffle","🧇"],
  // Generic
  ["tea","🍵"],["coffee","☕"],["milk","🥛"],
];

function isImage(s: string) {
  return s.startsWith("data:") || s.startsWith("http") || s.startsWith("/");
}

function ProductIcon({ image, gradient, size = 48 }: { image: string; gradient: string; size?: number }) {
  if (isImage(image)) {
    return (
      <div style={{ width: size, height: size, borderRadius: 12, overflow: "hidden", background: gradient, flexShrink: 0 }}>
        <img src={image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
    );
  }
  return (
    <div style={{ width: size, height: size, borderRadius: 12, background: gradient, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.45 }}>
      {image}
    </div>
  );
}

function resizeImage(file: File, maxPx = 256): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(maxPx / img.width, maxPx / img.height, 1);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = ev.target!.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function suggestIcons(name: string): string[] {
  const lower = name.toLowerCase();
  const seen = new Set<string>();
  const result: string[] = [];
  for (const [kw, icon] of NAME_HINTS) {
    if (lower.includes(kw) && !seen.has(icon)) { seen.add(icon); result.push(icon); }
  }
  return result.slice(0, 8);
}

export default function ProductsPage() {
  const [list, setListRaw] = useState<Product[]>(INITIAL);

  useEffect(() => {
    setListRaw(lsGet<Product[]>("brewdesk-products", INITIAL));
  }, []);
  const [selectedCat, setSelectedCat] = useState("All");
  const [search, setSearch] = useState("");

  /* modal state */
  const [modal, setModal]       = useState<"add" | "edit" | null>(null);
  const [editing, setEditing]   = useState<Product | null>(null);
  const [form, setForm]         = useState<Omit<Product, "id">>(EMPTY);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [saved, setSaved]       = useState(false);
  const [showIconPicker, setShowIconPicker] = useState(false);

  function saveList(next: Product[]) {
    setListRaw(next);
    lsSet("brewdesk-products", next);
  }

  function openAdd() {
    setForm({ ...EMPTY });
    setEditing(null);
    setShowIconPicker(false);
    setModal("add");
  }

  function openEdit(p: Product) {
    setForm({ name: p.name, category: p.category, price: p.price, cost: p.cost, image: p.image, stock: p.stock, unit: p.unit });
    setEditing(p);
    setShowIconPicker(false);
    setModal("edit");
  }

  function submitForm() {
    if (!form.name.trim() || form.price <= 0) return;
    let next: Product[];
    if (modal === "edit" && editing) {
      next = list.map(p => p.id === editing.id ? { ...p, ...form } : p);
    } else {
      next = [...list, { ...form, id: Date.now() }];
    }
    saveList(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
    setModal(null);
  }

  function deleteProduct(id: number) {
    saveList(list.filter(p => p.id !== id));
    setDeleteConfirm(null);
  }

  const filtered = list.filter(p => {
    const matchCat = selectedCat === "All" || p.category === selectedCat;
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const margin = (p: Product) => Math.round(((p.price - p.cost) / p.price) * 100);
  const avgPriceKHR = Math.round(list.reduce((s, p) => s + p.price, 0) / list.length);

  return (
    <div className="p-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "#2C1810" }}>Products</h1>
          <p className="text-sm mt-0.5" style={{ color: "#8B5A3C" }}>
            {list.length} products · Prices in KHR (៛) and USD ($)
          </p>
        </div>
        <button onClick={openAdd} className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2"
          style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC", boxShadow: "0 3px 12px rgba(200,150,90,0.3)" }}>
          + Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-5">
        <div className="relative flex-1 max-w-xs">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm">🔍</span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products…"
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm outline-none"
            style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
        </div>
        <div className="flex gap-2 flex-wrap">
          {categories.map(cat => (
            <button key={cat} onClick={() => setSelectedCat(cat)}
              className="px-3 py-2 rounded-xl text-xs font-semibold transition-all"
              style={selectedCat === cat
                ? { background: "#2C1810", color: "#F5E6D3" }
                : { background: "#fff", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)" }}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Products", render: () => <div className="text-xl font-bold" style={{ color: "#2C1810" }}>{list.length}</div>, icon: "☕" },
          { label: "Avg. Price",     render: () => <><div className="text-lg font-bold leading-tight" style={{ color: "#2C1810" }}>{formatKHR(avgPriceKHR)}</div><div className="text-sm" style={{ color: "#8B5A3C" }}>{formatUSD(avgPriceKHR)}</div></>, icon: "💰" },
          { label: "Avg. Margin",    render: () => <div className="text-xl font-bold" style={{ color: "#10B981" }}>{Math.round(list.reduce((s, p) => s + margin(p), 0) / list.length)}%</div>, icon: "📈" },
          { label: "Categories",     render: () => <div className="text-xl font-bold" style={{ color: "#2C1810" }}>{categories.length - 1}</div>, icon: "📂" },
        ].map(s => (
          <div key={s.label} className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <div className="text-xl mb-1">{s.icon}</div>
            {s.render()}
            <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {filtered.map(p => (
          <div key={p.id} className="card-hover rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <div className="flex justify-center mb-3">
              <ProductIcon image={p.image} gradient={CATEGORY_STYLE[p.category] ?? CATEGORY_STYLE.Coffee} size={64} />
            </div>
            <div className="font-bold text-sm mb-0.5" style={{ color: "#2C1810" }}>{p.name}</div>
            <div className="text-xs mb-2" style={{ color: "#8B5A3C" }}>{p.category}</div>
            <div className="flex items-center justify-between mb-1">
              <div>
                <div className="text-sm font-bold" style={{ color: "#C8965A" }}>{formatKHR(p.price)}</div>
                <div className="text-xs" style={{ color: "#8B5A3C" }}>{formatUSD(p.price)}</div>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: "rgba(16,185,129,0.1)", color: "#10B981" }}>
                {margin(p)}%
              </span>
            </div>
            <div className="text-xs mb-3" style={{ color: "#8B5A3C" }}>
              Cost: {formatKHR(p.cost)}{" "}
              <span style={{ color: "rgba(139,90,60,0.5)" }}>/ {formatUSD(p.cost)}</span>
            </div>
            <div className="flex gap-2">
              <button onClick={() => openEdit(p)}
                className="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all hover:opacity-80"
                style={{ background: "rgba(200,150,90,0.15)", color: "#8B5A3C" }}>
                Edit
              </button>
              {deleteConfirm === p.id ? (
                <div className="flex gap-1 flex-1">
                  <button onClick={() => deleteProduct(p.id)}
                    className="flex-1 py-1.5 rounded-lg text-xs font-bold"
                    style={{ background: "rgba(239,68,68,0.15)", color: "#EF4444" }}>Yes</button>
                  <button onClick={() => setDeleteConfirm(null)}
                    className="flex-1 py-1.5 rounded-lg text-xs"
                    style={{ background: "rgba(200,150,90,0.08)", color: "#8B5A3C" }}>No</button>
                </div>
              ) : (
                <button onClick={() => setDeleteConfirm(p.id)}
                  className="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all hover:opacity-80"
                  style={{ background: "rgba(239,68,68,0.08)", color: "#EF4444" }}>
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ── Add / Edit Modal ── */}
      {modal && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.75)" }}>
          <div className="rounded-3xl p-7 w-full max-w-md animate-fade-in" style={{ background: "#FAF3EC" }}>
            <h3 className="text-xl font-bold mb-5" style={{ color: "#2C1810" }}>
              {modal === "edit" ? `Edit — ${editing?.name}` : "Add New Product"}
            </h3>

            <div className="space-y-3">
              {/* Name */}
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Product Name</label>
                <input value={form.name} onChange={e => { setForm(f => ({ ...f, name: e.target.value })); setShowIconPicker(false); }}
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                  placeholder="e.g. Vanilla Latte" />
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Category</label>
                <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value, image: CATEGORY_ICONS[e.target.value] ?? "☕" }))}
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}>
                  {categories.filter(c => c !== "All").map(c => <option key={c}>{c}</option>)}
                </select>
              </div>

              {/* Icon picker */}
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Icon / Image</label>
                <div className="flex items-center gap-2">
                  <ProductIcon image={form.image} gradient={CATEGORY_STYLE[form.category] ?? CATEGORY_STYLE.Coffee} size={48} />
                  <button type="button" onClick={() => setShowIconPicker(v => !v)}
                    className="flex-1 px-3 py-2.5 rounded-xl text-sm font-semibold text-left"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#8B5A3C" }}>
                    {showIconPicker ? "Close ▲" : "Pick emoji ▼"}
                  </button>
                  <label className="px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer flex items-center gap-1.5"
                    style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)", whiteSpace: "nowrap" }}>
                    📷 Upload
                    <input type="file" accept="image/*" className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await resizeImage(file);
                        setForm(f => ({ ...f, image: url }));
                        setShowIconPicker(false);
                        e.target.value = "";
                      }} />
                  </label>
                </div>

                {showIconPicker && (
                  <div className="mt-2 rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(200,150,90,0.2)", background: "#fff" }}>
                    <div className="overflow-y-auto" style={{ maxHeight: 220 }}>
                      {/* Smart suggestions */}
                      {suggestIcons(form.name).length > 0 && (
                        <div className="px-3 pt-3 pb-1">
                          <div className="text-xs font-bold mb-1.5" style={{ color: "#8B5A3C" }}>✨ Suggested</div>
                          <div className="flex flex-wrap gap-1.5">
                            {suggestIcons(form.name).map(ic => (
                              <button key={ic} type="button"
                                onClick={() => { setForm(f => ({ ...f, image: ic })); setShowIconPicker(false); }}
                                className="w-10 h-10 rounded-xl text-xl flex items-center justify-center transition-all hover:scale-110 active:scale-95"
                                style={{ background: form.image === ic ? "rgba(200,150,90,0.25)" : "rgba(200,150,90,0.08)", border: form.image === ic ? "2px solid #C8965A" : "2px solid transparent" }}>
                                {ic}
                              </button>
                            ))}
                          </div>
                          <div className="mt-2 mb-1" style={{ borderTop: "1px solid rgba(200,150,90,0.1)" }} />
                        </div>
                      )}
                      {/* All icons by group */}
                      {ICON_GROUPS.map(group => (
                        <div key={group.label} className="px-3 pb-2">
                          <div className="text-xs font-semibold mb-1.5 pt-1" style={{ color: "rgba(139,90,60,0.6)" }}>{group.label}</div>
                          <div className="flex flex-wrap gap-1.5">
                            {group.icons.map(ic => (
                              <button key={ic} type="button"
                                onClick={() => { setForm(f => ({ ...f, image: ic })); setShowIconPicker(false); }}
                                className="w-10 h-10 rounded-xl text-xl flex items-center justify-center transition-all hover:scale-110 active:scale-95"
                                style={{ background: form.image === ic ? "rgba(200,150,90,0.25)" : "rgba(200,150,90,0.06)", border: form.image === ic ? "2px solid #C8965A" : "2px solid transparent" }}>
                                {ic}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Price & Cost */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Price (KHR ៛)</label>
                  <input type="number" min="0" value={form.price || ""}
                    onChange={e => setForm(f => ({ ...f, price: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                    placeholder="e.g. 8000" />
                  {form.price > 0 && <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>≈ {formatUSD(form.price)}</div>}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Cost (KHR ៛)</label>
                  <input type="number" min="0" value={form.cost || ""}
                    onChange={e => setForm(f => ({ ...f, cost: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                    placeholder="e.g. 2200" />
                  {form.cost > 0 && <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>≈ {formatUSD(form.cost)}</div>}
                </div>
              </div>

              {/* Margin preview */}
              {form.price > 0 && form.cost > 0 && (
                <div className="px-4 py-2.5 rounded-xl flex items-center justify-between"
                  style={{ background: form.price > form.cost ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)", border: `1px solid ${form.price > form.cost ? "rgba(16,185,129,0.2)" : "rgba(239,68,68,0.2)"}` }}>
                  <span className="text-xs font-semibold" style={{ color: "#2C1810" }}>Profit Margin</span>
                  <span className="text-sm font-bold" style={{ color: form.price > form.cost ? "#10B981" : "#EF4444" }}>
                    {margin(form as Product)}%
                  </span>
                </div>
              )}

              {/* Stock */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Initial Stock</label>
                  <input type="number" min="0" value={form.stock}
                    onChange={e => setForm(f => ({ ...f, stock: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Unit</label>
                  <select value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}>
                    <option>cups</option><option>pcs</option><option>bowls</option><option>plates</option>
                  </select>
                </div>
              </div>
            </div>

            {!form.name.trim() && (
              <div className="mt-2 text-xs" style={{ color: "rgba(239,68,68,0.8)" }}>Product name is required.</div>
            )}

            <div className="flex gap-3 mt-6">
              <button onClick={() => { setModal(null); setShowIconPicker(false); }} className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Cancel</button>
              <button onClick={submitForm} disabled={!form.name.trim() || form.price <= 0}
                className="flex-1 py-3 rounded-xl font-bold text-sm transition-all"
                style={form.name.trim() && form.price > 0
                  ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }
                  : { background: "rgba(200,150,90,0.1)", color: "rgba(139,90,60,0.35)", cursor: "not-allowed" }}>
                {modal === "edit" ? "Save Changes" : "Add Product"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {saved && (
        <div className="fixed bottom-6 right-6 px-5 py-3 rounded-2xl font-semibold text-sm shadow-xl animate-fade-in z-50"
          style={{ background: "#2C1810", color: "#F5E6D3" }}>
          ✓ Product saved successfully
        </div>
      )}
    </div>
  );
}
