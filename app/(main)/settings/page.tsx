"use client";
import { useState, useEffect } from "react";
import { lsGet, lsSet } from "@/lib/storage";
import { DEFAULT_CUP_OPTIONS, CUP_LS_KEY, loadCupOptions, type CupOption } from "@/lib/data/cupSettings";

type Staff = { id: number; name: string; email: string; role: "Manager" | "Cashier" | "Barista"; active: boolean; pin: string };

const DEFAULT_BRANDING = {
  name:     "BrewDesk",
  logo:     "☕",
  logoType: "emoji" as "emoji" | "image",
};

const DEFAULT_SHOP = {
  shopName:  "BrewDesk Café",
  phone:     "012-345-678",
  address:   "123 Norodom Blvd, Phnom Penh",
  taxRate:   "10",
  usdRate:   "4100",
  openTime:  "06:00",
  closeTime: "22:00",
  timezone:  "Asia/Phnom_Penh (UTC+7)",
  receipt:   "Thank you for visiting BrewDesk!",
};

const DEFAULT_POS = {
  autoPrint: false, customerDisplay: true, requireTable: true,
  splitPayment: false, loyaltyPoints: true, roundTotal: true,
  defaultPayment: "Cash" as "Cash" | "QR" | "Card",
  vipDiscountKHR: 1000,
  takeawayDiscountKHR: 500,
};

const DEFAULT_NOTIFY = {
  lowStock: true, dailySummary: true, aiInsights: true,
  peakHours: false, expiry: true, newOrder: false,
};

const DEFAULT_STAFF: Staff[] = [
  { id: 1, name: "Manager",   email: "manager@brewdesk.co",  role: "Manager",  active: true,  pin: "1234" },
  { id: 2, name: "Cashier 1", email: "cashier1@brewdesk.co", role: "Cashier",  active: true,  pin: "2222" },
  { id: 3, name: "Cashier 2", email: "cashier2@brewdesk.co", role: "Cashier",  active: false, pin: "3333" },
  { id: 4, name: "Sophea",    email: "sophea@brewdesk.co",   role: "Barista",  active: true,  pin: "4444" },
];

/* ── helpers ─────────────────────────────────────────────── */
function Toggle({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between py-3" style={{ borderBottom: "1px solid rgba(200,150,90,0.08)" }}>
      <div className="flex-1 pr-4">
        <div className="text-sm font-semibold" style={{ color: "#2C1810" }}>{label}</div>
        <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>{desc}</div>
      </div>
      <button onClick={() => onChange(!value)}
        className="relative w-11 h-6 rounded-full transition-all duration-200 shrink-0"
        style={{ background: value ? "linear-gradient(135deg,#C8965A,#8B5A3C)" : "rgba(200,150,90,0.2)" }}>
        <div className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all duration-200"
          style={{ left: value ? "calc(100% - 22px)" : "2px" }} />
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold mb-1.5" style={{ color: "#2C1810" }}>{label}</label>
      {children}
    </div>
  );
}

const ic = "w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all";
const is = { background: "#FAF3EC", border: "1px solid rgba(200,150,90,0.25)", color: "#2C1810" };

const TABS = [
  { id: "system",   label: "System",        icon: "⚙️" },
  { id: "branding", label: "Branding",      icon: "🎨" },
  { id: "shop",     label: "Shop",          icon: "🏪" },
  { id: "pos",      label: "POS",           icon: "🧾" },
  { id: "notify",   label: "Notifications", icon: "🔔" },
  { id: "staff",    label: "Staff",         icon: "👤" },
  { id: "security", label: "Security",      icon: "🔒" },
];

