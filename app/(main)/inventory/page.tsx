"use client";
import { useState, useEffect } from "react";
import { ingredients as MOCK_INGREDIENTS, products as MOCK_PRODUCTS } from "@/lib/data/mock";
import { formatKHR, formatUSD, stockPercent, stockStatus } from "@/lib/utils";
import { lsGet, lsSet } from "@/lib/storage";
import { RECIPES } from "@/lib/data/recipes";

type Ingredient = typeof MOCK_INGREDIENTS[0];
type Product    = typeof MOCK_PRODUCTS[0];

type IngMeta = {
  name?: string; unit?: string; minStock?: number; maxStock?: number;
  cost?: number; supplier?: string; expiry?: string | null;
};
type IngMetaMap = Record<number, IngMeta>;

function mergeIngredients(overrides: Record<number, number>, meta: IngMetaMap, custom: Ingredient[]): Ingredient[] {
  const base = MOCK_INGREDIENTS.map(i => ({
    ...i,
    ...(meta[i.id] ?? {}),
    stock: i.id in overrides ? overrides[i.id] : i.stock,
  }));
  const customMerged = custom.map(i => ({
    ...i,
    stock: i.id in overrides ? overrides[i.id] : i.stock,
  }));
  return [...base, ...customMerged];
}

type RecipeMap = Record<string, Record<number, number>>;

