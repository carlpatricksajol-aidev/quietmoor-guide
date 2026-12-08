// How the dashboard writes numbers and dates. One format per kind of figure, everywhere.
export type Fmt = "usd" | "usdShort" | "num" | "pct" | "pct1" | "x" | "usd2";

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");

export function fmt(kind: Fmt, n: number): string {
  if (!Number.isFinite(n)) return "n/a";
  switch (kind) {
    case "usd":
      return `${n < 0 ? "-" : ""}$${n0(Math.abs(n))}`;
    case "usd2":
      return `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`;
    case "usdShort": {
      const a = Math.abs(n);
      const s = a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e4 ? `${(a / 1e3).toFixed(0)}K` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}K` : n0(a);
      return `${n < 0 ? "-" : ""}$${s}`;
    }
    case "num":
      return n0(n);
    case "pct":
      return `${Math.round(n * 100)}%`;
    case "pct1":
      return `${(n * 100).toFixed(1)}%`;
    case "x":
      return n.toFixed(2);
  }
}

const date = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const dayShort = (iso: string) =>
  date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export const dayLong = (iso: string) =>
  date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
export const monthName = (iso: string) => date(`${iso.slice(0, 7)}-01`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
export const monthShort = (ym: string) =>
  date(`${ym}-01`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
export const daysInMonth = (iso: string) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0)).getUTCDate();
