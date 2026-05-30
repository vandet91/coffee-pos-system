"use client";
import { useState, useEffect } from "react";
import { customers as MOCK_CUSTOMERS } from "@/lib/data/mock";
import { formatKHR } from "@/lib/utils";
import { lsGet, lsSet } from "@/lib/storage";
import { getUsdRate } from "@/lib/utils";

export type Customer = {
  id: number;
  name: string;
  phone: string;
  email: string;
  points: number;
  tier: "Bronze" | "Silver" | "Gold" | "Platinum";
  visits: number;
  lastVisit: string;
  totalSpent: number;
  favoriteItem: string;
};

const tierColors: Record<string, { bg: string; color: string }> = {
  Bronze:   { bg: "rgba(180,120,60,0.12)",  color: "#B47C3C" },
  Silver:   { bg: "rgba(150,160,170,0.12)", color: "#6B7280" },
  Gold:     { bg: "rgba(245,158,11,0.12)",  color: "#D97706" },
  Platinum: { bg: "rgba(139,92,246,0.12)",  color: "#7C3AED" },
};
const tierIcon: Record<string, string> = {
  Bronze: "🥉", Silver: "🥈", Gold: "🥇", Platinum: "💎",
};

export function calcTier(points: number): Customer["tier"] {
  if (points >= 2000) return "Platinum";
  if (points >= 1000) return "Gold";
  if (points >= 500)  return "Silver";
  return "Bronze";
}

const EMPTY_FORM = { name: "", phone: "", email: "", points: 0 };

