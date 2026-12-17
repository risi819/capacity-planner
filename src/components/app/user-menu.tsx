"use client";

import Link from "next/link";
import { LogOut, UserRound, LayoutGrid } from "lucide-react";
import { Avatar, initials } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { displayName } from "@/lib/capacity";
import type { Profile } from "@/lib/types";

export function UserMenu({ profile }: { profile: Profile }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex cursor-pointer items-center gap-2 rounded-full p-0.5 pr-2 outline-none transition hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/40">
        <Avatar seed={profile.id} label={initials(profile.first_name, profile.last_name, profile.email)} />
        <span className="hidden text-sm font-medium sm:inline">{displayName(profile)}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="font-medium">{displayName(profile)}</div>
          <div className="truncate text-xs text-muted-foreground">{profile.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/"><LayoutGrid /> Meine Abteilungen</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/profile"><UserRound /> Profil</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <form action="/auth/signout" method="post">
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full"><LogOut /> Abmelden</button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