/* ── page ────────────────────────────────────────────────── */
export default function SettingsPage() {
  const [tab, setTab]     = useState("system");
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);

  /* ── System mode ── */
  const [mode, setModeRaw] = useState<"normal" | "advanced">("normal");
  function changeMode(m: "normal" | "advanced") {
    setModeRaw(m);
    lsSet("brewdesk-mode", m);
    window.dispatchEvent(new CustomEvent("brewdesk-mode-change"));
  }

  /* ── Branding ── */
  const [branding, setBrandingRaw] = useState<typeof DEFAULT_BRANDING>(DEFAULT_BRANDING);
  function setBranding(patch: Partial<typeof DEFAULT_BRANDING>) {
    setBrandingRaw(prev => {
      const n = { ...prev, ...patch };
      if (patch.logoType === "emoji" && prev.logo.startsWith("data:")) n.logo = "☕";
      setDirty(true);
      return n;
    });
  }
  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_048_576) { alert("Image must be under 1MB."); return; }
    const reader = new FileReader();
    reader.onload = ev => setBranding({ logo: ev.target?.result as string });
    reader.readAsDataURL(file);
  }

  /* ── Shop (loaded from localStorage) ── */
  const [shop, setShopRaw] = useState<typeof DEFAULT_SHOP>(DEFAULT_SHOP);
  function setShop(patch: Partial<typeof DEFAULT_SHOP>) {
    setShopRaw(prev => { const n = { ...prev, ...patch }; setDirty(true); return n; });
  }

  /* ── POS ── */
  const [pos, setPosRaw] = useState<typeof DEFAULT_POS>(DEFAULT_POS);
  function setPos(patch: Partial<typeof DEFAULT_POS>) {
    setPosRaw(prev => { const n = { ...prev, ...patch }; setDirty(true); return n; });
  }

  /* ── Notifications ── */
  const [notify, setNotifyRaw] = useState<typeof DEFAULT_NOTIFY>(DEFAULT_NOTIFY);
  function setNotify(patch: Partial<typeof DEFAULT_NOTIFY>) {
    setNotifyRaw(prev => { const n = { ...prev, ...patch }; setDirty(true); return n; });
  }

  /* ── Staff (auto-saved, no Save button needed) ── */
  const [staff, setStaffRaw] = useState<Staff[]>(DEFAULT_STAFF);

  /* ── Cup options ── */
  const [cups, setCupsRaw] = useState<CupOption[]>(DEFAULT_CUP_OPTIONS);

  function setCupDiscount(id: string, discount: number) {
    setCupsRaw(prev => { const n = prev.map(c => c.id === id ? { ...c, discount } : c); setDirty(true); return n; });
  }

  /* ── Load all persisted values after mount (avoids SSR/client hydration mismatch) ── */
  useEffect(() => {
    setModeRaw(lsGet<"normal" | "advanced">("brewdesk-mode", "normal"));
    setBrandingRaw(lsGet("brewdesk-branding", DEFAULT_BRANDING));
    setShopRaw(lsGet("brewdesk-shop", DEFAULT_SHOP));
    setPosRaw(lsGet("brewdesk-pos", DEFAULT_POS));
    setNotifyRaw(lsGet("brewdesk-notify", DEFAULT_NOTIFY));
    setStaffRaw(lsGet("brewdesk-staff", DEFAULT_STAFF));
    setTwoFa(lsGet("brewdesk-2fa", false));
    setSessionTO(lsGet("brewdesk-session", "30"));
    setCupsRaw(loadCupOptions(lsGet(CUP_LS_KEY, DEFAULT_CUP_OPTIONS)));
  }, []);
  function saveStaffList(list: Staff[]) {
    setStaffRaw(list);
    lsSet("brewdesk-staff", list);
  }

  /* ── Staff modal ── */
  const [showModal,     setShowModal]     = useState(false);
  const [editingStaff,  setEditingStaff]  = useState<Staff | null>(null);
  const [newName,       setNewName]       = useState("");
  const [newEmail,      setNewEmail]      = useState("");
  const [newRole,       setNewRole]       = useState<Staff["role"]>("Cashier");
  const [newPin,        setNewPin]        = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  /* ── Security ── */
  const [currentPw, setCurrentPw] = useState("");
  const [newPw,     setNewPw]     = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwSaved,   setPwSaved]   = useState(false);
  const [pwError,   setPwError]   = useState("");
  const [twoFa,     setTwoFa]     = useState(false);
  const [sessionTO, setSessionTO] = useState("30");

  /* ── save all tabs to localStorage ── */
  function save() {
    lsSet("brewdesk-branding", branding);
    lsSet("brewdesk-shop",     shop);
    lsSet("brewdesk-pos",      pos);
    lsSet("brewdesk-notify",   notify);
    lsSet(CUP_LS_KEY,          cups);
    window.dispatchEvent(new CustomEvent("brewdesk-branding-change"));
    setSaved(true);
    setDirty(false);
    setTimeout(() => setSaved(false), 2500);
  }

  /* ── staff helpers ── */
  function openAdd() {
    setEditingStaff(null);
    setNewName(""); setNewEmail(""); setNewRole("Cashier"); setNewPin("");
    setShowModal(true);
  }
  function openEdit(s: Staff) {
    setEditingStaff(s);
    setNewName(s.name); setNewEmail(s.email); setNewRole(s.role); setNewPin(s.pin);
    setShowModal(true);
  }
  function confirmSaveStaff() {
    if (!newName.trim() || !newEmail.trim() || !newPin.trim()) return;
    const next = editingStaff
      ? staff.map(s => s.id === editingStaff.id ? { ...s, name: newName, email: newEmail, role: newRole, pin: newPin } : s)
      : [...staff, { id: Date.now(), name: newName, email: newEmail, role: newRole, active: true, pin: newPin }];
    saveStaffList(next);
    setShowModal(false);
  }
  function toggleActive(id: number) {
    saveStaffList(staff.map(s => s.id === id ? { ...s, active: !s.active } : s));
  }
  function deleteStaff(id: number) {
    saveStaffList(staff.filter(s => s.id !== id));
    setDeleteConfirm(null);
  }

  /* ── password ── */
  function changePassword() {
    setPwError("");
    if (!currentPw)        { setPwError("Enter your current password."); return; }
    if (newPw.length < 6)  { setPwError("New password must be at least 6 characters."); return; }
    if (newPw !== confirmPw){ setPwError("Passwords do not match."); return; }
    setPwSaved(true);
    setCurrentPw(""); setNewPw(""); setConfirmPw("");
    setTimeout(() => setPwSaved(false), 3000);
  }

  const roleColors: Record<Staff["role"], { bg: string; color: string }> = {
    Manager: { bg: "rgba(139,92,246,0.1)",  color: "#7C3AED" },
    Cashier: { bg: "rgba(59,130,246,0.1)",  color: "#3B82F6" },
    Barista: { bg: "rgba(200,150,90,0.12)", color: "#C8965A" },
  };

  return (
    <div className="p-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "#2C1810" }}>Settings</h1>
          <p className="text-sm mt-0.5" style={{ color: "#8B5A3C" }}>Changes are saved to your browser · Persists across refreshes</p>
        </div>
        {tab !== "security" && tab !== "staff" && tab !== "system" && (
          <button onClick={save} disabled={!dirty && !saved}
            className="px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all"
            style={saved
              ? { background: "rgba(16,185,129,0.15)", color: "#10B981" }
              : dirty
                ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC", boxShadow: "0 3px 12px rgba(200,150,90,0.35)" }
                : { background: "rgba(200,150,90,0.1)", color: "rgba(139,90,60,0.35)", cursor: "not-allowed" }
            }>
            {saved ? "✓ Saved!" : dirty ? "Save Changes" : "No Changes"}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 p-1 rounded-2xl w-fit" style={{ background: "rgba(200,150,90,0.1)" }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all"
            style={tab === t.id
              ? { background: "#2C1810", color: "#F5E6D3", boxShadow: "0 2px 8px rgba(44,24,16,0.2)" }
              : { color: "#8B5A3C" }
            }>
            <span>{t.icon}</span><span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* ── SYSTEM ── */}
      {tab === "system" && (
        <div className="space-y-5 max-w-2xl">
          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-1 text-sm" style={{ color: "#2C1810" }}>⚙️ System Mode</h2>
            <p className="text-xs mb-5" style={{ color: "#8B5A3C" }}>
              Choose how the system operates. Changes apply immediately across all pages.
            </p>
            <div className="grid grid-cols-2 gap-4">
              {/* Normal mode card */}
              <button onClick={() => changeMode("normal")}
                className="rounded-2xl p-5 text-left transition-all"
                style={mode === "normal"
                  ? { background: "rgba(16,185,129,0.08)", border: "2px solid #10B981" }
                  : { background: "rgba(200,150,90,0.05)", border: "2px solid transparent" }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-3xl">🟢</span>
                  {mode === "normal" && (
                    <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: "#10B981", color: "#fff" }}>Active</span>
                  )}
                </div>
                <div className="font-bold text-sm mb-1" style={{ color: "#2C1810" }}>Normal</div>
                <div className="text-xs mb-3" style={{ color: "#8B5A3C" }}>Simple & fast — focus on selling</div>
                <ul className="space-y-1.5">
                  {["Quick sales flow", "No ingredient tracking", "No stock deduction", "Inventory hidden"].map(f => (
                    <li key={f} className="flex items-center gap-2 text-xs" style={{ color: "#2C1810" }}>
                      <span style={{ color: "#10B981" }}>✓</span> {f}
                    </li>
                  ))}
                </ul>
              </button>

              {/* Advanced mode card */}
              <button onClick={() => changeMode("advanced")}
                className="rounded-2xl p-5 text-left transition-all"
                style={mode === "advanced"
                  ? { background: "rgba(200,150,90,0.1)", border: "2px solid #C8965A" }
                  : { background: "rgba(200,150,90,0.05)", border: "2px solid transparent" }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-3xl">⚡</span>
                  {mode === "advanced" && (
                    <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: "#C8965A", color: "#fff" }}>Active</span>
                  )}
                </div>
                <div className="font-bold text-sm mb-1" style={{ color: "#2C1810" }}>Advanced</div>
                <div className="text-xs mb-3" style={{ color: "#8B5A3C" }}>Full control — stock management enabled</div>
                <ul className="space-y-1.5">
                  {["Full ingredient tracking", "Auto stock deduction", "Inventory management", "Low-stock alerts"].map(f => (
                    <li key={f} className="flex items-center gap-2 text-xs" style={{ color: "#2C1810" }}>
                      <span style={{ color: "#C8965A" }}>✓</span> {f}
                    </li>
                  ))}
                </ul>
              </button>
            </div>

            <div className="mt-4 px-4 py-3 rounded-xl text-xs" style={{ background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.12)", color: "#3B82F6" }}>
              💡 Mode is saved instantly — no need to click Save Changes.
            </div>
          </div>
        </div>
      )}

      {/* ── BRANDING ── */}
      {tab === "branding" && (
        <div className="space-y-5 max-w-2xl">
          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-1 text-sm" style={{ color: "#2C1810" }}>🎨 App Branding</h2>
            <p className="text-xs mb-5" style={{ color: "#8B5A3C" }}>Customize the name and logo shown in the sidebar and login screen.</p>

            {/* Live preview */}
            <div className="mb-5 flex items-center gap-3 px-5 py-4 rounded-xl" style={{ background: "#1A0F07" }}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xl overflow-hidden shrink-0"
                style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)" }}>
                {branding.logo.startsWith("data:") ? (
                  <img src={branding.logo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <span>{branding.logo || "☕"}</span>
                )}
              </div>
              <div>
                <div className="font-bold text-lg leading-none" style={{ color: "#F5E6D3" }}>
                  {branding.name || "BrewDesk"}
                </div>
                <div className="text-xs mt-0.5" style={{ color: "rgba(200,150,90,0.7)" }}>POS & Analytics</div>
              </div>
            </div>

            <div className="space-y-4">
              <Field label="App / Business Name">
                <input className={ic} style={is} value={branding.name}
                  onChange={e => setBranding({ name: e.target.value })}
                  placeholder="e.g. My Coffee Shop" maxLength={40} />
              </Field>

              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "#2C1810" }}>Logo Type</label>
                <div className="flex gap-2">
                  {(["emoji", "image"] as const).map(type => (
                    <button key={type} onClick={() => setBranding({ logoType: type })}
                      className="flex-1 py-2.5 rounded-xl text-sm font-semibold capitalize transition-all"
                      style={branding.logoType === type
                        ? { background: "#2C1810", color: "#F5E6D3" }
                        : { background: "rgba(200,150,90,0.08)", color: "#8B5A3C" }}>
                      {type === "emoji" ? "Emoji" : "Upload Image"}
                    </button>
                  ))}
                </div>
              </div>

              {branding.logoType === "emoji" ? (
                <Field label="Logo Emoji">
                  <input className={ic} style={is}
                    value={branding.logo.startsWith("data:") ? "☕" : branding.logo}
                    onChange={e => setBranding({ logo: e.target.value })}
                    placeholder="☕" />
                  <p className="text-xs mt-1" style={{ color: "#8B5A3C" }}>Paste any emoji — only the first character is shown.</p>
                </Field>
              ) : (
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: "#2C1810" }}>Logo Image</label>
                  <label className="block cursor-pointer">
                    <div className="w-full py-7 rounded-xl text-center border-2 border-dashed transition-all"
                      style={{ background: "rgba(200,150,90,0.04)", borderColor: "rgba(200,150,90,0.3)", color: "#8B5A3C" }}>
                      {branding.logo.startsWith("data:") ? (
                        <div className="flex flex-col items-center gap-2">
                          <img src={branding.logo} alt="logo preview"
                            className="h-14 w-14 object-cover rounded-xl mx-auto" />
                          <span className="text-xs" style={{ color: "#8B5A3C" }}>Click to change image</span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <span className="text-2xl">📁</span>
                          <span className="text-sm font-semibold">Click to upload</span>
                          <span className="text-xs opacity-60">PNG, JPG, SVG · Max 1MB</span>
                        </div>
                      )}
                    </div>
                    <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  </label>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.12)" }}>
            <p className="text-xs" style={{ color: "#3B82F6" }}>
              💡 Changes apply to the sidebar and login screen after clicking <strong>Save Changes</strong>.
            </p>
          </div>
        </div>
      )}

      {/* ── SHOP ── */}
      {tab === "shop" && (
        <div className="space-y-5 max-w-2xl">
          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-4 text-sm" style={{ color: "#2C1810" }}>🏪 Shop Information</h2>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Shop Name">
                <input className={ic} style={is} value={shop.shopName}
                  onChange={e => setShop({ shopName: e.target.value })} />
              </Field>
              <Field label="Phone Number">
                <input className={ic} style={is} value={shop.phone}
                  onChange={e => setShop({ phone: e.target.value })} />
              </Field>
              <div className="col-span-2">
                <Field label="Address">
                  <input className={ic} style={is} value={shop.address}
                    onChange={e => setShop({ address: e.target.value })} />
                </Field>
              </div>
              <Field label="Timezone">
                <select className={ic} style={is} value={shop.timezone}
                  onChange={e => setShop({ timezone: e.target.value })}>
                  <option>Asia/Phnom_Penh (UTC+7)</option>
                  <option>Asia/Singapore (UTC+8)</option>
                  <option>UTC+0</option>
                </select>
              </Field>
              <Field label="Tax Rate (%)">
                <input className={ic} style={is} type="number" min="0" max="30" value={shop.taxRate}
                  onChange={e => setShop({ taxRate: e.target.value })} />
              </Field>
            </div>
          </div>

          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-4 text-sm" style={{ color: "#2C1810" }}>💱 Currency & Exchange Rate</h2>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Primary Currency">
                <div className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2"
                  style={{ background: "rgba(200,150,90,0.08)", border: "1px solid rgba(200,150,90,0.2)", color: "#2C1810" }}>
                  🇰🇭 Cambodian Riel (KHR ៛)
                </div>
              </Field>
              <Field label="Secondary Currency">
                <div className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2"
                  style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", color: "#2C1810" }}>
                  🇺🇸 US Dollar (USD $)
                </div>
              </Field>
              <Field label="Exchange Rate (1 USD = ? KHR)">
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold" style={{ color: "#C8965A" }}>1 USD =</span>
                  <input className={ic} style={{ ...is, paddingLeft: "76px", paddingRight: "48px" }}
                    type="number" value={shop.usdRate}
                    onChange={e => setShop({ usdRate: e.target.value })} />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold" style={{ color: "#8B5A3C" }}>៛</span>
                </div>
              </Field>
              <div className="flex items-end">
                <div className="w-full px-4 py-2.5 rounded-xl text-sm"
                  style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.15)", color: "#065F46" }}>
                  <div className="text-xs font-semibold mb-0.5" style={{ color: "#10B981" }}>Preview</div>
                  <div>10,000 ៛ = <b>${(10000 / parseFloat(shop.usdRate || "4100")).toFixed(2)}</b></div>
                  <div>$1.00 = <b>{parseFloat(shop.usdRate || "4100").toLocaleString()} ៛</b></div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-4 text-sm" style={{ color: "#2C1810" }}>🕐 Operating Hours</h2>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Opening Time">
                <input type="time" className={ic} style={is} value={shop.openTime}
                  onChange={e => setShop({ openTime: e.target.value })} />
              </Field>
              <Field label="Closing Time">
                <input type="time" className={ic} style={is} value={shop.closeTime}
                  onChange={e => setShop({ closeTime: e.target.value })} />
              </Field>
            </div>
          </div>

          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-4 text-sm" style={{ color: "#2C1810" }}>🧾 Receipt Footer Message</h2>
            <textarea className={ic} style={{ ...is, resize: "none" as const }} rows={3}
              value={shop.receipt} onChange={e => setShop({ receipt: e.target.value })}
              placeholder="Message printed at the bottom of every receipt" />
            <div className="text-xs mt-1.5" style={{ color: "#8B5A3C" }}>{shop.receipt.length}/120 characters</div>
          </div>
        </div>
      )}

      {/* ── POS ── */}
      {tab === "pos" && (
        <div className="space-y-5 max-w-2xl">
          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-2 text-sm" style={{ color: "#2C1810" }}>🧾 POS Behaviour</h2>
            <Toggle label="Auto-print Receipt"    desc="Automatically print receipt after payment"                  value={pos.autoPrint}       onChange={v => setPos({ autoPrint: v })} />
            <Toggle label="Customer Display"       desc="Show order summary on customer-facing screen"               value={pos.customerDisplay} onChange={v => setPos({ customerDisplay: v })} />
            <Toggle label="Require Table Number"   desc="Force cashier to select table or takeaway before checkout" value={pos.requireTable}    onChange={v => setPos({ requireTable: v })} />
            <Toggle label="Allow Split Payment"    desc="Enable splitting a bill across multiple payment methods"   value={pos.splitPayment}    onChange={v => setPos({ splitPayment: v })} />
            <Toggle label="Enable Loyalty Points"  desc="Automatically earn/redeem points for registered customers" value={pos.loyaltyPoints}   onChange={v => setPos({ loyaltyPoints: v })} />
            <Toggle label="Round Total to 100 ៛"  desc="Round the final bill to the nearest 100 KHR"              value={pos.roundTotal}      onChange={v => setPos({ roundTotal: v })} />
          </div>
          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-4 text-sm" style={{ color: "#2C1810" }}>💳 Default Payment Method</h2>
            <div className="flex gap-3">
              {(["Cash", "QR", "Card"] as const).map(m => (
                <button key={m} onClick={() => setPos({ defaultPayment: m })}
                  className="flex-1 py-3 rounded-xl text-sm font-semibold flex flex-col items-center gap-1.5 transition-all"
                  style={pos.defaultPayment === m
                    ? { background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC", boxShadow: "0 3px 10px rgba(200,150,90,0.3)" }
                    : { background: "rgba(200,150,90,0.08)", color: "#8B5A3C", border: "1px solid rgba(200,150,90,0.2)" }
                  }>
                  <span className="text-xl">{m === "Cash" ? "💵" : m === "QR" ? "📱" : "💳"}</span>
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-1 text-sm" style={{ color: "#2C1810" }}>🎁 Special Discounts</h2>
            <p className="text-xs mb-4" style={{ color: "#8B5A3C" }}>Extra discounts available as one-tap toggles on every order in POS.</p>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold" style={{ color: "#2C1810" }}>⭐ VIP Guest</div>
                  <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>Flat discount (KHR) for special or VIP customers</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input type="number" min="0" step="100" value={pos.vipDiscountKHR ?? 1000}
                    onChange={e => setPos({ vipDiscountKHR: parseInt(e.target.value) || 0 })}
                    className="w-24 px-3 py-2 rounded-xl text-sm text-right outline-none"
                    style={{ background: "#FAF3EC", border: "1px solid rgba(200,150,90,0.25)", color: "#2C1810" }} />
                  <span className="text-sm font-semibold" style={{ color: "#8B5A3C" }}>៛</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold" style={{ color: "#2C1810" }}>🥡 Takeaway</div>
                  <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>Flat discount (KHR) for customers taking order to go</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input type="number" min="0" step="100" value={pos.takeawayDiscountKHR ?? 500}
                    onChange={e => setPos({ takeawayDiscountKHR: parseInt(e.target.value) || 0 })}
                    className="w-24 px-3 py-2 rounded-xl text-sm text-right outline-none"
                    style={{ background: "#FAF3EC", border: "1px solid rgba(200,150,90,0.25)", color: "#2C1810" }} />
                  <span className="text-sm font-semibold" style={{ color: "#8B5A3C" }}>៛</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold" style={{ color: "#2C1810" }}>🫙 Own Cup</div>
                  <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>Flat discount (KHR) when customer brings their own cup</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input type="number" min="0" step="100"
                    value={cups.find(c => c.id === "own")?.discount ?? 500}
                    onChange={e => setCupDiscount("own", parseInt(e.target.value) || 0)}
                    className="w-24 px-3 py-2 rounded-xl text-sm text-right outline-none"
                    style={{ background: "#FAF3EC", border: "1px solid rgba(200,150,90,0.25)", color: "#2C1810" }} />
                  <span className="text-sm font-semibold" style={{ color: "#8B5A3C" }}>៛</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── NOTIFICATIONS ── */}
      {tab === "notify" && (
        <div className="space-y-5 max-w-2xl">
          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-2 text-sm" style={{ color: "#2C1810" }}>🔔 Alert Preferences</h2>
            <Toggle label="Low Stock Alerts"         desc="Notify when ingredients drop below minimum level"          value={notify.lowStock}     onChange={v => setNotify({ lowStock: v })} />
            <Toggle label="Daily Revenue Summary"    desc="Receive end-of-day report at closing time"                value={notify.dailySummary} onChange={v => setNotify({ dailySummary: v })} />
            <Toggle label="AI Insight Notifications" desc="Get notified when AI detects new business patterns"        value={notify.aiInsights}   onChange={v => setNotify({ aiInsights: v })} />
            <Toggle label="Peak Hour Reminders"      desc="Alert staff 30 minutes before predicted busy periods"      value={notify.peakHours}    onChange={v => setNotify({ peakHours: v })} />
            <Toggle label="Expiry Warnings"          desc="Alert 3 days before any ingredient expiration date"        value={notify.expiry}       onChange={v => setNotify({ expiry: v })} />
            <Toggle label="New Order Sound"          desc="Play a sound alert when a new order is placed at the POS" value={notify.newOrder}     onChange={v => setNotify({ newOrder: v })} />
          </div>
          <div className="rounded-2xl p-4" style={{ background: "rgba(200,150,90,0.07)", border: "1px solid rgba(200,150,90,0.15)" }}>
            <div className="flex items-start gap-3">
              <span className="text-lg mt-0.5">💡</span>
              <div className="text-xs" style={{ color: "#8B5A3C" }}>
                <span className="font-semibold" style={{ color: "#2C1810" }}>Active: </span>
                {[notify.lowStock && "Low Stock", notify.dailySummary && "Daily Summary", notify.aiInsights && "AI Insights",
                  notify.peakHours && "Peak Hours", notify.expiry && "Expiry", notify.newOrder && "New Order"]
                  .filter(Boolean).join(", ") || "None"}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── STAFF ── */}
      {tab === "staff" && (
        <div className="max-w-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-sm font-medium" style={{ color: "#8B5A3C" }}>
                {staff.length} staff · {staff.filter(s => s.active).length} active
              </div>
              <div className="text-xs mt-0.5" style={{ color: "rgba(139,90,60,0.6)" }}>Changes save automatically</div>
            </div>
            <button onClick={openAdd} className="px-4 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }}>
              + Add Staff
            </button>
          </div>
          <div className="space-y-3">
            {staff.map(s => {
              const rc = roleColors[s.role];
              return (
                <div key={s.id} className="rounded-2xl p-4 flex items-center gap-4 transition-all"
                  style={{ background: "#fff", border: `1px solid ${s.active ? "rgba(200,150,90,0.12)" : "rgba(200,150,90,0.06)"}`, opacity: s.active ? 1 : 0.65 }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-base font-bold shrink-0"
                    style={{ background: rc.bg, color: rc.color }}>{s.name.charAt(0)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <div className="font-semibold text-sm" style={{ color: "#2C1810" }}>{s.name}</div>
                      <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: rc.bg, color: rc.color }}>{s.role}</span>
                      <div className="w-2 h-2 rounded-full" style={{ background: s.active ? "#10B981" : "#9CA3AF" }} />
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: "#8B5A3C" }}>{s.email}</div>
                    <div className="text-xs mt-0.5 font-mono" style={{ color: "rgba(139,90,60,0.55)" }}>PIN: {s.pin || "—"}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => toggleActive(s.id)} className="text-xs px-3 py-1.5 rounded-lg font-semibold transition-all"
                      style={s.active ? { background: "rgba(239,68,68,0.08)", color: "#EF4444" } : { background: "rgba(16,185,129,0.08)", color: "#10B981" }}>
                      {s.active ? "Deactivate" : "Activate"}
                    </button>
                    <button onClick={() => openEdit(s)} className="text-xs px-3 py-1.5 rounded-lg font-semibold"
                      style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Edit</button>
                    {s.role !== "Manager" && (
                      deleteConfirm === s.id ? (
                        <div className="flex gap-1">
                          <button onClick={() => deleteStaff(s.id)} className="text-xs px-2 py-1.5 rounded-lg font-bold"
                            style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444" }}>Confirm</button>
                          <button onClick={() => setDeleteConfirm(null)} className="text-xs px-2 py-1.5 rounded-lg"
                            style={{ background: "rgba(200,150,90,0.08)", color: "#8B5A3C" }}>Cancel</button>
                        </div>
                      ) : (
                        <button onClick={() => setDeleteConfirm(s.id)} className="text-xs px-3 py-1.5 rounded-lg font-semibold"
                          style={{ background: "rgba(239,68,68,0.06)", color: "#EF4444" }}>Delete</button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── SECURITY ── */}
      {tab === "security" && (
        <div className="space-y-5 max-w-2xl">
          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-4 text-sm" style={{ color: "#2C1810" }}>🔑 Change Password</h2>
            <div className="space-y-3">
              <Field label="Current Password">
                <input type="password" className={ic} style={is} value={currentPw}
                  onChange={e => { setCurrentPw(e.target.value); setPwError(""); }} placeholder="Enter current password" />
              </Field>
              <Field label="New Password">
                <input type="password" className={ic} style={is} value={newPw}
                  onChange={e => { setNewPw(e.target.value); setPwError(""); }} placeholder="Min. 6 characters" />
              </Field>
              <Field label="Confirm New Password">
                <input type="password" className={ic}
                  style={{ ...is, borderColor: confirmPw && confirmPw !== newPw ? "#EF4444" : undefined }}
                  value={confirmPw} onChange={e => { setConfirmPw(e.target.value); setPwError(""); }}
                  placeholder="Re-enter new password" />
              </Field>
              {pwError && <div className="text-xs px-3 py-2 rounded-lg" style={{ background: "rgba(239,68,68,0.08)", color: "#EF4444" }}>⚠️ {pwError}</div>}
              {pwSaved && <div className="text-xs px-3 py-2 rounded-lg" style={{ background: "rgba(16,185,129,0.08)", color: "#10B981" }}>✓ Password updated successfully.</div>}
              <button onClick={changePassword} className="px-5 py-2.5 rounded-xl text-sm font-bold mt-1"
                style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }}>
                Update Password
              </button>
            </div>
          </div>
          <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid rgba(200,150,90,0.12)" }}>
            <h2 className="font-bold mb-2 text-sm" style={{ color: "#2C1810" }}>🛡️ Access Control</h2>
            <Toggle label="Two-Factor Authentication" desc="Require an OTP code when signing in"
              value={twoFa} onChange={v => { setTwoFa(v); lsSet("brewdesk-2fa", v); }} />
            <div className="pt-3">
              <Field label="Auto-logout after (minutes)">
                <select className={ic} style={is} value={sessionTO}
                  onChange={e => { setSessionTO(e.target.value); lsSet("brewdesk-session", e.target.value); }}>
                  {["15", "30", "60", "120", "Never"].map(v => <option key={v}>{v}</option>)}
                </select>
              </Field>
            </div>
          </div>
          <div className="rounded-2xl p-4" style={{ background: "rgba(239,68,68,0.04)", border: "1px solid rgba(239,68,68,0.15)" }}>
            <h3 className="font-bold text-sm mb-1" style={{ color: "#EF4444" }}>⚠️ Danger Zone</h3>
            <p className="text-xs mb-3" style={{ color: "#8B5A3C" }}>These actions are irreversible. Proceed with caution.</p>
            <div className="flex gap-3">
              <button onClick={() => { ["brewdesk-shop","brewdesk-pos","brewdesk-notify","brewdesk-staff","brewdesk-2fa","brewdesk-session","brewdesk-products","brewdesk-inventory"].forEach(k => localStorage.removeItem(k)); window.location.reload(); }}
                className="px-4 py-2 rounded-xl text-xs font-semibold"
                style={{ background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.2)" }}>
                Reset All Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Staff Modal ── */}
      {showModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(26,15,7,0.75)" }}>
          <div className="rounded-3xl p-7 w-full max-w-sm animate-fade-in" style={{ background: "#FAF3EC" }}>
            <h3 className="text-lg font-bold mb-5" style={{ color: "#2C1810" }}>
              {editingStaff ? "Edit Staff Member" : "Add New Staff"}
            </h3>
            <div className="space-y-3">
              <Field label="Full Name">
                <input className={ic} style={{ ...is, background: "#fff" }} value={newName}
                  onChange={e => setNewName(e.target.value)} placeholder="e.g. Dara Meng" />
              </Field>
              <Field label="Email">
                <input className={ic} style={{ ...is, background: "#fff" }} type="email" value={newEmail}
                  onChange={e => setNewEmail(e.target.value)} placeholder="e.g. dara@brewdesk.co" />
              </Field>
              <Field label="Role">
                <select className={ic} style={{ ...is, background: "#fff" }} value={newRole}
                  onChange={e => setNewRole(e.target.value as Staff["role"])}>
                  <option>Manager</option><option>Cashier</option><option>Barista</option>
                </select>
              </Field>
              <Field label="PIN (4 digits)">
                <input className={ic} style={{ ...is, background: "#fff" }} type="password"
                  inputMode="numeric" maxLength={4} value={newPin}
                  onChange={e => setNewPin(e.target.value.replace(/\D/g, ""))} placeholder="••••" />
              </Field>
              {(!newName.trim() || !newEmail.trim() || !newPin.trim()) && (
                <div className="text-xs" style={{ color: "rgba(139,90,60,0.5)" }}>All fields are required.</div>
              )}
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowModal(false)} className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: "rgba(200,150,90,0.1)", color: "#8B5A3C" }}>Cancel</button>
              <button onClick={confirmSaveStaff} className="flex-1 py-3 rounded-xl font-bold text-sm"
                style={{ background: "linear-gradient(135deg,#C8965A,#8B5A3C)", color: "#FAF3EC" }}>
                {editingStaff ? "Update Staff" : "Add Staff"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
