"use client";

import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, Archive, Download } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { InviteDialog } from "@/components/app/invite-dialog";
import type { Department } from "@/lib/types";

export function BoardToolbar({ department, years, year, isAdmin, isOwner }: { department: Department; years: number[]; year: number; isAdmin: boolean; isOwner: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const archived = year !== department.current_year;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Select value={String(year)} onValueChange={(v) => router.push(Number(v) === department.current_year ? path : `${path}?year=${v}`)}>
          <SelectTrigger className="w-44 bg-card font-medium">
            <span className="inline-flex items-center gap-2">
              {archived ? <Archive className="size-4 text-amber-600" /> : <CalendarDays className="size-4 text-primary" />}
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y} {y === department.current_year ? "· aktuell" : "· Archiv"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="hidden text-sm text-muted-foreground sm:inline">
          Maximum {department.max_percent} % pro Person und Monat
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" asChild>
          <a href={`/d/${department.id}/export?year=${year}`}>
            <Download /> Excel/CSV
          </a>
        </Button>
        {isAdmin && <InviteDialog department={department} canInviteAdmins={isOwner} />}
      </div>
    </div>
  );
}
