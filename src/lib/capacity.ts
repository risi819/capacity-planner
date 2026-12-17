import type { Profile } from "./types";

export const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"] as const;
export const MONTHS_LONG = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
] as const;

/** Grid: userId -> [12 Werte] */
export type Grid = Record<string, number[]>;

export function emptyMonths() {
  return Array.from({ length: 12 }, () => 0);
}

export function buildGrid(userIds: string[], rows: { user_id: string; month: number; percent: number }[]): Grid {
  const grid: Grid = {};
  for (const id of userIds) grid[id] = emptyMonths();
  for (const r of rows) {
    if (grid[r.user_id] && r.month >= 1 && r.month <= 12) grid[r.user_id][r.month - 1] = r.percent;
  }
  return grid;
}

export type MonthTotal = { total: number; capacity: number; free: number; ratio: number };

/** Summe aller Personen pro Monat, Gesamtkapazität (Personen × Maximum) und freie Prozente. */
export function monthTotals(grid: Grid, userIds: string[], maxPercent: number): MonthTotal[] {
  const capacity = userIds.length * maxPercent;
  return Array.from({ length: 12 }, (_, m) => {
    const total = userIds.reduce((s, id) => s + (grid[id]?.[m] ?? 0), 0);
    return { total, capacity, free: Math.max(0, capacity - total), ratio: capacity ? total / capacity : 0 };
  });
}

export function yearAverage(values: number[]) {
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
}

export type Level = "empty" | "low" | "mid" | "high" | "full";

/** Auslastungsstufe relativ zum Maximum: frei → grün, fast voll → gelb, voll → rot. */
export function level(percent: number, maxPercent: number): Level {
  if (!percent) return "empty";
  const r = percent / maxPercent;
  if (r < 0.5) return "low";
  if (r < 0.8) return "mid";
  if (r < 1) return "high";
  return "full";
}

export const LEVEL_CELL: Record<Level, string> = {
  empty: "bg-transparent text-muted-foreground/50",
  low: "bg-emerald-50 text-emerald-800",
  mid: "bg-lime-50 text-lime-800",
  high: "bg-amber-50 text-amber-800",
  full: "bg-rose-50 text-rose-800",
};

export const LEVEL_BAR: Record<Level, string> = {
  empty: "bg-muted-foreground/20",
  low: "bg-emerald-500",
  mid: "bg-lime-500",
  high: "bg-amber-500",
  full: "bg-rose-500",
};

/** Parst eine Eingabe wie "80", "80 %" oder "" in eine ganze Zahl; null = ungültig. */
export function parsePercent(input: string): number | null {
  const cleaned = input.replace(/%/g, "").trim();
  if (cleaned === "") return 0;
  if (!/^\d{1,4}$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function displayName(p: Pick<Profile, "first_name" | "last_name" | "email">) {
  const n = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
  return n || p.email;
}
