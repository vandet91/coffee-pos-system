"use client";
import { useState, useEffect } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { products as MOCK_PRODUCTS, customers as MOCK_CUSTOMERS } from "@/lib/data/mock";
import { formatKHR } from "@/lib/utils";
import { lsGet } from "@/lib/storage";
import { getUsdRate } from "@/lib/utils";

type CartItem = { id: number; name: string; price: number; qty: number; image: string };
type SaleRecord = {
  id: number; orderNo: number; items: CartItem[];
  subtotal: number; tax: number; total: number; taxRate: number;
  payment: string; tableNo: string; note: string; timestamp: string;
  customerName?: string;
};
type Product  = { id: number; name: string; category: string; price: number; cost: number; stock: number; unit: string };
type Customer = { id: number; name: string; tier: string; points: number; visits: number; totalSpent: number };

type Insight = {
  id: number; type: string; priority: "high" | "medium" | "low";
  icon: string; title: string; description: string; action: string; impact: string;
};

const typeColors: Record<string, { bg: string; color: string; label: string }> = {
  trend:       { bg: "rgba(59,130,246,0.1)",  color: "#3B82F6", label: "Trend" },
  waste:       { bg: "rgba(16,185,129,0.1)",  color: "#10B981", label: "Waste" },
  stock:       { bg: "rgba(239,68,68,0.1)",   color: "#EF4444", label: "Stock" },
  opportunity: { bg: "rgba(245,158,11,0.1)",  color: "#F59E0B", label: "Opportunity" },
  forecast:    { bg: "rgba(139,92,246,0.1)",  color: "#8B5CF6", label: "Forecast" },
  analysis:    { bg: "rgba(200,150,90,0.12)", color: "#C8965A", label: "Analysis" },
  loyalty:     { bg: "rgba(16,185,129,0.1)",  color: "#10B981", label: "Loyalty" },
};
const priorityMap = {
  high:   { bg: "rgba(239,68,68,0.12)",   color: "#EF4444" },
  medium: { bg: "rgba(245,158,11,0.12)",  color: "#F59E0B" },
  low:    { bg: "rgba(16,185,129,0.12)",  color: "#10B981" },
};

