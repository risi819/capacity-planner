import { Gauge, Sparkles, TrendingUp, Users } from "lucide-react";
import { MONTHS_LONG, type MonthTotal } from "@/lib/capacity";

export function StatCards({
  totals, count, max, year, myValue,
}: { totals: MonthTotal[]; count: number; max: number; year: number; myValue: number | null }) {
  const now = new Date();
  const isCurrent = now.getFullYear() === year;
  const month = isCurrent ? now.getMonth() : 0;
  const t = totals[month];
  const avg = count ? Math.round(t.total / count) : 0;
  let best = month;
  for (let i = month; i < 12; i++) if (totals[i].free > totals[best].free) best = i;

  const cards = [
    { icon: Users, label: "Personen", value: String(count), hint: `Maximum ${max} % pro Person` },
    { icon: Gauge, label: `Ø Auslastung ${MONTHS_LONG[month]}`, value: `${avg} %`, hint: `${t.total} % von ${t.capacity} % verplant` },
    {
      icon: Sparkles, label: `Frei im ${MONTHS_LONG[month]}`, value: `${t.free} %`,
      hint: myValue === null ? `≈ ${(t.free / 100).toFixed(1).replace(".", ",")} Vollzeitstellen` : `Du bist bei ${myValue} %`,
    },
    { icon: TrendingUp, label: isCurrent ? "Am meisten Luft (ab jetzt)" : "Am meisten Luft", value: MONTHS_LONG[best], hint: `${totals[best].free} % frei` },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="flex items-start gap-3 rounded-2xl border bg-card p-3.5 shadow-sm sm:p-4">
          <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:inline-flex">
            <c.icon className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-medium text-muted-foreground">{c.label}</div>
            <div className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums">{c.value}</div>
            <div className="truncate text-xs text-muted-foreground">{c.hint}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
