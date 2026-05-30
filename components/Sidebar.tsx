"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { lsGet } from "@/lib/storage";

const ALL_NAV = [
  { href: "/dashboard",   icon: "📊", label: "Dashboard",     short: "Home",     advancedOnly: false },
  { href: "/pos",         icon: "🧾", label: "POS / Cashier", short: "POS",      advancedOnly: false },
  { href: "/orders",      icon: "📋", label: "Orders",        short: "Orders",   advancedOnly: false },
  { href: "/products",    icon: "☕", label: "Products",      short: "Products", advancedOnly: false },
  { href: "/inventory",   icon: "📦", label: "Inventory",     short: "Stock",    advancedOnly: true  },
  { href: "/reports",     icon: "📈", label: "Reports",       short: "Reports",  advancedOnly: false },
  { href: "/ai-insights", icon: "🤖", label: "AI Insights",   short: "AI",       advancedOnly: false },
  { href: "/customers",   icon: "👥", label: "Customers",     short: "Guests",   advancedOnly: false },
  { href: "/settings",    icon: "⚙️", label: "Settings",      short: "Settings", advancedOnly: false },
];

const BOTTOM_PINNED = ["/pos", "/dashboard", "/orders", "/products"];

export default function Sidebar() {
  const path = usePathname();
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [mode, setMode] = useState<"normal" | "advanced">("normal");
  const [showMore, setShowMore] = useState(false);
  const [branding, setBranding] = useState({ name: "BrewDesk", logo: "☕" });

  useEffect(() => {
    function load() {
      setMode(lsGet<"normal" | "advanced">("brewdesk-mode", "normal"));
      const auth = lsGet<{ name?: string; email?: string }>("brewdesk-auth", {});
      if (auth.name) setUser({ name: auth.name, email: auth.email ?? "" });
      else setUser({ name: "Manager", email: "manager@brewdesk.co" });
      const b = lsGet<{ name: string; logo: string }>("brewdesk-branding", { name: "BrewDesk", logo: "☕" });
      setBranding({ name: b.name || "BrewDesk", logo: b.logo || "☕" });
    }
    load();
    window.addEventListener("focus", load);
    window.addEventListener("brewdesk-mode-change", load);
    window.addEventListener("brewdesk-branding-change", load);
    return () => {
      window.removeEventListener("focus", load);
      window.removeEventListener("brewdesk-mode-change", load);
      window.removeEventListener("brewdesk-branding-change", load);
    };
  }, [path]);

  useEffect(() => { setShowMore(false); }, [path]);

  const nav = ALL_NAV.filter(item => !item.advancedOnly || mode === "advanced");
  const initial = user ? user.name.charAt(0).toUpperCase() : "M";

  const bottomPrimary = nav.filter(item => BOTTOM_PINNED.includes(item.href));
  const bottomSecondary = nav.filter(item => !BOTTOM_PINNED.includes(item.href));
  const isMoreActive = bottomSecondary.some(item => path === item.href || path.startsWith(item.href + "/"));

  return (
    <>
      {/* ── Desktop: Full left sidebar (lg+) ── */}
      <aside
        className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col z-30"
        style={{ background: "#1A0F07", borderRight: "1px solid rgba(200,150,90,0.15)" }}
      >
        <div className="flex items-center gap-3 px-6 py-5" style={{ borderBottom: "1px solid rgba(200,150,90,0.1)" }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xl overflow-hidden shrink-0"
            style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)" }}>
            {branding.logo.startsWith("data:") ? (
              <img src={branding.logo} alt="logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <span>{branding.logo}</span>
            )}
          </div>
          <div>
            <div className="font-bold text-lg leading-none" style={{ color: "#F5E6D3" }}>{branding.name}</div>
            <div className="text-xs mt-0.5" style={{ color: "rgba(200,150,90,0.7)" }}>POS & Analytics</div>
          </div>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
          {nav.map((item) => {
            const active = path === item.href || path.startsWith(item.href + "/");
            return (
              <Link key={item.href} href={item.href}
                className="sidebar-item flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium"
                style={active
                  ? { background: "rgba(200,150,90,0.2)", color: "#C8965A", borderLeft: "3px solid #C8965A", paddingLeft: "9px" }
                  : { color: "rgba(245,230,211,0.65)" }
                }
              >
                <span className="text-base">{item.icon}</span>
                {item.label}
                {item.href === "/ai-insights" && (
                  <span className="ml-auto text-xs px-1.5 py-0.5 rounded-full font-semibold"
                    style={{ background: "rgba(16,185,129,0.2)", color: "#10B981" }}>AI</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="px-4 pb-5" style={{ borderTop: "1px solid rgba(200,150,90,0.1)" }}>
          <div className="flex items-center gap-3 mt-4 p-3 rounded-xl" style={{ background: "rgba(200,150,90,0.08)" }}>
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
              style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }}>{initial}</div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold truncate" style={{ color: "#F5E6D3" }}>{user?.name ?? "Manager"}</div>
              <div className="text-xs truncate" style={{ color: "rgba(200,150,90,0.6)" }}>{user?.email ?? "manager@brewdesk.co"}</div>
            </div>
            <Link href="/login" className="text-xs shrink-0" style={{ color: "rgba(200,150,90,0.5)" }} title="Sign out"
              onClick={() => localStorage.removeItem("brewdesk-auth")}>↩</Link>
          </div>
        </div>
      </aside>

      {/* ── Mobile / Tablet: Bottom tab bar (< lg) ── */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 flex items-stretch"
        style={{ background: "#1A0F07", borderTop: "1px solid rgba(200,150,90,0.18)", height: 62 }}
      >
        {bottomPrimary.map(item => {
          const active = path === item.href || path.startsWith(item.href + "/");
          return (
            <Link key={item.href} href={item.href}
              className="flex-1 flex flex-col items-center justify-center gap-0.5"
              style={{ color: active ? "#C8965A" : "rgba(245,230,211,0.4)" }}
            >
              <span style={{ fontSize: 24, lineHeight: 1 }}>{item.icon}</span>
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.02em" }}>{item.short}</span>
              {active && (
                <span className="absolute bottom-0 w-8 h-0.5 rounded-full" style={{ background: "#C8965A" }} />
              )}
            </Link>
          );
        })}
        {bottomSecondary.length > 0 && (
          <button
            className="flex-1 flex flex-col items-center justify-center gap-0.5 relative"
            style={{ color: showMore || isMoreActive ? "#C8965A" : "rgba(245,230,211,0.4)" }}
            onClick={() => setShowMore(v => !v)}
          >
            <span style={{ fontSize: 22, lineHeight: 1 }}>☰</span>
            <span style={{ fontSize: 9, fontWeight: 700 }}>More</span>
          </button>
        )}
      </nav>

      {/* ── More sheet (slides up from bottom nav) ── */}
      {showMore && (
        <div className="lg:hidden fixed inset-0 z-40" onClick={() => setShowMore(false)}>
          <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(2px)" }} />
          <div
            className="absolute left-0 right-0 rounded-t-3xl p-5"
            style={{ bottom: 62, background: "#1A0F07", borderTop: "1px solid rgba(200,150,90,0.2)" }}
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full mx-auto mb-5" style={{ background: "rgba(200,150,90,0.3)" }} />
            <div className="grid grid-cols-4 gap-3 mb-5">
              {bottomSecondary.map(item => {
                const active = path === item.href || path.startsWith(item.href + "/");
                return (
                  <Link key={item.href} href={item.href}
                    className="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all"
                    style={active
                      ? { background: "rgba(200,150,90,0.22)", color: "#C8965A" }
                      : { background: "rgba(255,255,255,0.05)", color: "rgba(245,230,211,0.75)" }
                    }
                    onClick={() => setShowMore(false)}
                  >
                    <span style={{ fontSize: 26, lineHeight: 1 }}>{item.icon}</span>
                    <span style={{ fontSize: 10, fontWeight: 600, textAlign: "center", lineHeight: 1.3 }}>{item.label}</span>
                    {item.href === "/ai-insights" && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
                        style={{ background: "rgba(16,185,129,0.2)", color: "#10B981" }}>AI</span>
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4"
              style={{ borderTop: "1px solid rgba(200,150,90,0.12)" }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                  style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }}>{initial}</div>
                <div>
                  <div className="text-sm font-semibold" style={{ color: "#F5E6D3" }}>{user?.name ?? "Manager"}</div>
                  <div className="text-xs" style={{ color: "rgba(200,150,90,0.6)" }}>{user?.email ?? "manager@brewdesk.co"}</div>
                </div>
              </div>
              <Link href="/login"
                className="text-sm px-4 py-2 rounded-xl font-semibold"
                style={{ background: "rgba(200,150,90,0.12)", color: "rgba(200,150,90,0.8)" }}
                onClick={() => { localStorage.removeItem("brewdesk-auth"); setShowMore(false); }}
              >↩ Sign out</Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