function generateInsights(sales: SaleRecord[], products: Product[], customers: Customer[]): Insight[] {
  const list: Insight[] = [];
  let id = 1;

  const avgMargin = products.length > 0
    ? products.reduce((s, p) => s + (p.price > 0 ? (p.price - p.cost) / p.price : 0), 0) / products.length
    : 0;

  // ── Top product ─────────────────────────────────────────────
  const qtyMap: Record<string, number> = {};
  sales.forEach(r => r.items.forEach(i => { qtyMap[i.name] = (qtyMap[i.name] || 0) + i.qty; }));
  const topEntries = Object.entries(qtyMap).sort(([, a], [, b]) => b - a);
  if (topEntries.length > 0) {
    const [topName, topQty] = topEntries[0];
    list.push({
      id: id++, type: "trend", priority: "high", icon: "🏆",
      title: `${topName} is Your Best Seller`,
      description: `${topName} has been ordered ${topQty} time${topQty > 1 ? "s" : ""}, making it your most popular item. It drives consistent revenue.`,
      action: "Feature it on your menu board and consider a combo deal to increase average order value.",
      impact: `${topQty} units sold`,
    });
  }

  // ── Revenue trend ────────────────────────────────────────────
  const today = new Date().toISOString().slice(0, 10);
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - i);
    return d.toISOString().slice(0, 10);
  });
  const thisWeekRev  = sales.filter(s => last7.includes(s.timestamp.slice(0, 10))).reduce((s, r) => s + r.total, 0);
  const prev7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 7 - i);
    return d.toISOString().slice(0, 10);
  });
  const lastWeekRev = sales.filter(s => prev7.includes(s.timestamp.slice(0, 10))).reduce((s, r) => s + r.total, 0);

  if (thisWeekRev > 0 || lastWeekRev > 0) {
    const changePct = lastWeekRev > 0 ? Math.round(((thisWeekRev - lastWeekRev) / lastWeekRev) * 100) : 100;
    const up = changePct >= 0;
    list.push({
      id: id++, type: "trend", priority: up ? "low" : "high", icon: up ? "📈" : "📉",
      title: `Revenue ${up ? "Up" : "Down"} ${Math.abs(changePct)}% This Week`,
      description: `This week's revenue is ${formatKHR(thisWeekRev)} vs ${formatKHR(lastWeekRev)} last week — a ${up ? "+" : ""}${changePct}% change.`,
      action: up ? "Maintain momentum by promoting top sellers during peak hours." : "Review pricing and run a limited-time promotion to boost sales.",
      impact: `${up ? "+" : ""}${changePct}% vs last week`,
    });
  }

  // ── Low stock ────────────────────────────────────────────────
  const lowStock = products.filter(p => p.stock < 10).sort((a, b) => a.stock - b.stock);
  if (lowStock.length > 0) {
    const criticalNames = lowStock.slice(0, 3).map(p => `${p.name} (${p.stock})`).join(", ");
    list.push({
      id: id++, type: "stock", priority: lowStock.some(p => p.stock === 0) ? "high" : "medium", icon: "⚠️",
      title: `${lowStock.length} Product${lowStock.length > 1 ? "s" : ""} Running Low`,
      description: `${criticalNames}${lowStock.length > 3 ? ` and ${lowStock.length - 3} more` : ""} — restock soon to avoid losing sales.`,
      action: "Go to Inventory → Reorder to replenish stock before you run out.",
      impact: `${lowStock.filter(p => p.stock === 0).length} out of stock`,
    });
  } else if (products.length > 0) {
    list.push({
      id: id++, type: "stock", priority: "low", icon: "✅",
      title: "All Products Well Stocked",
      description: `All ${products.length} products have sufficient stock levels. No restocking needed right now.`,
      action: "Set up low-stock alerts in Inventory to stay proactive.",
      impact: "No stockouts",
    });
  }

  // ── Margin analysis ──────────────────────────────────────────
  if (products.length > 0) {
    const lowMarginProducts = products.filter(p => p.price > 0 && (p.price - p.cost) / p.price < 0.4);
    list.push({
      id: id++, type: "analysis", priority: lowMarginProducts.length > 3 ? "high" : "medium", icon: "💡",
      title: `Avg Margin ${Math.round(avgMargin * 100)}% · ${lowMarginProducts.length} Low-Margin Items`,
      description: `Your overall average profit margin is ${Math.round(avgMargin * 100)}%.${lowMarginProducts.length > 0 ? ` ${lowMarginProducts.map(p => p.name).slice(0, 2).join(", ")} have margins below 40%.` : " That's a healthy level."}`,
      action: lowMarginProducts.length > 0 ? "Consider raising prices on low-margin products by 5–10% to boost profitability." : "Maintain pricing discipline and review costs quarterly.",
      impact: lowMarginProducts.length > 0 ? `${lowMarginProducts.length} products below 40% margin` : "Healthy margins",
    });
  }

  // ── Customer loyalty ─────────────────────────────────────────
  if (customers.length > 0) {
    const premium = customers.filter(c => c.tier === "Gold" || c.tier === "Platinum");
    const bronze  = customers.filter(c => c.tier === "Bronze");
    const pct = Math.round((premium.length / customers.length) * 100);
    list.push({
      id: id++, type: "loyalty", priority: bronze.length > premium.length ? "medium" : "low", icon: "👥",
      title: `${pct}% of Customers Are Premium Tier`,
      description: `You have ${premium.length} Gold/Platinum customers out of ${customers.length} total. Bronze customers (${bronze.length}) have the most growth potential.`,
      action: bronze.length > 0 ? `Target your ${bronze.length} Bronze customers with a "double points" weekend to push them to Silver tier.` : "Run a referral program to attract new customers.",
      impact: `${premium.length} premium · ${bronze.length} Bronze to nurture`,
    });
  }

  // ── Peak day insight ─────────────────────────────────────────
  if (sales.length >= 3) {
    const dayCount: Record<string, number> = {};
    const dayNames = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
    sales.forEach(s => {
      const dn = dayNames[new Date(s.timestamp).getDay()];
      dayCount[dn] = (dayCount[dn] || 0) + 1;
    });
    const peakDay = Object.entries(dayCount).sort(([, a], [, b]) => b - a)[0];
    if (peakDay) {
      list.push({
        id: id++, type: "opportunity", priority: "medium", icon: "🕐",
        title: `${peakDay[0]} is Your Busiest Day`,
        description: `${peakDay[0]} consistently has the highest order volume with ${peakDay[1]} order${peakDay[1] > 1 ? "s" : ""} recorded. Plan staff and stock accordingly.`,
        action: `Schedule extra staff and pre-prepare popular items on ${peakDay[0]} mornings to handle the rush.`,
        impact: `${peakDay[1]} orders on ${peakDay[0]}`,
      });
    }
  }

  // ── Payment method ───────────────────────────────────────────
  if (sales.length >= 3) {
    const payMap: Record<string, number> = {};
    sales.forEach(s => { payMap[s.payment] = (payMap[s.payment] || 0) + 1; });
    const topPay = Object.entries(payMap).sort(([, a], [, b]) => b - a)[0];
    if (topPay) {
      const pct = Math.round((topPay[1] / sales.length) * 100);
      list.push({
        id: id++, type: "analysis", priority: "low", icon: "💳",
        title: `${topPay[0]} is Most Used Payment (${pct}%)`,
        description: `${pct}% of your orders are paid by ${topPay[0]}. ${topPay[0] === "Cash" ? "Cash handling adds time at checkout." : topPay[0] === "QR" ? "QR payments are fast and zero-fee." : "Card payments may incur processing fees."}`,
        action: topPay[0] === "Cash" ? "Encourage QR payment with a small discount to speed up checkout." : "Your payment mix is efficient — keep it up.",
        impact: `${topPay[1]} of ${sales.length} orders`,
      });
    }
  }

  // ── Today's performance ──────────────────────────────────────
  const todaySales = sales.filter(s => s.timestamp.slice(0, 10) === today);
  if (todaySales.length > 0) {
    const todayRev = todaySales.reduce((s, r) => s + r.total, 0);
    list.push({
      id: id++, type: "forecast", priority: "low", icon: "☀️",
      title: `Today: ${todaySales.length} Orders · ${formatKHR(todayRev)}`,
      description: `You've completed ${todaySales.length} order${todaySales.length > 1 ? "s" : ""} today, generating ${formatKHR(todayRev)} in revenue so far.`,
      action: "Check the Dashboard for live hourly breakdowns and push promotions during slow hours.",
      impact: `${formatKHR(todayRev)} today`,
    });
  }

  // If no sales at all, add a getting-started insight
  if (sales.length === 0) {
    list.push({
      id: id++, type: "opportunity", priority: "high", icon: "🚀",
      title: "Start Collecting Data",
      description: "Complete your first sale in the POS to unlock real AI-powered insights based on your actual business performance.",
      action: "Go to POS / Cashier and complete a sale to begin tracking.",
      impact: "Insights unlock after first sale",
    });
  }

  return list;
}