export default function CustomersPage() {
  const [list, setListRaw] = useState<Customer[]>([]);
  const [usdRate, setUsdRate] = useState(4100);

  useEffect(() => {
    const stored = lsGet<Customer[]>("brewdesk-customers", MOCK_CUSTOMERS as Customer[]);
    setListRaw(stored);
    // Seed localStorage on first visit so POS can read it immediately
    if (!localStorage.getItem("brewdesk-customers")) {
      lsSet("brewdesk-customers", MOCK_CUSTOMERS);
    }
    setUsdRate(getUsdRate());
  }, []);

  const toUSD = (khr: number) => `$${(khr / usdRate).toFixed(2)}`;

  function saveList(next: Customer[]) {
    setListRaw(next);
    lsSet("brewdesk-customers", next);
  }

  /* ── filters ── */
  const [search, setSearch] = useState("");
  const [selectedTier, setSelectedTier] = useState("All");

  /* ── modals ── */
  type ModalMode = "view" | "add" | "edit" | null;
  const [modal, setModal] = useState<ModalMode>(null);
  const [active, setActive] = useState<Customer | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const [adjPoints, setAdjPoints] = useState(0);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2000);
  }

  function openAdd() {
    setForm(EMPTY_FORM);
    setActive(null);
    setModal("add");
  }

  function openView(c: Customer) {
    setActive(c);
    setAdjPoints(0);
    setModal("view");
  }

  function openEdit(c: Customer) {
    setForm({ name: c.name, phone: c.phone, email: c.email, points: c.points });
    setActive(c);
    setModal("edit");
  }

  function submitForm() {
    if (!form.name.trim()) return;
    const pts = Number(form.points) || 0;
    const tier = calcTier(pts);

    if (modal === "edit" && active) {
      const next = list.map(c => c.id === active.id
        ? { ...c, name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(), points: pts, tier }
        : c);
      saveList(next);
      showToast("Customer updated");
    } else {
      const newC: Customer = {
        id: Date.now(),
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        points: pts,
        tier,
        visits: 0,
        lastVisit: "—",
        totalSpent: 0,
        favoriteItem: "—",
      };
      saveList([...list, newC]);
      showToast("Customer added");
    }
    setModal(null);
  }

  function applyPointsAdj() {
    if (!active || adjPoints === 0) return;
    const updated = list.map(c => {
      if (c.id !== active.id) return c;
      const newPts = Math.max(0, c.points + adjPoints);
      return { ...c, points: newPts, tier: calcTier(newPts) };
    });
    saveList(updated);
    setActive(prev => {
      if (!prev) return prev;
      const newPts = Math.max(0, prev.points + adjPoints);
      return { ...prev, points: newPts, tier: calcTier(newPts) };
    });
    setAdjPoints(0);
    showToast(`${adjPoints > 0 ? "+" : ""}${adjPoints} pts applied`);
  }

  function deleteCustomer(id: number) {
    saveList(list.filter(c => c.id !== id));
    setDeleteConfirm(null);
    setModal(null);
    showToast("Customer removed");
  }

  const filtered = list.filter(c => {
    const matchTier = selectedTier === "All" || c.tier === selectedTier;
    const matchSearch = c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search) || c.email.toLowerCase().includes(search.toLowerCase());
    return matchTier && matchSearch;
  });

  const totalRevenue = list.reduce((s, c) => s + c.totalSpent, 0);
  const avgSpend = list.length > 0 ? Math.round(totalRevenue / list.length) : 0;

  return (
    <div className="p-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "#2C1810" }}>Customer Loyalty</h1>
          <p className="text-sm mt-0.5" style={{ color: "#8B5A3C" }}>
            {list.length} customers · 1 pt per 1,000 ៛ spent
          </p>
        </div>
        <button onClick={openAdd}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2"
          style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC", boxShadow: "0 3px 12px rgba(200,150,90,0.3)" }}>
          + Add Customer
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Customers",     val: list.length, icon: "👥", mono: true },
          { label: "Total Revenue",       khr: totalRevenue, icon: "💰" },
          { label: "Avg. Lifetime Value", khr: avgSpend, icon: "📊" },
          { label: "Platinum Members",    val: list.filter(c => c.tier === "Platinum").length, icon: "💎", mono: true },
        ].map(s => (
          <div key={s.label} className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <div className="text-xl mb-1">{s.icon}</div>
            {"khr" in s && s.khr !== undefined ? (
              <>
                <div className="text-lg font-bold leading-tight" style={{ color: "#2C1810" }}>{formatKHR(s.khr)}</div>
                <div className="text-sm font-semibold" style={{ color: "#8B5A3C" }}>{toUSD(s.khr)}</div>
              </>
            ) : (
              <div className="text-xl font-bold" style={{ color: "#2C1810" }}>{s.val}</div>
            )}
            <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative max-w-xs">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm">🔍</span>
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, phone, or email…"
            className="pl-9 pr-4 py-2.5 rounded-xl text-sm outline-none w-72"
            style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
        </div>
        <div className="flex gap-2">
          {["All", "Platinum", "Gold", "Silver", "Bronze"].map(t => (
            <button key={t} onClick={() => setSelectedTier(t)}
              className="px-3 py-2 rounded-xl text-xs font-semibold transition-all"
              style={selectedTier === t
                ? { background: "#2C1810", color: "#F5E6D3" }
                : { background: "#fff", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)" }}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl"
          style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
          <div className="text-4xl mb-2">👥</div>
          <p className="font-semibold" style={{ color: "#2C1810" }}>No customers found</p>
          <p className="text-sm mt-1" style={{ color: "#8B5A3C" }}>Add a customer or clear your filter</p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
          <table className="w-full">
            <thead>
              <tr style={{ background: "rgba(200,150,90,0.06)", borderBottom: "1px solid rgba(200,150,90,0.12)" }}>
                {["Customer", "Contact", "Tier", "Points", "Visits", "Total Spent", "Last Visit", ""].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold" style={{ color: "#8B5A3C" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, idx) => {
                const tc = tierColors[c.tier];
                return (
                  <tr key={c.id} style={{ borderBottom: idx < filtered.length - 1 ? "1px solid rgba(200,150,90,0.07)" : "none" }}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                          style={{ background: tc.bg, color: tc.color }}>
                          {c.name.charAt(0)}
                        </div>
                        <div className="font-semibold text-sm" style={{ color: "#2C1810" }}>{c.name}</div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs" style={{ color: "#2C1810" }}>{c.phone || "—"}</div>
                      <div className="text-xs" style={{ color: "#8B5A3C" }}>{c.email || "—"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2.5 py-1 rounded-full font-semibold"
                        style={{ background: tc.bg, color: tc.color }}>
                        {tierIcon[c.tier]} {c.tier}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-bold" style={{ color: "#C8965A" }}>{c.points.toLocaleString()}</span>
                      <span className="text-xs ml-1" style={{ color: "#8B5A3C" }}>pts</span>
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold" style={{ color: "#2C1810" }}>{c.visits}</td>
                    <td className="px-4 py-3">
                      <div className="text-sm font-bold" style={{ color: "#2C1810" }}>{formatKHR(c.totalSpent)}</div>
                      <div className="text-xs" style={{ color: "#8B5A3C" }}>{toUSD(c.totalSpent)}</div>
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: "#8B5A3C" }}>{c.lastVisit}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => openView(c)} className="text-xs px-3 py-1.5 rounded-lg font-semibold"
                          style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>View</button>
                        <button onClick={() => openEdit(c)} className="text-xs px-3 py-1.5 rounded-lg font-semibold"
                          style={{ background: "rgba(59,130,246,0.08)", color: "#3B82F6" }}>Edit</button>
                        {deleteConfirm === c.id ? (
                          <>
                            <button onClick={() => deleteCustomer(c.id)} className="text-xs px-2 py-1.5 rounded-lg font-bold"
                              style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444" }}>Yes</button>
                            <button onClick={() => setDeleteConfirm(null)} className="text-xs px-2 py-1.5 rounded-lg"
                              style={{ background: "rgba(200,150,90,0.08)", color: "#8B5A3C" }}>No</button>
                          </>
                        ) : (
                          <button onClick={() => setDeleteConfirm(c.id)} className="text-xs px-3 py-1.5 rounded-lg font-semibold"
                            style={{ background: "rgba(239,68,68,0.06)", color: "#EF4444" }}>Del</button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Tier legend */}
      <div className="mt-5 rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
        <h3 className="font-semibold mb-3 text-sm" style={{ color: "#2C1810" }}>Loyalty Tier Requirements</h3>
        <div className="grid grid-cols-4 gap-4">
          {[
            { tier: "Bronze",   pts: "0 – 499 pts",    perk: "5% birthday discount",         icon: "🥉" },
            { tier: "Silver",   pts: "500 – 999 pts",   perk: "Free drink monthly + 8% off",  icon: "🥈" },
            { tier: "Gold",     pts: "1,000 – 1,999 pts",perk: "Free pastry weekly + 12% off",icon: "🥇" },
            { tier: "Platinum", pts: "2,000+ pts",      perk: "Priority service + 20% off",   icon: "💎" },
          ].map(t => {
            const tc = tierColors[t.tier];
            return (
              <div key={t.tier} className="p-3 rounded-xl" style={{ background: tc.bg }}>
                <div className="flex items-center gap-2 mb-1">
                  <span>{t.icon}</span>
                  <span className="font-bold text-sm" style={{ color: tc.color }}>{t.tier}</span>
                </div>
                <div className="text-xs font-semibold mb-0.5" style={{ color: "#2C1810" }}>{t.pts}</div>
                <div className="text-xs" style={{ color: "#8B5A3C" }}>{t.perk}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── View modal ── */}
      {modal === "view" && active && (() => {
        const tc = tierColors[active.tier];
        const nextTierPts = active.tier === "Bronze" ? 500 : active.tier === "Silver" ? 1000 : active.tier === "Gold" ? 2000 : null;
        const progress = nextTierPts ? Math.min((active.points / nextTierPts) * 100, 100) : 100;
        return (
          <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.75)" }}>
            <div className="rounded-3xl p-7 w-full max-w-md animate-fade-in" style={{ background: "#FAF3EC" }}>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-bold"
                    style={{ background: tc.bg, color: tc.color }}>
                    {active.name.charAt(0)}
                  </div>
                  <div>
                    <div className="text-xl font-bold" style={{ color: "#2C1810" }}>{active.name}</div>
                    <span className="text-xs px-2.5 py-1 rounded-full font-semibold"
                      style={{ background: tc.bg, color: tc.color }}>
                      {tierIcon[active.tier]} {active.tier}
                    </span>
                  </div>
                </div>
                <button onClick={() => setModal(null)} style={{ color: "#8B5A3C", fontSize: 18 }}>✕</button>
              </div>

              {/* Contact */}
              <div className="rounded-2xl p-4 mb-4 space-y-2" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
                {[
                  { label: "Phone",      val: active.phone || "—" },
                  { label: "Email",      val: active.email || "—" },
                  { label: "Last Visit", val: active.lastVisit },
                  { label: "Favorite",   val: active.favoriteItem },
                ].map(r => (
                  <div key={r.label} className="flex justify-between text-xs">
                    <span style={{ color: "#8B5A3C" }}>{r.label}</span>
                    <span className="font-semibold" style={{ color: "#2C1810" }}>{r.val}</span>
                  </div>
                ))}
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[
                  { label: "Points", val: active.points.toLocaleString(), unit: "pts", color: "#C8965A" },
                  { label: "Visits",  val: String(active.visits), unit: "times", color: "#3B82F6" },
                  { label: "Spent",   val: formatKHR(active.totalSpent), unit: toUSD(active.totalSpent), color: "#10B981" },
                ].map(s => (
                  <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: "rgba(200,150,90,0.07)" }}>
                    <div className="text-base font-bold" style={{ color: s.color }}>{s.val}</div>
                    <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>{s.unit}</div>
                    <div className="text-xs font-semibold mt-0.5" style={{ color: "#2C1810" }}>{s.label}</div>
                  </div>
                ))}
              </div>

              {/* Points progress */}
              {nextTierPts && (
                <div className="mb-4">
                  <div className="flex justify-between text-xs mb-1" style={{ color: "#8B5A3C" }}>
                    <span>{active.points} pts</span>
                    <span>{nextTierPts - active.points} pts to next tier</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(200,150,90,0.15)" }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: tc.color }} />
                  </div>
                </div>
              )}

              {/* Manual points adjustment */}
              <div className="rounded-2xl p-4 mb-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
                <div className="text-xs font-semibold mb-2" style={{ color: "#2C1810" }}>Adjust Points Manually</div>
                <div className="flex gap-2">
                  <input type="number" value={adjPoints || ""}
                    onChange={e => setAdjPoints(parseInt(e.target.value) || 0)}
                    placeholder="e.g. +50 or -20"
                    className="flex-1 px-3 py-2 rounded-xl text-sm outline-none"
                    style={{ background: "#FAF3EC", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                  <button onClick={applyPointsAdj}
                    disabled={adjPoints === 0}
                    className="px-4 py-2 rounded-xl text-xs font-bold"
                    style={adjPoints !== 0
                      ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }
                      : { background: "rgba(200,150,90,0.1)", color: "rgba(139,90,60,0.35)", cursor: "not-allowed" }}>
                    Apply
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={() => openEdit(active)}
                  className="flex-1 py-3 rounded-xl font-semibold text-sm"
                  style={{ background: "rgba(59,130,246,0.1)", color: "#3B82F6" }}>
                  ✏️ Edit
                </button>
                <button onClick={() => setDeleteConfirm(active.id)}
                  className="py-3 px-4 rounded-xl font-semibold text-sm"
                  style={{ background: "rgba(239,68,68,0.08)", color: "#EF4444" }}>
                  🗑
                </button>
                <button onClick={() => setModal(null)}
                  className="flex-1 py-3 rounded-xl font-semibold text-sm"
                  style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>
                  Close
                </button>
              </div>
              {deleteConfirm === active.id && (
                <div className="mt-3 flex items-center justify-between px-3 py-2 rounded-xl"
                  style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.15)" }}>
                  <span className="text-xs" style={{ color: "#EF4444" }}>Delete {active.name}?</span>
                  <div className="flex gap-2">
                    <button onClick={() => deleteCustomer(active.id)}
                      className="text-xs px-3 py-1 rounded-lg font-bold"
                      style={{ background: "rgba(239,68,68,0.15)", color: "#EF4444" }}>Yes</button>
                    <button onClick={() => setDeleteConfirm(null)}
                      className="text-xs px-3 py-1 rounded-lg"
                      style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>No</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ── Add / Edit modal ── */}
      {(modal === "add" || modal === "edit") && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.75)" }}>
          <div className="rounded-3xl p-7 w-full max-w-sm animate-fade-in" style={{ background: "#FAF3EC" }}>
            <h3 className="text-xl font-bold mb-5" style={{ color: "#2C1810" }}>
              {modal === "edit" ? `Edit — ${active?.name}` : "Add New Customer"}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Full Name *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Sophea Phal"
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Phone</label>
                <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                  placeholder="e.g. 012-234-5678"
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Email</label>
                <input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="e.g. name@gmail.com"
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "#2C1810" }}>Starting Points</label>
                <input type="number" min="0" value={form.points || ""}
                  onChange={e => setForm(f => ({ ...f, points: parseInt(e.target.value) || 0 }))}
                  placeholder="0"
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
                {form.points > 0 && (
                  <div className="text-xs mt-1" style={{ color: "#8B5A3C" }}>
                    Tier: {tierIcon[calcTier(form.points)]} {calcTier(form.points)}
                  </div>
                )}
              </div>
            </div>
            {!form.name.trim() && (
              <div className="mt-2 text-xs" style={{ color: "rgba(239,68,68,0.8)" }}>Name is required.</div>
            )}
            <div className="flex gap-3 mt-6">
              <button onClick={() => setModal(null)} className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Cancel</button>
              <button onClick={submitForm} disabled={!form.name.trim()}
                className="flex-1 py-3 rounded-xl font-bold text-sm"
                style={form.name.trim()
                  ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }
                  : { background: "rgba(200,150,90,0.1)", color: "rgba(139,90,60,0.35)", cursor: "not-allowed" }}>
                {modal === "edit" ? "Save Changes" : "Add Customer"}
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
