"use client";
import { useState, useEffect } from "react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid,
} from "recharts";
import { products as MOCK_PRODUCTS, aiInsights } from "@/lib/data/mock";
import { formatKHR } from "@/lib/utils";
import { lsGet } from "@/lib/storage";
import { getUsdRate } from "@/lib/utils";

type CartItem = { id: number; name: string; price: number; qty: number; image: string };
type SaleRecord = {
  id: number; orderNo: number; items: CartItem[];
  subtotal: number; discount: number; discountAmt: number;
  taxRate: number; tax: number; total: number;
  payment: string; tableNo: string; note: string; timestamp: string;
  customerName?: string;
};
type Product = { id: number; name: string; category: string; price: number; cost: number; image: string; stock: number; unit: string };
type Staff  = { id: number; name: string; role: string; active: boolean };

const CATEGORY_COLORS: Record<string, string> = {
  Coffee: "#C8965A", Tea: "#10B981", Smoothies: "#3B82F6",
  Desserts: "#F59E0B", Snacks: "#8B5CF6",
};
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function DashboardPage() {
  const [sales, setSales]         = useState<SaleRecord[]>([]);
  const [products, setProducts]   = useState<Product[]>(MOCK_PRODUCTS as Product[]);
  const [usdRate, setUsdRate]     = useState(4100);
  const [managerName, setManagerName] = useState("Manager");
  const [dateStr, setDateStr]     = useState("");

  useEffect(() => {
    setSales(lsGet<SaleRecord[]>("brewdesk-sales", []));
    setProducts(lsGet<Product[]>("brewdesk-products", MOCK_PRODUCTS as Product[]));
    setUsdRate(getUsdRate());
    const staff = lsGet<Staff[]>("brewdesk-staff", []);
    const mgr = staff.find(s => s.role === "Manager" && s.active) ?? staff.find(s => s.role === "Manager");
    if (mgr) setManagerName(mgr.name);
    setDateStr(new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }));
  }, []);

  const toUSD = (khr: number) => `$${(khr / usdRate).toFixed(2)}`;

  // ── Today's stats ──────────────────────────────────────────
  const today = new Date().toISOString().slice(0, 10);
  const todaySales   = sales.filter(s => s.timestamp.slice(0, 10) === today);
  const todayRevenue = todaySales.reduce((s, r) => s + r.total, 0);
  const todayOrders  = todaySales.length;
  const todayItems   = todaySales.reduce((s, r) => s + r.items.reduce((n, i) => n + i.qty, 0), 0);
  const avgMargin    = products.length > 0
    ? products.reduce((s, p) => s + (p.price > 0 ? (p.price - p.cost) / p.price : 0), 0) / products.length
    : 0.36;
  const todayProfit  = Math.round(todayRevenue * avgMargin);

  // ── Hourly chart (today) ────────────────────────────────────
  const hourlyLive = Array.from({ length: 18 }, (_, i) => {
    const h = i + 6;
    return {
      hour: h < 12 ? `${h}AM` : h === 12 ? "12PM" : `${h - 12}PM`,
      orders: todaySales.filter(s => new Date(s.timestamp).getHours() === h).length,
    };
  });
  const peakHour = hourlyLive.reduce((m, h) => h.orders > m.orders ? h : m, hourlyLive[0]);

  // ── Category breakdown (today) ──────────────────────────────
  const catMap: Record<string, number> = {};
  todaySales.forEach(r => r.items.forEach(i => {
    const cat = products.find(p => p.id === i.id)?.category ?? "Other";
    catMap[cat] = (catMap[cat] || 0) + i.price * i.qty;
  }));
  const catTotal = Object.values(catMap).reduce((s, v) => s + v, 0);
  const categoryLive = Object.entries(catMap).map(([name, val]) => ({
    name, value: catTotal > 0 ? Math.round((val / catTotal) * 100) : 0,
    color: CATEGORY_COLORS[name] ?? "#C8965A",
  }));

  // ── Weekly revenue (last 7 days) ────────────────────────────
  const weeklyLive = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const dayStr = d.toISOString().slice(0, 10);
    return {
      day: DAYS[d.getDay()],
      revenue: sales.filter(s => s.timestamp.slice(0, 10) === dayStr).reduce((s, r) => s + r.total, 0),
    };
  });

  // ── Top products (all time) ─────────────────────────────────
  const qtyMap: Record<string, number> = {};
  sales.forEach(r => r.items.forEach(i => { qtyMap[i.name] = (qtyMap[i.name] || 0) + i.qty; }));
  const topLive = Object.entries(qtyMap).sort(([, a], [, b]) => b - a).slice(0, 5)
    .map(([name, sold]) => ({ name, sales: sold }));

  // ── Low stock (from products) ───────────────────────────────
  const lowStockList = products.filter(p => p.stock < 10).sort((a, b) => a.stock - b.stock);

  // ── Recent orders ───────────────────────────────────────────
  const recentSales = sales.slice(0, 5);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const Tooltip_ = ({ active, payload, label }: any) =>
    active && payload?.length ? (
      <div className="px-3 py-2 rounded-xl text-xs shadow-lg" style={{ background: "#2C1810", color: "#F5E6D3" }}>
        <div className="font-semibold mb-1">{label}</div>
        {payload.map((p: any) => (
          <div key={p.name}>{p.name}: <b>{typeof p.value === "number" && p.value > 100 ? `${formatKHR(p.value)} / ${toUSD(p.value)}` : p.value}</b></div>
        ))}
      </div>
    ) : null;

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "#2C1810" }}>{greeting}, {managerName} ☕</h1>
          <p className="text-sm mt-0.5" style={{ color: "#8B5A3C" }}>
            {dateStr || "Today"} · {todayOrders} orders today
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs px-3 py-1.5 rounded-full font-medium" style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>
            1 USD = {usdRate.toLocaleString()} ៛
          </div>
          {lowStockList.length > 0 && (
            <div className="text-xs px-3 py-1.5 rounded-full font-medium" style={{ background: "rgba(239,68,68,0.1)", color: "#EF4444" }}>
              ⚠️ {lowStockList.length} low stock
            </div>
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Today's Revenue", khr: todayRevenue, icon: "💰", color: "#C8965A", bg: "rgba(200,150,90,0.12)",  sub: `${todayOrders} orders` },
          { label: "Orders Today",    num: todayOrders,  icon: "🧾", color: "#3B82F6", bg: "rgba(59,130,246,0.1)",   sub: todayOrders > 0 ? `Avg ${formatKHR(Math.round(todayRevenue / todayOrders))}` : "No orders yet" },
          { label: "Items Sold",      num: todayItems,   icon: "☕", color: "#10B981", bg: "rgba(16,185,129,0.1)",   sub: `${products.length} products total` },
          { label: "Est. Profit",     khr: todayProfit,  icon: "📈", color: "#8B5CF6", bg: "rgba(139,92,246,0.1)",  sub: `${Math.round(avgMargin * 100)}% avg margin` },
        ].map(c => (
          <div key={c.label} className="card-hover rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)", boxShadow: "0 2px 12px rgba(44,24,16,0.05)" }}>
            <div className="flex items-start justify-between mb-3">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center text-xl" style={{ background: c.bg }}>{c.icon}</div>
              <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: c.bg, color: c.color }}>{c.sub}</span>
            </div>
            {"khr" in c ? (
              <>
                <div className="text-2xl font-bold" style={{ color: "#2C1810" }}>{formatKHR(c.khr!)}</div>
                <div className="text-sm font-semibold mt-0.5" style={{ color: "#8B5A3C" }}>{toUSD(c.khr!)}</div>
              </>
            ) : (
              <div className="text-2xl font-bold mb-0.5" style={{ color: "#2C1810" }}>{c.num}</div>
            )}
            <div className="text-xs font-medium mt-1" style={{ color: "#8B5A3C" }}>{c.label}</div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)", boxShadow: "0 2px 12px rgba(44,24,16,0.05)" }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold" style={{ color: "#2C1810" }}>Today's Orders by Hour</h3>
              <p className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>
                {todayOrders > 0 ? `Peak: ${peakHour.hour} · ${peakHour.orders} orders` : "No orders today yet"}
              </p>
            </div>
            <span className="text-xs px-2 py-1 rounded-full font-medium" style={{ background: "rgba(200,150,90,0.12)", color: "#C8965A" }}>Live</span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={hourlyLive} barSize={14}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(200,150,90,0.1)" vertical={false} />
              <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#8B5A3C" }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip content={<Tooltip_ />} cursor={{ fill: "rgba(200,150,90,0.08)" }} />
              <Bar dataKey="orders" fill="#C8965A" radius={[4, 4, 0, 0]} name="Orders" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)", boxShadow: "0 2px 12px rgba(44,24,16,0.05)" }}>
          <h3 className="font-semibold mb-1" style={{ color: "#2C1810" }}>Sales by Category</h3>
          <p className="text-xs mb-3" style={{ color: "#8B5A3C" }}>Today's breakdown</p>
          {categoryLive.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={130}>
                <PieChart>
                  <Pie data={categoryLive} cx="50%" cy="50%" innerRadius={38} outerRadius={60} dataKey="value" paddingAngle={2}>
                    {categoryLive.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip formatter={(v) => `${v}%`} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1 mt-1">
                {categoryLive.map(c => (
                  <div key={c.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: c.color }} />
                      <span style={{ color: "#8B5A3C" }}>{c.name}</span>
                    </div>
                    <span className="font-semibold" style={{ color: "#2C1810" }}>{c.value}%</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-40">
              <div className="text-3xl mb-2">📊</div>
              <p className="text-xs" style={{ color: "#8B5A3C" }}>No sales today yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)", boxShadow: "0 2px 12px rgba(44,24,16,0.05)" }}>
          <h3 className="font-semibold mb-1" style={{ color: "#2C1810" }}>Weekly Revenue</h3>
          <p className="text-xs mb-3" style={{ color: "#8B5A3C" }}>Last 7 days · KHR</p>
          <ResponsiveContainer width="100%" height={120}>
            <LineChart data={weeklyLive}>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#8B5A3C" }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip content={<Tooltip_ />} />
              <Line type="monotone" dataKey="revenue" stroke="#C8965A" strokeWidth={2.5} dot={{ fill: "#C8965A", r: 3 }} name="Revenue" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)", boxShadow: "0 2px 12px rgba(44,24,16,0.05)" }}>
          <h3 className="font-semibold mb-3" style={{ color: "#2C1810" }}>Top Products</h3>
          {topLive.length > 0 ? (
            <div className="space-y-2.5">
              {topLive.map((p, i) => (
                <div key={p.name} className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded text-xs flex items-center justify-center font-bold shrink-0"
                    style={{ background: i === 0 ? "#C8965A" : "rgba(200,150,90,0.1)", color: i === 0 ? "#FAF3EC" : "#8B5A3C" }}>
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold truncate" style={{ color: "#2C1810" }}>{p.name}</span>
                      <span className="text-xs ml-1 shrink-0" style={{ color: "#8B5A3C" }}>{p.sales} sold</span>
                    </div>
                    <div className="h-1 rounded-full mt-0.5" style={{ background: "rgba(200,150,90,0.15)" }}>
                      <div className="h-1 rounded-full" style={{ width: `${(p.sales / topLive[0].sales) * 100}%`, background: "#C8965A" }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-24">
              <p className="text-xs text-center" style={{ color: "#8B5A3C" }}>No sales data yet.<br/>Complete orders in POS.</p>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl p-4" style={{ background: "linear-gradient(135deg,rgba(44,24,16,0.97),rgba(61,35,20,0.97))", border: "1px solid rgba(200,150,90,0.2)" }}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">🤖</span>
              <span className="text-xs font-semibold" style={{ color: "#C8965A" }}>AI Insight</span>
              <div className="w-1.5 h-1.5 rounded-full bg-green-400 ml-auto" />
            </div>
            <p className="text-xs leading-relaxed mb-2" style={{ color: "rgba(245,230,211,0.8)" }}>{aiInsights[0].description}</p>
            <div className="text-xs font-semibold" style={{ color: "#10B981" }}>{aiInsights[0].impact}</div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: "#fff", border: lowStockList.length > 0 ? "1px solid rgba(239,68,68,0.2)" : "1px solid rgba(200,150,90,0.12)" }}>
            <div className="flex items-center gap-2 mb-2">
              <span>⚠️</span>
              <span className="text-xs font-semibold" style={{ color: lowStockList.length > 0 ? "#EF4444" : "#8B5A3C" }}>Low Stock Alerts</span>
              <span className="ml-auto text-xs px-1.5 py-0.5 rounded-full font-bold"
                style={{ background: lowStockList.length > 0 ? "rgba(239,68,68,0.1)" : "rgba(200,150,90,0.1)", color: lowStockList.length > 0 ? "#EF4444" : "#8B5A3C" }}>
                {lowStockList.length}
              </span>
            </div>
            {lowStockList.length > 0 ? (
              <div className="space-y-1.5">
                {lowStockList.slice(0, 3).map(p => (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <span className="truncate" style={{ color: "#2C1810" }}>{p.name}</span>
                    <span className="font-semibold shrink-0 ml-2" style={{ color: p.stock === 0 ? "#EF4444" : "#F59E0B" }}>
                      {p.stock} {p.unit}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs" style={{ color: "#10B981" }}>✓ All products well stocked</p>
            )}
          </div>
        </div>
      </div>

      {/* Recent orders */}
      <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)", boxShadow: "0 2px 12px rgba(44,24,16,0.05)" }}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold" style={{ color: "#2C1810" }}>Recent Orders</h3>
          <a href="/orders" className="text-xs font-medium" style={{ color: "#C8965A" }}>View all →</a>
        </div>
        {recentSales.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-3xl mb-2">🧾</div>
            <p className="text-sm" style={{ color: "#8B5A3C" }}>No orders yet — complete a sale in POS to see them here</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: "2px solid rgba(200,150,90,0.1)" }}>
                  {["Order #", "Time", "Items", "Total (KHR)", "Total (USD)", "Payment", "Table"].map(h => (
                    <th key={h} className="pb-2 text-left text-xs font-semibold" style={{ color: "#8B5A3C" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentSales.map((o, idx) => (
                  <tr key={o.id} style={{ borderBottom: idx < recentSales.length - 1 ? "1px solid rgba(200,150,90,0.07)" : "none" }}>
                    <td className="py-2.5 font-mono text-xs font-semibold" style={{ color: "#C8965A" }}>#{o.orderNo}</td>
                    <td className="py-2.5 text-xs" style={{ color: "#8B5A3C" }}>
                      {new Date(o.timestamp).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2.5 text-xs max-w-[160px] truncate" style={{ color: "#2C1810" }}>
                      {o.items.map(i => i.name).join(", ")}
                    </td>
                    <td className="py-2.5 text-xs font-bold" style={{ color: "#2C1810" }}>{formatKHR(o.total)}</td>
                    <td className="py-2.5 text-xs" style={{ color: "#8B5A3C" }}>{toUSD(o.total)}</td>
                    <td className="py-2.5">
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{
                        background: o.payment === "Cash" ? "rgba(16,185,129,0.1)" : o.payment === "QR" ? "rgba(59,130,246,0.1)" : "rgba(139,92,246,0.1)",
                        color:      o.payment === "Cash" ? "#10B981"              : o.payment === "QR" ? "#3B82F6"               : "#8B5CF6",
                      }}>{o.payment}</span>
                    </td>
                    <td className="py-2.5 text-xs" style={{ color: "#8B5A3C" }}>{o.tableNo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