export default function AIInsightsPage() {
  const [sales, setSales]         = useState<SaleRecord[]>([]);
  const [products, setProducts]   = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [usdRate, setUsdRate]     = useState(4100);
  const [dismissed, setDismissed] = useState<number[]>([]);
  const [applied, setApplied]     = useState<number[]>([]);
  const [activeFilter, setActiveFilter] = useState("all");
  const [toast, setToast]         = useState("");

  useEffect(() => {
    setSales(lsGet<SaleRecord[]>("brewdesk-sales", []));
    setProducts(lsGet<Product[]>("brewdesk-products", MOCK_PRODUCTS as Product[]));
    setCustomers(lsGet<Customer[]>("brewdesk-customers", MOCK_CUSTOMERS as Customer[]));
    setUsdRate(getUsdRate());
    setDismissed(lsGet<number[]>("brewdesk-insights-dismissed", []));
    setApplied(lsGet<number[]>("brewdesk-insights-applied", []));
  }, []);

  const toUSD = (khr: number) => `$${(khr / usdRate).toFixed(2)}`;

  // ── Derived values ────────────────────────────────────────────
  const avgMargin = products.length > 0
    ? products.reduce((s, p) => s + (p.price > 0 ? (p.price - p.cost) / p.price : 0), 0) / products.length
    : 0;

  const lowStockCount = products.filter(p => p.stock < 10).length;
  const outOfStockCount = products.filter(p => p.stock === 0).length;

  // Health score
  const marginScore  = Math.min(40, Math.round((avgMargin / 0.65) * 40));
  const stockScore   = products.length > 0 ? Math.round((products.filter(p => p.stock > 10).length / products.length) * 30) : 30;
  const premiumCusts = customers.filter(c => c.tier === "Gold" || c.tier === "Platinum").length;
  const loyalScore   = customers.length > 0 ? Math.round((premiumCusts / customers.length) * 30) : 0;
  const healthScore  = marginScore + stockScore + loyalScore;

  const wasteIndex  = outOfStockCount === 0 ? "Low" : outOfStockCount <= 2 ? "Medium" : "High";
  const invRisk     = lowStockCount   === 0 ? "Low" : lowStockCount   <= 2 ? "Medium" : "High";

  // Forecast chart (last 7 days actual + next 3 days predicted)
  const dayNames = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const last7Actual = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const ds = d.toISOString().slice(0, 10);
    return { day: d.toLocaleDateString("en-US", { weekday: "short" }), actual: sales.filter(s => s.timestamp.slice(0, 10) === ds).length, forecast: null };
  });
  const avgOrders = last7Actual.reduce((s, d) => s + d.actual, 0) / 7;
  const recentAvg = last7Actual.slice(-3).reduce((s, d) => s + d.actual, 0) / 3;
  const trendMult = avgOrders > 0 ? recentAvg / avgOrders : 1;
  const next3Forecast = Array.from({ length: 3 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() + i + 1);
    const dow = d.getDay();
    const weekendBoost = dow === 0 || dow === 6 ? 1.25 : 1.0;
    return { day: d.toLocaleDateString("en-US", { weekday: "short" }), actual: null, forecast: Math.max(1, Math.round(avgOrders * trendMult * weekendBoost)) };
  });
  const forecastChart = [...last7Actual, ...next3Forecast];

  // Generated insights
  const allInsights = generateInsights(sales, products, customers);
  const visible = allInsights.filter(i =>
    !dismissed.includes(i.id) &&
    (activeFilter === "all" || i.priority === activeFilter || i.type === activeFilter)
  );

  function applyInsight(id: number, title: string) {
    const next = [...applied, id];
    setApplied(next);
    lsSet_local("brewdesk-insights-applied", next);
    setToast(`Applied: ${title}`);
    setTimeout(() => setToast(""), 2500);
  }

  function dismissInsight(id: number) {
    const next = [...dismissed, id];
    setDismissed(next);
    lsSet_local("brewdesk-insights-dismissed", next);
  }

  function restoreAll() {
    setDismissed([]);
    lsSet_local("brewdesk-insights-dismissed", []);
  }

  // inline lsSet to avoid extra import complexity
  function lsSet_local(key: string, val: unknown) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold" style={{ color: "#2C1810" }}>AI Business Insights</h1>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold" style={{ background: "rgba(16,185,129,0.12)", color: "#10B981" }}>
              <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
              Live Analysis
            </div>
          </div>
          <p className="text-sm" style={{ color: "#8B5A3C" }}>
            Generated from your real data · {sales.length} orders · {products.length} products · {customers.length} customers
          </p>
        </div>
      </div>

      {/* Score cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Health Score",      value: `${healthScore}/100`, icon: "❤️", color: healthScore >= 70 ? "#10B981" : healthScore >= 40 ? "#F59E0B" : "#EF4444", sub: healthScore >= 70 ? "Good standing" : healthScore >= 40 ? "Needs attention" : "Take action" },
          { label: "Waste Index",        value: wasteIndex,           icon: "♻️", color: wasteIndex === "Low" ? "#10B981" : wasteIndex === "Medium" ? "#F59E0B" : "#EF4444", sub: `${outOfStockCount} out of stock` },
          { label: "Profit Efficiency",  value: `${Math.round(avgMargin * 100)}%`, icon: "💡", color: "#C8965A", sub: `Avg across ${products.length} products` },
          { label: "Inventory Risk",     value: invRisk,              icon: "📦", color: invRisk === "Low" ? "#10B981" : invRisk === "Medium" ? "#F59E0B" : "#EF4444", sub: `${lowStockCount} item${lowStockCount !== 1 ? "s" : ""} low` },
        ].map(c => (
          <div key={c.label} className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <div className="text-xl mb-2">{c.icon}</div>
            <div className="text-xl font-bold" style={{ color: c.color }}>{c.value}</div>
            <div className="text-xs font-semibold" style={{ color: "#2C1810" }}>{c.label}</div>
            <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>{c.sub}</div>
          </div>
        ))}
      </div>

      {/* Forecast chart */}
      <div className="rounded-2xl p-5" style={{ background: "linear-gradient(135deg, #1A0F07, #2C1810)", border: "1px solid rgba(200,150,90,0.2)" }}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold" style={{ color: "#F5E6D3" }}>10-Day Order Forecast</h3>
            <p className="text-xs mt-0.5" style={{ color: "rgba(200,150,90,0.7)" }}>
              Last 7 days actual · Next 3 days AI-predicted
            </p>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: "rgba(139,92,246,0.2)", color: "#A78BFA" }}>🔮 Prediction</span>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={forecastChart}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(200,150,90,0.1)" vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: "rgba(245,230,211,0.6)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: "rgba(245,230,211,0.6)" }} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip contentStyle={{ background: "#2C1810", border: "1px solid rgba(200,150,90,0.3)", borderRadius: 10, color: "#F5E6D3", fontSize: 12 }} />
            <Line type="monotone" dataKey="actual"   stroke="#C8965A" strokeWidth={2.5} dot={{ fill: "#C8965A", r: 4 }}   connectNulls={false} name="Actual" />
            <Line type="monotone" dataKey="forecast" stroke="#8B5CF6" strokeWidth={2.5} strokeDasharray="6 3" dot={{ fill: "#8B5CF6", r: 4 }} connectNulls={false} name="Forecast" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Filter chips */}
      <div className="flex gap-2 flex-wrap">
        {[{ key: "all", label: "All Insights" }, { key: "high", label: "🔴 High" }, { key: "medium", label: "🟡 Medium" }, { key: "low", label: "🟢 Low" }].map(f => (
          <button key={f.key} onClick={() => setActiveFilter(f.key)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
            style={activeFilter === f.key
              ? { background: "#2C1810", color: "#F5E6D3" }
              : { background: "#fff", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)" }}>
            {f.label}
          </button>
        ))}
        <span className="ml-auto text-xs self-center" style={{ color: "#8B5A3C" }}>
          {visible.length} insight{visible.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Insight cards */}
      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl"
          style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
          <div className="text-4xl mb-3">🤖</div>
          <p className="font-semibold" style={{ color: "#2C1810" }}>No insights match this filter</p>
          <button onClick={() => setActiveFilter("all")} className="mt-3 text-sm px-4 py-2 rounded-xl"
            style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Show all</button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {visible.map(insight => {
            const tc = typeColors[insight.type] ?? typeColors.analysis;
            const pc = priorityMap[insight.priority];
            return (
              <div key={insight.id} className="card-hover rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0" style={{ background: tc.bg }}>
                      {insight.icon}
                    </div>
                    <div>
                      <div className="font-bold text-sm" style={{ color: "#2C1810" }}>{insight.title}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: tc.bg, color: tc.color }}>{tc.label}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold capitalize" style={{ background: pc.bg, color: pc.color }}>{insight.priority}</span>
                      </div>
                    </div>
                  </div>
                  <button onClick={() => dismissInsight(insight.id)} className="text-xs shrink-0 mt-0.5" style={{ color: "rgba(200,150,90,0.4)" }}>✕</button>
                </div>

                <p className="text-sm leading-relaxed mb-3" style={{ color: "#8B5A3C" }}>{insight.description}</p>

                <div className="rounded-xl p-3 mb-3" style={{ background: "rgba(200,150,90,0.07)" }}>
                  <div className="text-xs font-semibold mb-0.5" style={{ color: "#C8965A" }}>Recommended Action</div>
                  <div className="text-xs" style={{ color: "#2C1810" }}>{insight.action}</div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: "#10B981" }}>{insight.impact}</span>
                  {applied.includes(insight.id) ? (
                    <span className="text-xs px-3 py-1.5 rounded-lg font-semibold" style={{ background: "rgba(16,185,129,0.12)", color: "#10B981" }}>✓ Applied</span>
                  ) : (
                    <button onClick={() => applyInsight(insight.id, insight.title)}
                      className="text-xs px-3 py-1.5 rounded-lg font-semibold"
                      style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }}>
                      Apply →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {dismissed.length > 0 && (
        <div className="text-center">
          <button onClick={restoreAll} className="text-xs px-4 py-2 rounded-xl"
            style={{ color: "#8B5A3C", background: "rgba(200,150,90,0.1)" }}>
            Restore {dismissed.length} dismissed insight{dismissed.length > 1 ? "s" : ""}
          </button>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 px-5 py-3 rounded-2xl font-semibold text-sm shadow-xl animate-fade-in z-50"
          style={{ background: "#2C1810", color: "#F5E6D3" }}>
          ✓ {toast}
        </div>
      )}
    </div>
  );
}