export default function InventoryPage() {
  const [overrides, setOverrides]         = useState<Record<number, number>>({});
  const [meta, setMetaRaw]               = useState<IngMetaMap>({});
  const [customIngredients, setCustomIng] = useState<Ingredient[]>([]);
  const [products, setProducts]           = useState<Product[]>(MOCK_PRODUCTS);
  const [recipes, setRecipes]             = useState<RecipeMap>(RECIPES);
  const [tab, setTab]             = useState<"inventory" | "recipes">("inventory");

  // Edit ingredient modal
  const [editIng, setEditIng]   = useState<Ingredient | null>(null);
  const [editForm, setEditForm] = useState<IngMeta & { stock: number }>({ stock: 0 });

  // Edit recipe modal state
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [editRows, setEditRows]       = useState<{ ingId: number; amt: number }[]>([]);
  const [addIngId, setAddIngId]       = useState<number>(1);

  useEffect(() => {
    setOverrides(lsGet<Record<number, number>>("brewdesk-inventory", {}));
    setMetaRaw(lsGet<IngMetaMap>("brewdesk-ingredients-meta", {}));
    setCustomIng(lsGet<Ingredient[]>("brewdesk-custom-ingredients", []));
    setProducts(lsGet<Product[]>("brewdesk-products", MOCK_PRODUCTS));
    setRecipes(lsGet<RecipeMap>("brewdesk-recipes", RECIPES));
  }, []);
  const [filter, setFilter] = useState<"all" | "low" | "critical">("all");
  const [reorderItem, setReorderItem] = useState<Ingredient | null>(null);
  const [reorderQty, setReorderQty] = useState(0);
  const [addModal, setAddModal] = useState(false);
  const [newIngredient, setNewIngredient] = useState({ name: "", unit: "kg", stock: 0, minStock: 0, maxStock: 0, cost: 0, supplier: "" });
  const [toast, setToast] = useState("");

  const ingredients = mergeIngredients(overrides, meta, customIngredients);

  function saveOverrides(next: Record<number, number>) {
    setOverrides(next);
    lsSet("brewdesk-inventory", next);
  }

  function openReorder(item: Ingredient) {
    setReorderItem(item);
    setReorderQty(item.maxStock - item.stock);
  }

  function confirmReorder() {
    if (!reorderItem || reorderQty <= 0) return;
    const newStock = reorderItem.stock + reorderQty;
    saveOverrides({ ...overrides, [reorderItem.id]: newStock });
    showToast(`${reorderItem.name} restocked to ${newStock} ${reorderItem.unit}`);
    setReorderItem(null);
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  function openEditIng(ing: Ingredient) {
    setEditIng(ing);
    setEditForm({
      name:     ing.name,
      unit:     ing.unit,
      stock:    ing.stock,
      minStock: ing.minStock,
      maxStock: ing.maxStock,
      cost:     ing.cost,
      supplier: ing.supplier,
      expiry:   ing.expiry ?? "",
    });
  }

  function saveEditIng() {
    if (!editIng) return;
    const isCustom = customIngredients.some(i => i.id === editIng.id);
    if (isCustom) {
      const updated = customIngredients.map(i =>
        i.id === editIng.id
          ? { ...i, name: editForm.name ?? i.name, unit: editForm.unit ?? i.unit,
              stock: editForm.stock, minStock: editForm.minStock ?? i.minStock,
              maxStock: editForm.maxStock ?? i.maxStock, cost: editForm.cost ?? i.cost,
              supplier: editForm.supplier ?? i.supplier, expiry: editForm.expiry || null }
          : i
      );
      setCustomIng(updated);
      lsSet("brewdesk-custom-ingredients", updated);
    } else {
      // Save stock override
      const newOverrides = { ...overrides, [editIng.id]: editForm.stock };
      setOverrides(newOverrides);
      lsSet("brewdesk-inventory", newOverrides);
      // Save meta overrides
      const { stock, ...metaFields } = editForm;
      const newMeta: IngMetaMap = {
        ...meta,
        [editIng.id]: {
          name:     metaFields.name,
          unit:     metaFields.unit,
          minStock: metaFields.minStock,
          maxStock: metaFields.maxStock,
          cost:     metaFields.cost,
          supplier: metaFields.supplier,
          expiry:   metaFields.expiry || null,
        },
      };
      setMetaRaw(newMeta);
      lsSet("brewdesk-ingredients-meta", newMeta);
    }
    setEditIng(null);
    showToast(`${editForm.name} updated`);
  }

  /** Convert kg→g, L→ml for display; everything else stays the same */
  function toDisplay(storageUnit: string): { unit: string; factor: number; step: string } {
    if (storageUnit === "kg")     return { unit: "g",      factor: 1000, step: "1"   };
    if (storageUnit === "L")      return { unit: "ml",     factor: 1000, step: "1"   };
    if (storageUnit === "bottle") return { unit: "bottle", factor: 1,    step: "0.01"};
    return                               { unit: storageUnit, factor: 1, step: "1"   };
  }

  function openRecipeEdit(p: Product) {
    const recipe = recipes[p.name] ?? {};
    const rows = Object.entries(recipe).map(([id, amt]) => {
      const ingId = parseInt(id);
      const ing   = ingredients.find(i => i.id === ingId);
      const { factor } = ing ? toDisplay(ing.unit) : { factor: 1 };
      return { ingId, amt: Math.round(amt * factor * 1000) / 1000 };
    });
    setEditRows(rows);
    setEditProduct(p);
    const firstAvailable = ingredients.find(i => !rows.find(r => r.ingId === i.id));
    setAddIngId(firstAvailable?.id ?? ingredients[0]?.id ?? 1);
  }

  function saveRecipe() {
    if (!editProduct) return;
    const newRecipe: Record<number, number> = {};
    editRows.forEach(r => {
      if (r.amt > 0) {
        const ing = ingredients.find(i => i.id === r.ingId);
        const { factor } = ing ? toDisplay(ing.unit) : { factor: 1 };
        newRecipe[r.ingId] = r.amt / factor;
      }
    });
    const updated = { ...recipes, [editProduct.name]: newRecipe };
    setRecipes(updated);
    lsSet("brewdesk-recipes", updated);
    setEditProduct(null);
    showToast(`Recipe saved for ${editProduct.name}`);
  }

  function addIngredientRow() {
    if (editRows.find(r => r.ingId === addIngId)) return;
    const newRows = [...editRows, { ingId: addIngId, amt: 0 }];
    setEditRows(newRows);
    const next = ingredients.find(i => !newRows.find(r => r.ingId === i.id));
    if (next) setAddIngId(next.id);
  }

  function removeRow(ingId: number) {
    setEditRows(r => r.filter(x => x.ingId !== ingId));
  }

  function updateAmt(ingId: number, amt: number) {
    setEditRows(r => r.map(x => x.ingId === ingId ? { ...x, amt } : x));
  }

  const filtered = ingredients.filter((i) => {
    if (filter === "all") return true;
    return stockStatus(i.stock, i.minStock) === filter;
  });

  const critical = ingredients.filter((i) => stockStatus(i.stock, i.minStock) === "critical").length;
  const low = ingredients.filter((i) => stockStatus(i.stock, i.minStock) === "low").length;

  function statusBadge(item: Ingredient) {
    const s = stockStatus(item.stock, item.minStock);
    const map = {
      critical: { bg: "rgba(239,68,68,0.1)",   color: "#EF4444", label: "Critical" },
      low:      { bg: "rgba(245,158,11,0.1)",  color: "#F59E0B", label: "Low"      },
      ok:       { bg: "rgba(16,185,129,0.1)",  color: "#10B981", label: "OK"       },
    };
    const style = map[s];
    return (
      <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: style.bg, color: style.color }}>
        {style.label}
      </span>
    );
  }

  return (
    <div className="p-6 animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "#2C1810" }}>Inventory</h1>
          <p className="text-sm mt-0.5" style={{ color: "#8B5A3C" }}>Auto-deducted after every sale · Costs in KHR (៛) and USD ($)</p>
        </div>
        <button onClick={() => setAddModal(true)} className="px-4 py-2.5 rounded-xl text-sm font-semibold" style={{ background: "linear-gradient(135deg, #C8965A, #8B5A3C)", color: "#FAF3EC" }}>
          + Add Ingredient
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
          <div className="text-xl mb-1">📦</div>
          <div className="text-xl font-bold" style={{ color: "#2C1810" }}>{ingredients.length}</div>
          <div className="text-xs" style={{ color: "#8B5A3C" }}>Total Ingredients</div>
        </div>
        <div className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(239,68,68,0.2)" }}>
          <div className="text-xl mb-1">🚨</div>
          <div className="text-xl font-bold" style={{ color: "#EF4444" }}>{critical}</div>
          <div className="text-xs" style={{ color: "#8B5A3C" }}>Critical Stock</div>
        </div>
        <div className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(245,158,11,0.2)" }}>
          <div className="text-xl mb-1">⚠️</div>
          <div className="text-xl font-bold" style={{ color: "#F59E0B" }}>{low}</div>
          <div className="text-xs" style={{ color: "#8B5A3C" }}>Low Stock</div>
        </div>
        <div className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(16,185,129,0.2)" }}>
          <div className="text-xl mb-1">✅</div>
          <div className="text-xl font-bold" style={{ color: "#10B981" }}>{ingredients.length - critical - low}</div>
          <div className="text-xs" style={{ color: "#8B5A3C" }}>Well-stocked</div>
        </div>
      </div>

      {/* Main tab toggle — own row */}
      <div className="flex gap-2 mb-2">
        <button onClick={() => setTab("inventory")}
          className="px-5 py-2 rounded-xl text-sm font-semibold transition-all"
          style={tab === "inventory"
            ? { background: "#2C1810", color: "#F5E6D3" }
            : { background: "#fff", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)" }}>
          📦 Ingredients
        </button>
        <button onClick={() => setTab("recipes")}
          className="px-5 py-2 rounded-xl text-sm font-semibold transition-all"
          style={tab === "recipes"
            ? { background: "#2C1810", color: "#F5E6D3" }
            : { background: "#fff", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)" }}>
          📋 Recipes
        </button>
      </div>

      {/* Filter row — only visible on Ingredients tab */}
      {tab === "inventory" && (
        <div className="flex gap-2 mb-4">
          {(["all", "critical", "low"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className="px-4 py-2 rounded-xl text-xs font-semibold capitalize transition-all"
              style={filter === f ? { background: "#C8965A", color: "#FAF3EC" } : { background: "#fff", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)" }}>
              {f === "all" ? "All Items" : f === "critical" ? `🚨 Critical (${critical})` : `⚠️ Low (${low})`}
            </button>
          ))}
        </div>
      )}

      {/* ── Recipes tab ───────────────────────────────────────── */}
      {tab === "recipes" && (
        <div>
          <p className="text-xs mb-4" style={{ color: "#8B5A3C" }}>
            Each product's ingredient consumption per serving — deducted automatically on every sale.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {products.map(p => {
              const recipe = recipes[p.name];
              const entries = recipe ? Object.entries(recipe).filter(([, amt]) => amt > 0) : [];
              return (
                <div key={p.id} className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
                  {/* Product header */}
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-2xl">{p.image}</span>
                    <div>
                      <div className="font-bold text-sm leading-tight" style={{ color: "#2C1810" }}>{p.name}</div>
                      <div className="text-xs" style={{ color: "#8B5A3C" }}>{p.category}</div>
                    </div>
                  </div>
                  {/* Ingredient list */}
                  {entries.length > 0 ? (
                    <div className="space-y-1.5">
                      {entries.map(([ingIdStr, amt]) => {
                        const ingId = parseInt(ingIdStr);
                        const ing   = ingredients.find(i => i.id === ingId);
                        if (!ing) return null;
                        const currentStock = ingId in overrides ? overrides[ingId] : ing.stock;
                        const s = stockStatus(currentStock, ing.minStock);
                        const dotColor = s === "critical" ? "#EF4444" : s === "low" ? "#F59E0B" : "#10B981";
                        return (
                          <div key={ingId} className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg"
                            style={{ background: "rgba(200,150,90,0.06)" }}>
                            <div className="flex items-center gap-1.5">
                              <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: dotColor }} />
                              <span style={{ color: "#2C1810" }}>{ing.name.replace(" (Arabica)", "")}</span>
                            </div>
                            <span className="font-semibold shrink-0 ml-2" style={{ color: "#C8965A" }}>
                              {amt >= 1
                                ? `${amt} ${ing.unit}`
                                : ing.unit === "kg"
                                  ? `${Math.round(amt * 1000)}g`
                                  : ing.unit === "L"
                                    ? `${Math.round(amt * 1000)}ml`
                                    : `${amt} ${ing.unit}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-xs px-2.5 py-2 rounded-lg text-center" style={{ background: "rgba(200,150,90,0.06)", color: "#8B5A3C" }}>
                      No ingredients tracked
                    </div>
                  )}
                  {/* Edit button */}
                  <button onClick={() => openRecipeEdit(p)}
                    className="w-full mt-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:opacity-80"
                    style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>
                    ✏️ Edit Recipe
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Ingredients table (shown only on inventory tab) ──── */}
      {tab === "inventory" && (
      <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
        <table className="w-full">
          <thead>
            <tr style={{ background: "rgba(200,150,90,0.06)", borderBottom: "1px solid rgba(200,150,90,0.12)" }}>
              {["Ingredient", "Stock Level", "Current / Min / Max", "Cost/Unit (KHR)", "Cost/Unit (USD)", "Supplier", "Expiry", "Status", ""].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold" style={{ color: "#8B5A3C" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((item, idx) => {
              const pct = stockPercent(item.stock, item.maxStock);
              const s = stockStatus(item.stock, item.minStock);
              const barColor = s === "critical" ? "#EF4444" : s === "low" ? "#F59E0B" : "#10B981";
              const isExpiringSoon = item.expiry && new Date(item.expiry) <= new Date(Date.now() + 3 * 86400000);
              return (
                <tr key={item.id} style={{ borderBottom: idx < filtered.length - 1 ? "1px solid rgba(200,150,90,0.07)" : "none" }}>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-sm" style={{ color: "#2C1810" }}>{item.name}</div>
                  </td>
                  <td className="px-4 py-3 w-28">
                    <div className="h-2 rounded-full mb-1" style={{ background: "rgba(200,150,90,0.12)" }}>
                      <div className="h-2 rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
                    </div>
                    <div className="text-xs" style={{ color: "#8B5A3C" }}>{pct}%</div>
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: "#2C1810" }}>
                    <span className="font-bold">{parseFloat(item.stock.toFixed(4))}</span>
                    <span style={{ color: "#8B5A3C" }}> / {item.minStock} / {item.maxStock} {item.unit}</span>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold" style={{ color: "#2C1810" }}>{formatKHR(item.cost)}</td>
                  <td className="px-4 py-3 text-xs font-medium" style={{ color: "#8B5A3C" }}>{formatUSD(item.cost)}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: "#8B5A3C" }}>{item.supplier}</td>
                  <td className="px-4 py-3 text-xs">
                    {item.expiry ? (
                      <span style={{ color: isExpiringSoon ? "#EF4444" : "#8B5A3C", fontWeight: isExpiringSoon ? 700 : 400 }}>
                        {isExpiringSoon ? "⚠️ " : ""}{item.expiry}
                      </span>
                    ) : (
                      <span style={{ color: "rgba(200,150,90,0.4)" }}>—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">{statusBadge(item)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <button onClick={() => openEditIng(item)} className="text-xs px-3 py-1.5 rounded-lg font-semibold" style={{ background: "rgba(59,130,246,0.08)", color: "#3B82F6" }}>
                        Edit
                      </button>
                      <button onClick={() => openReorder(item)} className="text-xs px-3 py-1.5 rounded-lg font-semibold" style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>
                        Reorder
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      )}

      {/* ── Edit Ingredient modal ── */}
      {editIng && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.75)" }}>
          <div className="rounded-3xl p-7 w-full max-w-md animate-fade-in" style={{ background: "#FAF3EC" }}>
            <h3 className="text-xl font-bold mb-5" style={{ color: "#2C1810" }}>Edit — {editIng.name}</h3>
            <div className="space-y-3">
              {/* Name */}
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Ingredient Name</label>
                <input value={editForm.name ?? ""} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
              </div>

              {/* Stock + Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Current Stock</label>
                  <input type="number" min="0" step="0.01" value={editForm.stock || ""}
                    onChange={e => setEditForm(f => ({ ...f, stock: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Unit</label>
                  <select value={editForm.unit ?? ""} onChange={e => setEditForm(f => ({ ...f, unit: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}>
                    {["kg", "L", "pcs", "bottle", "bags", "liters"].map(u => <option key={u}>{u}</option>)}
                  </select>
                </div>
              </div>

              {/* Min / Max stock */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Min Stock (alert)</label>
                  <input type="number" min="0" value={editForm.minStock || ""}
                    onChange={e => setEditForm(f => ({ ...f, minStock: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Max Stock</label>
                  <input type="number" min="0" value={editForm.maxStock || ""}
                    onChange={e => setEditForm(f => ({ ...f, maxStock: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                </div>
              </div>

              {/* Cost + Supplier */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Cost / Unit (KHR)</label>
                  <input type="number" min="0" value={editForm.cost || ""}
                    onChange={e => setEditForm(f => ({ ...f, cost: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Supplier</label>
                  <input value={editForm.supplier ?? ""}
                    onChange={e => setEditForm(f => ({ ...f, supplier: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                    placeholder="e.g. Ice Plus" />
                </div>
              </div>

              {/* Expiry date */}
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>
                  Expiry Date <span style={{ color: "#8B5A3C", fontWeight: 400 }}>(leave blank if no expiry)</span>
                </label>
                <input type="date" value={editForm.expiry ?? ""}
                  onChange={e => setEditForm(f => ({ ...f, expiry: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setEditIng(null)} className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Cancel</button>
              <button onClick={saveEditIng} className="flex-1 py-3 rounded-xl font-bold text-sm"
                style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }}>
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Reorder modal ── */}
      {reorderItem && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.75)" }}>
          <div className="rounded-3xl p-7 w-full max-w-sm animate-fade-in" style={{ background: "#FAF3EC" }}>
            <h3 className="text-xl font-bold mb-1" style={{ color: "#2C1810" }}>Restock — {reorderItem.name}</h3>
            <p className="text-xs mb-5" style={{ color: "#8B5A3C" }}>
              Current: <b>{reorderItem.stock} {reorderItem.unit}</b> · Max: <b>{reorderItem.maxStock} {reorderItem.unit}</b>
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Add Quantity ({reorderItem.unit})</label>
                <input
                  type="number" min="1"
                  value={reorderQty || ""}
                  onChange={e => setReorderQty(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                />
              </div>
              {reorderQty > 0 && (
                <div className="px-4 py-3 rounded-xl flex justify-between text-xs" style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)" }}>
                  <span style={{ color: "#2C1810" }}>New stock level</span>
                  <span className="font-bold" style={{ color: "#10B981" }}>{reorderItem.stock + reorderQty} {reorderItem.unit}</span>
                </div>
              )}
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setReorderItem(null)} className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Cancel</button>
              <button onClick={confirmReorder} disabled={reorderQty <= 0}
                className="flex-1 py-3 rounded-xl font-bold text-sm"
                style={reorderQty > 0
                  ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }
                  : { background: "rgba(200,150,90,0.1)", color: "rgba(139,90,60,0.35)", cursor: "not-allowed" }}>
                Confirm Restock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Ingredient modal */}
      {addModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.75)" }}>
          <div className="rounded-3xl p-7 w-full max-w-md animate-fade-in" style={{ background: "#FAF3EC" }}>
            <h3 className="text-xl font-bold mb-5" style={{ color: "#2C1810" }}>Add New Ingredient</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Name</label>
                <input value={newIngredient.name} onChange={e => setNewIngredient(n => ({ ...n, name: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                  placeholder="e.g. Oat Milk" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Unit</label>
                  <select value={newIngredient.unit} onChange={e => setNewIngredient(n => ({ ...n, unit: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}>
                    <option>kg</option><option>liters</option><option>pcs</option><option>bags</option><option>bottles</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Cost/Unit (KHR)</label>
                  <input type="number" min="0" value={newIngredient.cost || ""}
                    onChange={e => setNewIngredient(n => ({ ...n, cost: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                    placeholder="e.g. 8200" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Current</label>
                  <input type="number" min="0" value={newIngredient.stock || ""}
                    onChange={e => setNewIngredient(n => ({ ...n, stock: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Min</label>
                  <input type="number" min="0" value={newIngredient.minStock || ""}
                    onChange={e => setNewIngredient(n => ({ ...n, minStock: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Max</label>
                  <input type="number" min="0" value={newIngredient.maxStock || ""}
                    onChange={e => setNewIngredient(n => ({ ...n, maxStock: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Supplier</label>
                <input value={newIngredient.supplier} onChange={e => setNewIngredient(n => ({ ...n, supplier: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                  placeholder="e.g. Phnom Penh Dairy Co." />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setAddModal(false)} className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Cancel</button>
              <button
                disabled={!newIngredient.name.trim()}
                onClick={() => {
                  const allIds = [...MOCK_INGREDIENTS, ...customIngredients].map(i => i.id);
                  const newId  = allIds.length > 0 ? Math.max(...allIds) + 1 : 1000;
                  const ing: Ingredient = {
                    id: newId,
                    name: newIngredient.name.trim(),
                    unit: newIngredient.unit,
                    stock: newIngredient.stock,
                    minStock: newIngredient.minStock,
                    maxStock: newIngredient.maxStock,
                    cost: newIngredient.cost,
                    supplier: newIngredient.supplier,
                    expiry: null,
                  };
                  const updated = [...customIngredients, ing];
                  setCustomIng(updated);
                  lsSet("brewdesk-custom-ingredients", updated);
                  showToast(`${ing.name} added to inventory`);
                  setNewIngredient({ name: "", unit: "kg", stock: 0, minStock: 0, maxStock: 0, cost: 0, supplier: "" });
                  setAddModal(false);
                }}
                className="flex-1 py-3 rounded-xl font-bold text-sm"
                style={newIngredient.name.trim()
                  ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }
                  : { background: "rgba(200,150,90,0.1)", color: "rgba(139,90,60,0.35)", cursor: "not-allowed" }}>
                Add Ingredient
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Recipe modal ── */}
      {editProduct && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.75)" }}>
          <div className="rounded-3xl p-7 w-full max-w-md animate-fade-in" style={{ background: "#FAF3EC" }}>
            <div className="flex items-center gap-3 mb-5">
              <span className="text-3xl">{editProduct.image}</span>
              <div>
                <h3 className="text-xl font-bold" style={{ color: "#2C1810" }}>{editProduct.name}</h3>
                <p className="text-xs" style={{ color: "#8B5A3C" }}>Ingredients used per serving</p>
              </div>
            </div>

            {/* Current ingredient rows */}
            <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
              {editRows.length === 0 ? (
                <p className="text-xs text-center py-4" style={{ color: "#8B5A3C" }}>No ingredients — add one below</p>
              ) : (
                editRows.map(row => {
                  const ing = ingredients.find(i => i.id === row.ingId);
                  if (!ing) return null;
                  const { unit: dispUnit, step } = toDisplay(ing.unit);
                  return (
                    <div key={row.ingId} className="flex items-center gap-2 px-3 py-2 rounded-xl"
                      style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.15)" }}>
                      <span className="flex-1 text-sm font-semibold truncate" style={{ color: "#2C1810" }}>
                        {ing.name.replace(" (Arabica)", "")}
                      </span>
                      <input
                        type="number" min="0" step={step}
                        value={row.amt || ""}
                        onChange={e => updateAmt(row.ingId, parseFloat(e.target.value) || 0)}
                        className="w-24 px-2 py-1.5 rounded-lg text-sm text-right outline-none"
                        style={{ background: "#FAF3EC", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}
                      />
                      <span className="text-xs w-10 shrink-0 font-semibold" style={{ color: "#C8965A" }}>{dispUnit}</span>
                      <button onClick={() => removeRow(row.ingId)}
                        className="text-xs px-2 py-1 rounded-lg shrink-0"
                        style={{ color: "#EF4444", background: "rgba(239,68,68,0.08)" }}>✕</button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Add ingredient row */}
            <div className="flex items-center gap-2 mb-5 px-3 py-3 rounded-xl"
              style={{ background: "rgba(200,150,90,0.07)", border: "1px dashed rgba(200,150,90,0.3)" }}>
              <select value={addIngId} onChange={e => setAddIngId(parseInt(e.target.value))}
                className="flex-1 px-3 py-2 rounded-lg text-sm outline-none"
                style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}>
                {ingredients.filter(i => !editRows.find(r => r.ingId === i.id)).map(i => (
                  <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                ))}
              </select>
              <button onClick={addIngredientRow}
                className="px-4 py-2 rounded-lg text-sm font-semibold shrink-0"
                style={{ background: "rgba(200,150,90,0.15)", color: "#8B5A3C" }}>
                + Add
              </button>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setEditProduct(null)}
                className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>
                Cancel
              </button>
              <button onClick={saveRecipe}
                className="flex-1 py-3 rounded-xl font-bold text-sm"
                style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }}>
                Save Recipe
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 px-5 py-3 rounded-2xl font-semibold text-sm shadow-xl animate-fade-in z-50"
          style={{ background: "#2C1810", color: "#F5E6D3" }}>
          ✓ {toast}
        </div>
      )}
    </div>
  );
}
