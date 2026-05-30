"use client";
import { useState, useEffect } from "react";
import { lsGet, lsSet } from "@/lib/storage";
import { formatKHR } from "@/lib/utils";

type CartItem = { id: number; name: string; price: number; qty: number; image: string };
type SaleRecord = {
  id: number; orderNo: number; items: CartItem[];
  subtotal: number; discount: number; discountAmt: number;
  taxRate: number; tax: number; total: number;
  payment: "Cash" | "QR" | "Card"; tableNo: string; note: string; timestamp: string;
  customerId?: number; customerName?: string; pointsEarned?: number;
};

const PAY_ICON: Record<string, string> = { Cash: "💵", QR: "📱", Card: "💳" };

function fmtDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function OrdersPage() {
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [selected, setSelected] = useState<SaleRecord | null>(null);
  const [search, setSearch] = useState("");
  const [clearConfirm, setClearConfirm] = useState(false);

  useEffect(() => {
    setSales(lsGet<SaleRecord[]>("brewdesk-sales", []));
  }, []);

  const filtered = sales.filter(s =>
    String(s.orderNo).includes(search) ||
    s.tableNo.toLowerCase().includes(search.toLowerCase()) ||
    s.payment.toLowerCase().includes(search.toLowerCase())
  );

  const totalRevenue = sales.reduce((sum, s) => sum + s.total, 0);
  const totalOrders = sales.length;
  const avgOrder = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

  function clearAll() {
    lsSet("brewdesk-sales", []);
    setSales([]);
    setSelected(null);
    setClearConfirm(false);
  }

  return (
    <div className="p-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "#2C1810" }}>Order History</h1>
          <p className="text-sm mt-0.5" style={{ color: "#8B5A3C" }}>
            {totalOrders} orders · All completed sales
          </p>
        </div>
        {totalOrders > 0 && (
          clearConfirm ? (
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: "#8B5A3C" }}>Clear all records?</span>
              <button onClick={clearAll} className="px-3 py-2 rounded-xl text-xs font-bold"
                style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444" }}>Yes, clear</button>
              <button onClick={() => setClearConfirm(false)} className="px-3 py-2 rounded-xl text-xs font-semibold"
                style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Cancel</button>
            </div>
          ) : (
            <button onClick={() => setClearConfirm(true)} className="px-4 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.15)" }}>
              Clear History
            </button>
          )
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "Total Orders", value: totalOrders, icon: "🧾", color: "#2C1810" },
          { label: "Total Revenue", value: formatKHR(totalRevenue), icon: "💰", color: "#C8965A" },
          { label: "Avg. Order", value: formatKHR(avgOrder), icon: "📊", color: "#10B981" },
        ].map(s => (
          <div key={s.label} className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <div className="text-xl mb-1">{s.icon}</div>
            <div className="text-xl font-bold" style={{ color: s.color }}>{s.value}</div>
            <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-4 max-w-xs">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm">🔍</span>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by order #, table, payment…"
          className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm outline-none"
          style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }} />
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 rounded-2xl"
          style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
          <div className="text-5xl mb-3">🧾</div>
          <p className="font-semibold" style={{ color: "#2C1810" }}>No orders yet</p>
          <p className="text-sm mt-1" style={{ color: "#8B5A3C" }}>Complete a sale in POS to see records here</p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(200,150,90,0.12)", background: "rgba(200,150,90,0.05)" }}>
                {["Order #", "Date & Time", "Table", "Customer", "Items", "Payment", "Total", ""].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold" style={{ color: "#8B5A3C" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => (
                <tr key={s.id} style={{ borderBottom: i < filtered.length - 1 ? "1px solid rgba(200,150,90,0.08)" : "none" }}
                  className="hover:bg-amber-50 transition-colors">
                  <td className="px-4 py-3 font-semibold" style={{ color: "#2C1810" }}>#{s.orderNo}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: "#8B5A3C" }}>{fmtDate(s.timestamp)}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: "#8B5A3C" }}>{s.tableNo}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: "#8B5A3C" }}>
                    {s.customerName
                      ? <span className="font-semibold" style={{ color: "#C8965A" }}>👤 {s.customerName}</span>
                      : <span style={{ color: "rgba(139,90,60,0.4)" }}>—</span>}
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: "#8B5A3C" }}>
                    {s.items.reduce((n, it) => n + it.qty, 0)} item{s.items.reduce((n, it) => n + it.qty, 0) !== 1 ? "s" : ""}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="px-2 py-0.5 rounded-full font-semibold"
                      style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>
                      {PAY_ICON[s.payment]} {s.payment}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold" style={{ color: "#C8965A" }}>{formatKHR(s.total)}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => setSelected(s)} className="text-xs px-3 py-1 rounded-lg font-semibold"
                      style={{ background: "rgba(200,150,90,0.12)", color: "#8B5A3C" }}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.75)" }}>
          <div className="rounded-3xl p-7 w-full max-w-md animate-fade-in" style={{ background: "#FAF3EC" }}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold" style={{ color: "#2C1810" }}>Order #{selected.orderNo}</h3>
              <button onClick={() => setSelected(null)} className="text-lg" style={{ color: "#8B5A3C" }}>✕</button>
            </div>

            <div className="text-xs mb-4 space-y-0.5" style={{ color: "#8B5A3C" }}>
              <div>{fmtDate(selected.timestamp)}</div>
              <div>Table: {selected.tableNo} · {PAY_ICON[selected.payment]} {selected.payment}</div>
              {selected.customerName && (
                <div className="font-semibold" style={{ color: "#C8965A" }}>
                  👤 {selected.customerName} · +{selected.pointsEarned ?? 0} pts earned
                </div>
              )}
              {selected.note && <div className="italic">Note: {selected.note}</div>}
            </div>

            {/* Items */}
            <div className="rounded-2xl overflow-hidden mb-4" style={{ border: "1px solid rgba(200,150,90,0.15)" }}>
              {selected.items.map((it, i) => (
                <div key={it.id} className="flex items-center justify-between px-4 py-2.5 text-sm"
                  style={{ borderBottom: i < selected.items.length - 1 ? "1px solid rgba(200,150,90,0.08)" : "none", background: "#fff" }}>
                  <span style={{ color: "#2C1810" }}>{it.image} {it.name} <span style={{ color: "#8B5A3C" }}>×{it.qty}</span></span>
                  <span className="font-semibold" style={{ color: "#C8965A" }}>{formatKHR(it.price * it.qty)}</span>
                </div>
              ))}
            </div>

            {/* Breakdown */}
            <div className="space-y-1.5 text-sm mb-6">
              <div className="flex justify-between" style={{ color: "#8B5A3C" }}>
                <span>Subtotal</span><span>{formatKHR(selected.subtotal)}</span>
              </div>
              {selected.discountAmt > 0 && (
                <div className="flex justify-between" style={{ color: "#10B981" }}>
                  <span>Discount ({selected.discount}%)</span>
                  <span>−{formatKHR(selected.discountAmt)}</span>
                </div>
              )}
              <div className="flex justify-between" style={{ color: "#8B5A3C" }}>
                <span>Tax ({selected.taxRate}%)</span><span>{formatKHR(selected.tax)}</span>
              </div>
              <div className="flex justify-between font-bold text-base pt-2" style={{ borderTop: "1px solid rgba(200,150,90,0.15)", color: "#C8965A" }}>
                <span>Total</span><span>{formatKHR(selected.total)}</span>
              </div>
            </div>

            <button onClick={() => setSelected(null)} className="w-full py-3 rounded-xl font-semibold text-sm"
              style={{ background: "rgba(200,150,90,0.12)", color: "#8B5A3C" }}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
