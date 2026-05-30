"use client";
import { useState, useEffect } from "react";
import {
  BarChart, Bar, AreaChart, Area, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from "recharts";
import { products as MOCK_PRODUCTS } from "@/lib/data/mock";
import { formatKHR, formatKHRShort } from "@/lib/utils";
import { lsGet } from "@/lib/storage";
import { getUsdRate } from "@/lib/utils";

type CartItem = { id: number; name: string; price: number; qty: number; image: string };
type SaleRecord = {
  id: number; orderNo: number; items: CartItem[];
  subtotal: number; discount: number; discountAmt: number;
  taxRate: number; tax: number; total: number;
  payment: string; tableNo: string; note: string; timestamp: string;
};
type Product = { id: number; name: string; category: string; price: number; cost: number; stock: number; unit: string; image: string };

const HEAT_HOURS = ["6AM","8AM","10AM","12PM","2PM","4PM","6PM","8PM"];
const HEAT_DAYS  = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const HEAT_DAY_NUMS = [1,2,3,4,5,6,0]; // JS getDay() values

function hourToSlot(h: number): string | null {
  if (h >=  6 && h <  8) return "6AM";
  if (h >=  8 && h < 10) return "8AM";
  if (h >= 10 && h < 12) return "10AM";
  if (h >= 12 && h < 14) return "12PM";
  if (h >= 14 && h < 16) return "2PM";
  if (h >= 16 && h < 18) return "4PM";
  if (h >= 18 && h < 20) return "6PM";
  if (h >= 20 && h < 22) return "8PM";
  return null;
}

export default function ReportsPage() {
  const [sales, setSales]       = useState<SaleRecord[]>([]);
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS as Product[]);
  const [usdRate, setUsdRate]   = useState(4100);
  const [period, setPeriod]     = useState<"week" | "month">("month");

  useEffect(() => {
    setSales(lsGet<SaleRecord[]>("brewdesk-sales", []));
    setProducts(lsGet<Product[]>("brewdesk-products", MOCK_PRODUCTS as Product[]));
    setUsdRate(getUsdRate());
  }, []);

  const toUSD = (khr: number) => `$${(khr / usdRate).toFixed(2)}`;

  // Avg margin from products
  const avgMargin = products.length > 0
    ? products.reduce((s, p) => s + (p.price > 0 ? (p.price - p.cost) / p.price : 0), 0) / products.length
    : 0.36;

  // Last 6 months
  const last6 = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i));
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const ms = sales.filter(s => s.timestamp.slice(0, 7) === ym);
    const revenue = ms.reduce((s, r) => s + r.total, 0);
    return { month: d.toLocaleString("en-US", { month: "short" }), revenue, profit: Math.round(revenue * avgMargin), ym };
  });

  // Last 7 days
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const ds = d.toISOString().slice(0, 10);
    return {
      day: d.toLocaleDateString("en-US", { weekday: "short" }),
      revenue: sales.filter(s => s.timestamp.slice(0, 10) === ds).reduce((s, r) => s + r.total, 0),
    };
  });

  const chartData = period === "month" ? last6 : last7;
  const dataKey   = period === "month" ? "month" : "day";

  // KPIs
  const totalRevenue = last6.reduce((s, m) => s + m.revenue, 0);
  const totalProfit  = last6.reduce((s, m) => s + m.profit, 0);
  const bestMonth    = [...last6].sort((a, b) => b.revenue - a.revenue)[0];

  // Top products from all sales
  const productMap: Record<string, { sales: number; revenue: number }> = {};
  sales.forEach(r => r.items.forEach(i => {
    if (!productMap[i.name]) productMap[i.name] = { sales: 0, revenue: 0 };
    productMap[i.name].sales   += i.qty;
    productMap[i.name].revenue += i.price * i.qty;
  }));
  const topLive = Object.entries(productMap)
    .sort(([, a], [, b]) => b.revenue - a.revenue)
    .slice(0, 5)
    .map(([name, d]) => ({ name, sales: d.sales, revenue: d.revenue }));

  // ── Heatmap from real sales ─────────────────────────────────
  const heatmapLive = HEAT_DAYS.map((day, di) => {
    const dayNum = HEAT_DAY_NUMS[di];
    const row: Record<string, number> = {};
    HEAT_HOURS.forEach(h => { row[h] = 0; });
    sales.forEach(s => {
      const d = new Date(s.timestamp);
      if (d.getDay() === dayNum) {
        const slot = hourToSlot(d.getHours());
        if (slot) row[slot] += s.items.reduce((n, i) => n + i.qty, 0);
      }
    });
    return { day, ...row };
  });
  const heatMax = Math.max(1, ...heatmapLive.flatMap(r => HEAT_HOURS.map(h => (r as unknown as Record<string, number>)[h])));
  const hasHeatData = heatmapLive.some(r => HEAT_HOURS.some(h => ((r as unknown as Record<string, number>)[h]) > 0));
  function heatColor(val: number) {
    const intensity = val / heatMax;
    return `rgba(200,150,90,${0.08 + intensity * 0.82})`;
  }

  function downloadCSV() {
    const rows: (string | number)[][] = [
      ["Month", "Revenue (KHR)", "Revenue (USD)", "Profit (KHR)", "Profit (USD)", "Margin (%)"],
      ...last6.map(m => [m.month, m.revenue, (m.revenue / usdRate).toFixed(2), m.profit, (m.profit / usdRate).toFixed(2), Math.round((m.profit / (m.revenue || 1)) * 100)]),
    ];
    const csv  = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `brewdesk-report-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  const Tooltip_ = ({ active, payload, label }: any) =>
    active && payload?.length ? (
      <div className="px-3 py-2 rounded-xl text-xs shadow-lg" style={{ background: "#2C1810", color: "#F5E6D3", minWidth: 140 }}>
        <div className="font-semibold mb-1">{label}</div>
        {payload.map((p: any) => (
          <div key={p.name}>{p.name}: <b>{typeof p.value === "number" && p.value > 500 ? `${formatKHR(p.value)} / ${toUSD(p.value)}` : p.value}</b></div>
        ))}
      </div>
    ) : null;

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "#2C1810" }}>Reports & Analytics</h1>
          <p className="text-sm mt-0.5" style={{ color: "#8B5A3C" }}>
            Live data · {sales.length} total orders · All amounts in KHR (៛) and USD ($)
          </p>
        </div>
        <button onClick={downloadCSV} className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2"
          style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}>
          📥 Export CSV
        </button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "6-Month Revenue", khr: totalRevenue, icon: "💰", color: "#C8965A" },
          { label: "6-Month Profit",  khr: totalProfit,  icon: "📈", color: "#10B981" },
          { label: "Avg. Margin",     value: `${Math.round(avgMargin * 100)}%`, icon: "🎯", color: "#3B82F6" },
          {
            label: "Best Month",
            value: bestMonth?.revenue > 0 ? bestMonth.month : "—",
            sub:   bestMonth?.revenue > 0 ? `${formatKHR(bestMonth.revenue)} / ${toUSD(bestMonth.revenue)}` : "No data yet",
            icon: "🏆", color: "#F59E0B",
          },
        ].map(k => (
          <div key={k.label} className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <div className="text-xl mb-2">{k.icon}</div>
            {"khr" in k && k.khr !== undefined ? (
              <>
                <div className="text-lg font-bold leading-tight" style={{ color: k.color }}>{formatKHR(k.khr)}</div>
                <div className="text-sm font-semibold" style={{ color: "#8B5A3C" }}>{toUSD(k.khr)}</div>
              </>
            ) : "sub" in k && k.sub ? (
              <>
                <div className="text-xl font-bold" style={{ color: k.color }}>{k.value}</div>
                <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>{k.sub}</div>
              </>
            ) : (
              <div className="text-xl font-bold" style={{ color: k.color }}>{k.value}</div>
            )}
            <div className="text-xs mt-1" style={{ color: "#8B5A3C" }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* Revenue trend */}
      <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold" style={{ color: "#2C1810" }}>Revenue & Profit Trend</h3>
            <p className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>KHR primary · hover for USD equivalent</p>
          </div>
          <div className="flex gap-2">
            {(["week", "month"] as const).map(p => (
              <button key={p} onClick={() => setPeriod(p)} className="px-3 py-1.5 rounded-xl text-xs font-semibold capitalize"
                style={period === p ? { background: "#2C1810", color: "#F5E6D3" } : { background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>
                {p === "week" ? "This Week" : "6 Months"}
              </button>
            ))}
          </div>
        </div>
        {totalRevenue === 0 ? (
          <div className="flex flex-col items-center justify-center h-48">
            <div className="text-4xl mb-3">📈</div>
            <p className="text-sm font-semibold" style={{ color: "#2C1810" }}>No sales recorded yet</p>
            <p className="text-xs mt-1" style={{ color: "#8B5A3C" }}>Complete orders in POS to see revenue trends here</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData as unknown[]}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#C8965A" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#C8965A" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#10B981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(200,150,90,0.08)" vertical={false} />
              <XAxis dataKey={dataKey} tick={{ fontSize: 11, fill: "#8B5A3C" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#8B5A3C" }} axisLine={false} tickLine={false} tickFormatter={formatKHRShort} />
              <Tooltip content={<Tooltip_ />} />
              <Area type="monotone" dataKey="revenue" stroke="#C8965A" strokeWidth={2.5} fill="url(#revGrad)" name="Revenue" />
              {period === "month" && <Area type="monotone" dataKey="profit" stroke="#10B981" strokeWidth={2.5} fill="url(#profGrad)" name="Profit" />}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Bottom 3-col */}
      <div className="grid grid-cols-3 gap-4">
        {/* Top products */}
        <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
          <h3 className="font-semibold mb-4" style={{ color: "#2C1810" }}>Product Performance</h3>
          {topLive.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={topLive} layout="vertical" barSize={10}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: "#8B5A3C" }} axisLine={false} tickLine={false} width={90} />
                  <Tooltip content={<Tooltip_ />} cursor={{ fill: "rgba(200,150,90,0.06)" }} />
                  <Bar dataKey="sales" fill="#C8965A" radius={[0, 4, 4, 0]} name="Units Sold" />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-3 space-y-2">
                {topLive.map(p => (
                  <div key={p.name} className="flex items-center justify-between text-xs">
                    <span style={{ color: "#8B5A3C" }}>{p.name}</span>
                    <div className="text-right">
                      <div className="font-semibold" style={{ color: "#2C1810" }}>{formatKHR(p.revenue)}</div>
                      <div style={{ color: "#8B5A3C" }}>{toUSD(p.revenue)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-48">
              <div className="text-3xl mb-2">📦</div>
              <p className="text-xs text-center" style={{ color: "#8B5A3C" }}>No sales yet.<br/>Complete orders in POS.</p>
            </div>
          )}
        </div>

        {/* Heatmap */}
        <div className="col-span-2 rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
          <h3 className="font-semibold mb-1" style={{ color: "#2C1810" }}>Peak Hours Heatmap</h3>
          <p className="text-xs mb-4" style={{ color: "#8B5A3C" }}>Items sold by day and hour · from your real orders</p>
          {!hasHeatData ? (
            <div className="flex flex-col items-center justify-center h-40">
              <div className="text-3xl mb-2">🕐</div>
              <p className="text-sm font-semibold" style={{ color: "#2C1810" }}>No data yet</p>
              <p className="text-xs mt-1" style={{ color: "#8B5A3C" }}>Complete orders in POS to see peak patterns</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="flex mb-2 ml-10">
                {HEAT_HOURS.map(h => (
                  <div key={h} className="flex-1 text-center text-xs" style={{ color: "#8B5A3C", minWidth: 44 }}>{h}</div>
                ))}
              </div>
              {heatmapLive.map(row => (
                <div key={row.day} className="flex items-center mb-1.5">
                  <div className="w-10 text-xs font-semibold shrink-0" style={{ color: "#8B5A3C" }}>{row.day}</div>
                  {HEAT_HOURS.map(h => {
                    const val = (row as unknown as Record<string, number>)[h];
                    return (
                      <div key={h}
                        className="flex-1 h-8 rounded mx-0.5 flex items-center justify-center text-xs font-semibold transition-all hover:scale-105"
                        style={{ background: heatColor(val), color: val > heatMax * 0.5 ? "#FAF3EC" : "#8B5A3C", minWidth: 40 }}
                        title={`${row.day} ${h}: ${val} items`}>
                        {val > 0 ? val : ""}
                      </div>
                    );
                  })}
                </div>
              ))}
              <div className="flex items-center gap-2 mt-3">
                <span className="text-xs" style={{ color: "#8B5A3C" }}>Low</span>
                <div className="flex gap-0.5">
                  {[0.08,0.25,0.42,0.58,0.75,0.9].map(i => (
                    <div key={i} className="w-6 h-3 rounded" style={{ background: `rgba(200,150,90,${i})` }} />
                  ))}
                </div>
                <span className="text-xs" style={{ color: "#8B5A3C" }}>High</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
