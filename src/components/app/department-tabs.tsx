"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export function DepartmentTabs({ id, isAdmin }: { id: string; isAdmin: boolean }) {
  const path = usePathname();
  const tabs = [
    { href: `/d/${id}`, label: "Board", icon: LayoutGrid },
    { href: `/d/${id}/settings`, label: isAdmin ? "Team & Einstellungen" : "Team", icon: isAdmin ? Settings : Users },
  ];
  return (
    <nav className="inline-flex self-start rounded-xl border bg-muted/50 p-1 lg:self-auto">
      {tabs.map((t) => {
        const active = path === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition",
              active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <t.icon className="size-4" /> {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
