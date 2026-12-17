import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, CalendarDays, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CreateDepartmentDialog } from "@/components/app/create-department-dialog";
import { getMyDepartments, getSession, requireCompleteProfile } from "@/lib/data";
import { LEVEL_BAR, MONTHS, level } from "@/lib/capacity";
import { ROLE_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Meine Abteilungen" };

export default async function HomePage() {
  const profile = await requireCompleteProfile();
  const departments = await getMyDepartments();
  const { supabase } = await getSession();

  // Durchschnittliche Auslastung pro Monat für die Mini-Grafik auf jeder Karte
  const averages: Record<string, number[]> = {};
  if (departments.length) {
    const { data } = await supabase
      .from("capacities")
      .select("department_id, year, month, percent")
      .in("department_id", departments.map((d) => d.id));
    for (const d of departments) {
      const sums = Array(12).fill(0);
      for (const r of data ?? []) if (r.department_id === d.id && r.year === d.current_year) sums[r.month - 1] += r.percent;
      averages[d.id] = sums.map((s) => (d.member_count ? Math.round(s / d.member_count) : 0));
    }
  }
  const month = new Date().getMonth();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Hallo {profile.first_name} 👋</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Meine Abteilungen</h1>
          <p className="mt-1.5 text-muted-foreground">Wähle ein Board, um Kapazitäten anzusehen und einzutragen.</p>
        </div>
        {departments.length > 0 && <CreateDepartmentDialog />}
      </div>

      {departments.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-3xl border border-dashed bg-card px-6 py-16 text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Building2 className="size-7" />
          </span>
          <h2 className="mt-5 text-xl font-semibold">Noch keine Abteilung</h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Erstelle deine erste Abteilung und lade dein Team ein. Wurdest du eingeladen? Dann erscheint die
            Abteilung hier automatisch, sobald du mit der eingeladenen Adresse angemeldet bist ({profile.email}).
          </p>
          <div className="mt-6">
            <CreateDepartmentDialog primary />
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => {
            const avg = averages[d.id] ?? [];
            return (
              <Link
                key={d.id}
                href={`/d/${d.id}`}
                className="group flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold leading-snug">{d.name}</h2>
                  <Badge variant={d.role === "member" ? "secondary" : "default"}>{ROLE_LABEL[d.role]}</Badge>
                </div>
                <div className="mt-2 flex items-center gap-4 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><Users className="size-4" /> {d.member_count}</span>
                  <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" /> {d.current_year}</span>
                </div>
                <div className="mt-5 flex h-14 items-end gap-1" aria-label="Durchschnittliche Auslastung pro Monat">
                  {avg.map((v, i) => (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1">
                      <div className="flex h-10 w-full items-end overflow-hidden rounded-sm bg-muted">
                        <div
                          className={cn("w-full rounded-sm transition-all", LEVEL_BAR[level(v, d.max_percent)])}
                          style={{ height: `${Math.min(100, (v / d.max_percent) * 100)}%` }}
                          title={`${MONTHS[i]}: Ø ${v} %`}
                        />
                      </div>
                      <span className={cn("text-[9px] text-muted-foreground", i === month && d.current_year === new Date().getFullYear() && "font-bold text-foreground")}>
                        {MONTHS[i][0]}
                      </span>
                    </div>
                  ))}
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                  Board öffnen <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
