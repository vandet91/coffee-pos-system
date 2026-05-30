import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export const USD_RATE = 4100; // default fallback

export function getUsdRate(): number {
  if (typeof window === "undefined") return USD_RATE;
  try {
    const raw = localStorage.getItem("brewdesk-shop");
    if (raw) {
      const rate = parseFloat(JSON.parse(raw).usdRate);
      if (!isNaN(rate) && rate > 0) return rate;
    }
  } catch {}
  return USD_RATE;
}

export function formatKHR(amount: number): string {
  return `${Math.round(amount).toLocaleString()} ៛`;
}

export function formatUSD(khrAmount: number): string {
  return `$${(khrAmount / getUsdRate()).toFixed(2)}`;
}

/** Primary display — KHR only */
export function formatCurrency(amount: number): string {
  return formatKHR(amount);
}

/** Dual display — "8,000 ៛ / $1.95" */
export function formatDual(amount: number): string {
  return `${formatKHR(amount)} / ${formatUSD(amount)}`;
}

/** Compact KHR for chart axes */
export function formatKHRShort(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ៛`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k ៛`;
  return `${n} ៛`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString();
}

export function stockPercent(current: number, max: number): number {
  return Math.min(100, Math.round((current / max) * 100));
}

export function stockStatus(current: number, min: number): "critical" | "low" | "ok" {
  if (current <= min * 0.5) return "critical";
  if (current <= min) return "low";
  return "ok";
}
