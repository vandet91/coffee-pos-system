"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { lsGet, lsSet } from "@/lib/storage";

type Staff = { id: number; name: string; email: string; role: "Manager" | "Cashier" | "Barista"; active: boolean; pin: string };

const SEED_STAFF: Staff[] = [
  { id: 1, name: "Manager",   email: "manager@brewdesk.co",  role: "Manager",  active: true, pin: "1234" },
  { id: 2, name: "Cashier 1", email: "cashier1@brewdesk.co", role: "Cashier",  active: true, pin: "2222" },
  { id: 3, name: "Cashier 2", email: "cashier2@brewdesk.co", role: "Cashier",  active: false, pin: "3333" },
  { id: 4, name: "Sophea",    email: "sophea@brewdesk.co",   role: "Barista",  active: true, pin: "4444" },
];

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [branding, setBranding] = useState({ name: "BrewDesk", logo: "☕" });

  useEffect(() => {
    const b = lsGet<{ name: string; logo: string }>("brewdesk-branding", { name: "BrewDesk", logo: "☕" });
    setBranding({ name: b.name || "BrewDesk", logo: b.logo || "☕" });
  }, []);

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (pin.length < 4) {
      setError("PIN must be 4 digits.");
      return;
    }

    const storedStaff = lsGet<Staff[]>("brewdesk-staff", []);
    const staffList: Staff[] = (storedStaff.length > 0 ? storedStaff : SEED_STAFF).map(s => {
      if (s.pin) return s;
      const seed = SEED_STAFF.find(d => d.id === s.id || d.email.toLowerCase() === s.email.toLowerCase());
      return { ...s, pin: seed?.pin ?? "" };
    });

    const found = staffList.find(s => s.name.toLowerCase() === username.toLowerCase().trim());

    if (!found) {
      setError("No account found with that username.");
      return;
    }
    if (!found.active) {
      setError("This account is deactivated. Contact your manager.");
      return;
    }
    if (String(found.pin).trim() !== pin.trim()) {
      setError("Incorrect PIN. Please try again.");
      setPin("");
      return;
    }

    const sessionRole = found.role === "Manager" ? "manager" : "cashier";
    lsSet("brewdesk-auth", { role: sessionRole, name: found.name, email: found.email, id: found.id });
    setLoading(true);
    router.push(sessionRole === "cashier" ? "/pos" : "/dashboard");
  }

  const canSubmit = username.trim().length > 0 && pin.length === 4 && !loading;

  return (
    <div className="min-h-screen flex" style={{ background: "linear-gradient(135deg, #1A0F07 0%, #2C1810 50%, #3D2314 100%)" }}>

      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-2xl overflow-hidden"
            style={{ background: "rgba(200,150,90,0.2)", border: "1px solid rgba(200,150,90,0.3)" }}>
            {branding.logo.startsWith("data:") ? (
              <img src={branding.logo} alt="logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <span>{branding.logo}</span>
            )}
          </div>
          <span className="text-2xl font-bold" style={{ color: "#F5E6D3" }}>{branding.name}</span>
        </div>
        <div>
          <h1 className="text-5xl font-bold leading-tight mb-6" style={{ color: "#F5E6D3" }}>
            Your Coffee Shop,<br />
            <span style={{ color: "#C8965A" }}>Smarter.</span>
          </h1>
          <p className="text-lg mb-10" style={{ color: "rgba(245,230,211,0.6)" }}>
            Complete POS & business intelligence platform built for modern cafés.
          </p>
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: "📊", label: "Real-time analytics" },
              { icon: "🤖", label: "AI-powered insights" },
              { icon: "📦", label: "Smart inventory" },
              { icon: "💰", label: "Profit tracking" },
            ].map((f) => (
              <div key={f.label} className="flex items-center gap-3 p-4 rounded-xl"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(200,150,90,0.15)" }}>
                <span className="text-xl">{f.icon}</span>
                <span className="text-sm font-medium" style={{ color: "rgba(245,230,211,0.8)" }}>{f.label}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="text-sm" style={{ color: "rgba(245,230,211,0.3)" }}>© 2026 {branding.name} · Coffee Management Platform</p>
      </div>

      {/* Right login panel */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="rounded-2xl p-8 shadow-2xl" style={{ background: "rgba(250,243,236,0.97)", backdropFilter: "blur(20px)" }}>

            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl text-3xl mb-4 overflow-hidden"
                style={{ background: "linear-gradient(135deg, #C8965A, #8B5A3C)" }}>
                {branding.logo.startsWith("data:") ? (
                  <img src={branding.logo} alt="logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <span>{branding.logo}</span>
                )}
              </div>
              <h2 className="text-2xl font-bold" style={{ color: "#2C1810" }}>Welcome back</h2>
              <p className="text-sm mt-1" style={{ color: "#8B5A3C" }}>Sign in with your name and PIN</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-1.5" style={{ color: "#2C1810" }}>Username</label>
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={e => { setUsername(e.target.value); setError(""); }}
                  placeholder="Your name"
                  className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all"
                  style={{ background: "#FFF", border: "2px solid #F0DDD0", color: "#2C1810" }}
                  onFocus={e => (e.target.style.borderColor = "#C8965A")}
                  onBlur={e => (e.target.style.borderColor = "#F0DDD0")}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5" style={{ color: "#2C1810" }}>PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  autoComplete="current-password"
                  value={pin}
                  onChange={e => { setPin(e.target.value.replace(/\D/g, "")); setError(""); }}
                  placeholder="4-digit PIN"
                  className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all tracking-[0.5em] text-center font-bold"
                  style={{ background: "#FFF", border: "2px solid #F0DDD0", color: "#2C1810", fontSize: 20 }}
                  onFocus={e => (e.target.style.borderColor = "#C8965A")}
                  onBlur={e => (e.target.style.borderColor = "#F0DDD0")}
                  required
                />
              </div>

              {error && (
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm"
                  style={{ background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.2)" }}>
                  ⚠️ {error}
                </div>
              )}

              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full py-3 rounded-xl font-bold text-sm transition-all mt-2 flex items-center justify-center gap-2"
                style={canSubmit
                  ? { background: "linear-gradient(135deg, #C8965A, #8B5A3C)", color: "#FAF3EC", boxShadow: "0 4px 15px rgba(200,150,90,0.4)" }
                  : { background: "rgba(200,150,90,0.15)", color: "rgba(139,90,60,0.5)", cursor: "not-allowed" }
                }
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Signing in…
                  </>
                ) : "Sign In →"}
              </button>
            </form>

          </div>
        </div>
      </div>
    </div>
  );
}
