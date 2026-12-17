"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, CloudOff, Loader2, Lock, MoreHorizontal, Search, X, ArrowRightToLine, Eraser } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  LEVEL_BAR, LEVEL_CELL, MONTHS, MONTHS_LONG, buildGrid, displayName, emptyMonths, level, monthTotals,
  parsePercent, yearAverage, type Grid,
} from "@/lib/capacity";
import type { Department, Member } from "@/lib/types";
import { Avatar, initials } from "@/components/ui/avatar";
import { StatCards } from "./stat-cards";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type SaveState = "idle" | "saving" | "saved" | "error";

type Props = {
  department: Department;
  members: Member[];
  meId: string;
  isAdmin: boolean;
  year: number;
  rows: { user_id: string; month: number; percent: number }[];
};

export function Board({ department, members: initialMembers, meId, isAdmin, year, rows }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const editableYear = year === department.current_year;
  const max = department.max_percent;

  const [members, setMembers] = useState(initialMembers);
  const [grid, setGrid] = useState<Grid>(() => buildGrid(initialMembers.map((m) => m.user_id), rows));
  const [query, setQuery] = useState("");
  const [orgFilter, setOrgFilter] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const pending = useRef(0);

  // Server-Daten übernehmen, wenn die Seite neu geladen wird (z.B. nach Einladung oder Jahreswechsel).
  const [source, setSource] = useState({ initialMembers, rows });
  if (source.initialMembers !== initialMembers || source.rows !== rows) {
    setSource({ initialMembers, rows });
    setMembers(initialMembers);
    setGrid(buildGrid(initialMembers.map((m) => m.user_id), rows));
  }

  // Live-Updates von Kolleginnen und Kollegen
  useEffect(() => {
    const channel = supabase
      .channel(`board-${department.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "capacities", filter: `department_id=eq.${department.id}` },
        (payload) => {
          const r = (payload.eventType === "DELETE" ? payload.old : payload.new) as {
            user_id: string; year: number; month: number; percent: number;
          };
          if (!r || r.year !== year) return;
          setGrid((g) => {
            const row = [...(g[r.user_id] ?? emptyMonths())];
            row[r.month - 1] = payload.eventType === "DELETE" ? 0 : r.percent;
            return { ...g, [r.user_id]: row };
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "department_members", filter: `department_id=eq.${department.id}` },
        (payload) => {
          const r = payload.new as Member;
          setMembers((ms) => ms.map((m) => (m.user_id === r.user_id ? { ...m, team_lead: r.team_lead, org_unit: r.org_unit, role: r.role } : m)));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, department.id, year]);

  const track = useCallback(async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    pending.current += 1;
    setSave("saving");
    const { error } = await fn();
    pending.current -= 1;
    if (error) {
      setSave("error");
      toast.error("Nicht gespeichert", { description: error.message });
      return false;
    }
    if (pending.current === 0) setSave("saved");
    return true;
  }, []);

  const canEditRow = useCallback((userId: string) => editableYear && (isAdmin || userId === meId), [editableYear, isAdmin, meId]);

  const setCell = useCallback(
    async (userId: string, month: number, value: number) => {
      const previous = grid[userId]?.[month] ?? 0;
      if (previous === value) return;
      if (value > max) {
        toast.error(`Maximal ${max} % pro Monat`, { description: "Das Maximum legt ein Admin in den Einstellungen fest." });
        return;
      }
      setGrid((g) => {
        const row = [...(g[userId] ?? emptyMonths())];
        row[month] = value;
        return { ...g, [userId]: row };
      });
      const ok = await track(() =>
        supabase.from("capacities").upsert(
          { department_id: department.id, user_id: userId, year, month: month + 1, percent: value },
          { onConflict: "department_id,user_id,year,month" },
        ),
      );
      if (!ok) {
        setGrid((g) => {
          const row = [...(g[userId] ?? emptyMonths())];
          row[month] = previous;
          return { ...g, [userId]: row };
        });
      }
    },
    [grid, max, track, supabase, department.id, year],
  );

  const setRow = useCallback(
    async (userId: string, values: number[]) => {
      const previous = grid[userId] ?? emptyMonths();
      setGrid((g) => ({ ...g, [userId]: values }));
      const ok = await track(() =>
        supabase.from("capacities").upsert(
          values.map((percent, i) => ({ department_id: department.id, user_id: userId, year, month: i + 1, percent })),
          { onConflict: "department_id,user_id,year,month" },
        ),
      );
      if (!ok) setGrid((g) => ({ ...g, [userId]: previous }));
    },
    [grid, track, supabase, department.id, year],
  );

  const setMemberField = useCallback(
    async (userId: string, field: "team_lead" | "org_unit", value: string) => {
      const v = value.trim() || null;
      const before = members.find((m) => m.user_id === userId)?.[field] ?? null;
      if (before === v) return;
      setMembers((ms) => ms.map((m) => (m.user_id === userId ? { ...m, [field]: v } : m)));
      const ok = await track(() =>
        supabase.from("department_members").update({ [field]: v }).eq("department_id", department.id).eq("user_id", userId),
      );
      if (!ok) setMembers((ms) => ms.map((m) => (m.user_id === userId ? { ...m, [field]: before } : m)));
    },
    [members, track, supabase, department.id],
  );

  // Filter
  const orgUnits = useMemo(
    () => Array.from(new Set(members.map((m) => m.org_unit).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b, "de")),
    [members],
  );
  const teamLeadOptions = useMemo(
    () => Array.from(new Set([...members.map((m) => displayName(m.profile)), ...(members.map((m) => m.team_lead).filter(Boolean) as string[])])).sort(),
    [members],
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (orgFilter && m.org_unit !== orgFilter) return false;
      if (!q) return true;
      return [displayName(m.profile), m.profile.email, m.team_lead ?? "", m.org_unit ?? ""].some((s) => s.toLowerCase().includes(q));
    });
  }, [members, query, orgFilter]);
  // Eigene Zeile zuerst – so findet man sich sofort.
  const ordered = useMemo(() => {
    const mine = visible.filter((m) => m.user_id === meId);
    return [...mine, ...visible.filter((m) => m.user_id !== meId)];
  }, [visible, meId]);
  const visibleIds = useMemo(() => ordered.map((m) => m.user_id), [ordered]);
  const totals = useMemo(() => monthTotals(grid, visibleIds, max), [grid, visibleIds, max]);
  const filtered = visible.length !== members.length;

  const now = new Date();
  const currentMonth = now.getFullYear() === year ? now.getMonth() : -1;

  // Tastatur-Navigation zwischen den Monatszellen
  const tableRef = useRef<HTMLTableElement>(null);
  const focusCell = useCallback((row: number, col: number) => {
    const el = tableRef.current?.querySelector<HTMLInputElement>(`input[data-cell="${row}-${col}"]`);
    if (el) {
      el.focus();
      el.select();
    }
  }, []);

  const allTotals = useMemo(() => monthTotals(grid, members.map((m) => m.user_id), max), [grid, members, max]);
  const monthForMe = now.getFullYear() === year ? now.getMonth() : 0;

  return (
    <div className="flex flex-col gap-4">
      <StatCards totals={allTotals} count={members.length} max={max} year={year} myValue={grid[meId]?.[monthForMe] ?? null} />
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Person, Team Lead, Org Unit suchen…" className="pl-9" />
            {query && (
              <button onClick={() => setQuery("")} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-accent" aria-label="Suche leeren">
                <X className="size-3.5" />
              </button>
            )}
          </div>
          {orgUnits.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {orgUnits.map((o) => (
                <button
                  key={o}
                  onClick={() => setOrgFilter((f) => (f === o ? null : o))}
                  className={cn(
                    "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition",
                    orgFilter === o ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent",
                  )}
                >
                  {o}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <Legend max={max} />
          <SaveIndicator state={save} editable={editableYear} />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table ref={tableRef} className="w-full min-w-[1260px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-muted/40">
                <th className="sticky left-0 z-20 w-[220px] min-w-[220px] border-b bg-muted/40 px-4 py-2 text-left align-bottom text-xs font-medium text-muted-foreground backdrop-blur">
                  <span className="text-[11px] tracking-wide uppercase">
                    {filtered ? `Summe (${visible.length} von ${members.length})` : `Summe Team (${members.length})`}
                  </span>
                </th>
                <th className="w-[160px] min-w-[160px] border-b px-3 py-2" />
                <th className="w-[170px] min-w-[170px] border-b px-3 py-2" />
                {totals.map((t, i) => {
                  const lv = level(t.ratio * max, max);
                  return (
                    <th key={i} className={cn("border-b px-1.5 pt-3 pb-2 align-bottom", i === currentMonth && "bg-primary/[0.06]")}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="flex cursor-default flex-col items-center gap-1">
                            <span className="font-mono text-[13px] font-semibold tabular-nums text-foreground">{t.total}%</span>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div className={cn("h-full rounded-full transition-all duration-500", LEVEL_BAR[lv])} style={{ width: `${Math.min(100, t.ratio * 100)}%` }} />
                            </div>
                            <span className={cn("text-[10px] font-medium", t.free > 0 ? "text-emerald-700" : "text-rose-600")}>
                              {t.free > 0 ? `frei ${t.free}%` : "voll"}
                            </span>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>
                          {MONTHS_LONG[i]}: {t.total} % von {t.capacity} % verplant · {t.free} % frei
                        </TooltipContent>
                      </Tooltip>
                    </th>
                  );
                })}
                <th className="w-[64px] min-w-[64px] border-b px-2" />
                <th className="w-[44px] min-w-[44px] border-b" />
              </tr>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="sticky left-0 z-20 border-b bg-card px-4 py-2.5 font-medium">Name</th>
                <th className="border-b px-3 py-2.5 font-medium">Team Lead</th>
                <th className="border-b px-3 py-2.5 font-medium">Org Unit</th>
                {MONTHS.map((m, i) => (
                  <th key={m} className={cn("border-b px-1.5 py-2.5 text-center font-medium", i === currentMonth && "bg-primary/[0.06] font-semibold text-primary")}>
                    {m}
                  </th>
                ))}
                <th className="border-b px-2 py-2.5 text-center font-medium">Ø</th>
                <th className="border-b" />
              </tr>
            </thead>
            <tbody>
              {ordered.map((m, rowIdx) => (
                <BoardRow
                  key={m.user_id}
                  member={m}
                  rowIdx={rowIdx}
                  values={grid[m.user_id] ?? emptyMonths()}
                  isMe={m.user_id === meId}
                  editable={canEditRow(m.user_id)}
                  max={max}
                  currentMonth={currentMonth}
                  teamLeadOptions={teamLeadOptions}
                  orgUnits={orgUnits}
                  rowCount={ordered.length}
                  onCell={setCell}
                  onRow={setRow}
                  onField={setMemberField}
                  focusCell={focusCell}
                />
              ))}
              {ordered.length === 0 && (
                <tr>
                  <td colSpan={17} className="px-4 py-12 text-center text-muted-foreground">
                    Keine Treffer für diese Suche.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <datalist id="team-leads">{teamLeadOptions.map((o) => <option key={o} value={o} />)}</datalist>
      <datalist id="org-units">{orgUnits.map((o) => <option key={o} value={o} />)}</datalist>
      {editableYear && (
        <p className="text-xs text-muted-foreground">
          Tipp: Zelle anklicken und Zahl tippen. Mit <Kbd>↑</Kbd> <Kbd>↓</Kbd> <Kbd>←</Kbd> <Kbd>→</Kbd> oder <Kbd>Enter</Kbd> springst du
          weiter. Änderungen werden sofort gespeichert und sind für alle live sichtbar.
        </p>
      )}
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border bg-muted px-1 py-px font-mono text-[10px]">{children}</kbd>;
}

function Legend({ max }: { max: number }) {
  const items = [
    { l: "low" as const, t: `< ${Math.round(max * 0.5)}%` },
    { l: "mid" as const, t: `< ${Math.round(max * 0.8)}%` },
    { l: "high" as const, t: `< ${max}%` },
    { l: "full" as const, t: `${max}%` },
  ];
  return (
    <div className="hidden items-center gap-2.5 md:flex">
      {items.map((i) => (
        <span key={i.l} className="inline-flex items-center gap-1">
          <span className={cn("size-2.5 rounded-full", LEVEL_BAR[i.l])} />
          {i.t}
        </span>
      ))}
    </div>
  );
}

function SaveIndicator({ state, editable }: { state: SaveState; editable: boolean }) {
  if (!editable)
    return (
      <Badge variant="amber"><Lock /> Archiv – nur lesen</Badge>
    );
  if (state === "saving") return <span className="inline-flex items-center gap-1"><Loader2 className="size-3.5 animate-spin" /> Speichert…</span>;
  if (state === "error") return <span className="inline-flex items-center gap-1 text-destructive"><CloudOff className="size-3.5" /> Fehler</span>;
  if (state === "saved") return <span className="inline-flex items-center gap-1 text-emerald-700"><Check className="size-3.5" /> Gespeichert</span>;
  return <span className="inline-flex items-center gap-1"><Check className="size-3.5" /> Alles gespeichert</span>;
}

type RowProps = {
  member: Member;
  rowIdx: number;
  values: number[];
  isMe: boolean;
  editable: boolean;
  max: number;
  currentMonth: number;
  teamLeadOptions: string[];
  orgUnits: string[];
  rowCount: number;
  onCell: (userId: string, month: number, value: number) => void;
  onRow: (userId: string, values: number[]) => void;
  onField: (userId: string, field: "team_lead" | "org_unit", value: string) => void;
  focusCell: (row: number, col: number) => void;
};

const BoardRow = memo(function BoardRow({
  member, rowIdx, values, isMe, editable, max, currentMonth, rowCount, onCell, onRow, onField, focusCell,
}: RowProps) {
  const name = displayName(member.profile);
  const avg = yearAverage(values);
  const firstFilled = values.findIndex((v) => v > 0);

  return (
    <tr className={cn("group transition-colors hover:bg-muted/30", isMe && "bg-primary/[0.035]")}>
      <td className={cn("sticky left-0 z-10 border-b px-4 py-2 group-hover:bg-muted/60", isMe ? "bg-[color-mix(in_oklch,var(--primary)_4%,var(--card))]" : "bg-card")}>
        <div className="flex items-center gap-2.5">
          <Avatar seed={member.user_id} label={initials(member.profile.first_name, member.profile.last_name, member.profile.email)} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-medium">{name}</span>
              {isMe && <Badge className="px-1.5 py-0 text-[10px]">Du</Badge>}
            </div>
            <div className="truncate text-xs text-muted-foreground">{member.profile.email}</div>
          </div>
        </div>
      </td>
      <td className="border-b px-2 py-1.5">
        <TextCell value={member.team_lead} placeholder="Team Lead" list="team-leads" editable={editable} onSave={(v) => onField(member.user_id, "team_lead", v)} />
      </td>
      <td className="border-b px-2 py-1.5">
        <TextCell value={member.org_unit} placeholder="Org Unit" list="org-units" editable={editable} onSave={(v) => onField(member.user_id, "org_unit", v)} />
      </td>
      {values.map((v, i) => (
        <td key={i} className={cn("border-b px-1 py-1.5", i === currentMonth && "bg-primary/[0.04]")}>
          <PercentCell
            value={v}
            max={max}
            editable={editable}
            label={`${name}, ${MONTHS_LONG[i]}`}
            cellId={`${rowIdx}-${i}`}
            onSave={(n) => onCell(member.user_id, i, n)}
            onNavigate={(dr, dc) => {
              const r = Math.min(rowCount - 1, Math.max(0, rowIdx + dr));
              const c = Math.min(11, Math.max(0, i + dc));
              focusCell(r, c);
            }}
          />
        </td>
      ))}
      <td className="border-b px-2 text-center font-mono text-xs font-medium text-muted-foreground tabular-nums">{avg}%</td>
      <td className="border-b pr-2">
        {editable && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100" aria-label={`Aktionen für ${name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Schnell ausfüllen</DropdownMenuLabel>
              {[100, 80, 50].filter((p) => p <= max).map((p) => (
                <DropdownMenuItem key={p} onSelect={() => onRow(member.user_id, Array(12).fill(p))}>
                  <ArrowRightToLine /> Ganzes Jahr auf {p} %
                </DropdownMenuItem>
              ))}
              {firstFilled >= 0 && (
                <DropdownMenuItem
                  onSelect={() => onRow(member.user_id, values.map((x, i) => (i > firstFilled ? values[firstFilled] : x)))}
                >
                  <ArrowRightToLine /> {MONTHS_LONG[firstFilled]} ({values[firstFilled]} %) auf Folgemonate
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => onRow(member.user_id, emptyMonths())}>
                <Eraser /> Zeile leeren
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </td>
    </tr>
  );
});

function PercentCell({
  value, max, editable, label, cellId, onSave, onNavigate,
}: {
  value: number; max: number; editable: boolean; label: string; cellId: string;
  onSave: (v: number) => void; onNavigate: (dr: number, dc: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const lv = level(value, max);
  const base = "h-9 w-full rounded-lg text-center font-mono text-[13px] tabular-nums transition-colors";

  if (!editable) {
    return (
      <div className={cn(base, "flex items-center justify-center", LEVEL_CELL[lv])} aria-label={`${label}: ${value} %`}>
        {value ? `${value}%` : "–"}
      </div>
    );
  }

  const commit = () => {
    if (draft === null) return;
    const n = parsePercent(draft);
    setDraft(null);
    if (n === null) {
      toast.error("Bitte eine ganze Zahl eingeben", { description: "z.B. 80 für 80 %" });
      return;
    }
    onSave(n);
  };

  const over = draft !== null && (parsePercent(draft) ?? 0) > max;

  return (
    <input
      data-cell={cellId}
      aria-label={`${label} in Prozent`}
      inputMode="numeric"
      autoComplete="off"
      value={draft ?? (value ? `${value}%` : "")}
      placeholder="–"
      onFocus={(e) => {
        setDraft(value ? String(value) : "");
        requestAnimationFrame(() => e.target.select());
      }}
      onChange={(e) => setDraft(e.target.value.replace(/[^\d%]/g, "").slice(0, 5))}
      onBlur={commit}
      onKeyDown={(e) => {
        const nav: Record<string, [number, number]> = {
          ArrowUp: [-1, 0], ArrowDown: [1, 0], Enter: [e.shiftKey ? -1 : 1, 0],
        };
        if (e.key === "Escape") {
          setDraft(value ? String(value) : "");
          (e.target as HTMLInputElement).blur();
          return;
        }
        const input = e.target as HTMLInputElement;
        const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
        const atEnd = input.selectionStart === input.value.length;
        const allSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
        if (e.key === "ArrowLeft" && (atStart || allSelected)) nav.ArrowLeft = [0, -1];
        if (e.key === "ArrowRight" && (atEnd || allSelected)) nav.ArrowRight = [0, 1];
        const move = nav[e.key];
        if (move) {
          e.preventDefault();
          commit();
          onNavigate(move[0], move[1]);
        }
      }}
      className={cn(
        base,
        "cursor-text border border-transparent outline-none placeholder:text-muted-foreground/40 hover:border-border focus:border-primary focus:bg-background focus:ring-[3px] focus:ring-primary/20",
        draft === null && LEVEL_CELL[lv],
        over && "border-destructive text-destructive focus:border-destructive focus:ring-destructive/20",
      )}
    />
  );
}

function TextCell({
  value, placeholder, list, editable, onSave,
}: { value: string | null; placeholder: string; list: string; editable: boolean; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);
  if (!editable) {
    return <div className="truncate px-2 py-1.5 text-sm">{value || <span className="text-muted-foreground/50">–</span>}</div>;
  }
  return (
    <input
      list={list}
      value={draft ?? value ?? ""}
      placeholder={placeholder}
      maxLength={120}
      onFocus={() => {
        cancelled.current = false;
        setDraft(value ?? "");
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== null && !cancelled.current) onSave(draft);
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          cancelled.current = true;
          (e.target as HTMLInputElement).blur();
        }
      }}
      className="h-9 w-full truncate rounded-lg border border-transparent bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground/40 hover:border-border focus:border-primary focus:bg-background focus:ring-[3px] focus:ring-primary/20"
    />
  );
}
