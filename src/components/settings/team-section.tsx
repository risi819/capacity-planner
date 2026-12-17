"use client";

import { useTransition } from "react";
import { Crown, Mail, MoreHorizontal, Trash2, UserMinus, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import { removeMember, revokeInvitation, setMemberRole, transferOwnership, type ActionResult } from "@/app/actions";
import { Avatar, initials } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InviteDialog } from "@/components/app/invite-dialog";
import { displayName } from "@/lib/capacity";
import { ROLE_LABEL, type Department, type Invitation, type Member, type Role } from "@/lib/types";

export function TeamSection({
  department, members, invitations, meId, role,
}: { department: Department; members: Member[]; invitations: Invitation[]; meId: string; role: Role }) {
  const [pending, start] = useTransition();
  const isOwner = role === "owner";
  const isAdmin = role !== "member";
  const order: Record<Role, number> = { owner: 0, admin: 1, member: 2 };
  const sorted = [...members].sort((a, b) => order[a.role] - order[b.role] || displayName(a.profile).localeCompare(displayName(b.profile), "de"));

  const run = (fn: () => Promise<ActionResult>, success: string) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(success);
      else toast.error(res.error);
    });

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="grid gap-1.5">
          <CardTitle>Team</CardTitle>
          <CardDescription>
            {members.length} {members.length === 1 ? "Person hat" : "Personen haben"} Zugriff auf dieses Board.
          </CardDescription>
        </div>
        {isAdmin && <InviteDialog department={department} canInviteAdmins={isOwner} />}
      </CardHeader>
      <CardContent className="grid gap-6">
        <ul className="divide-y rounded-xl border">
          {sorted.map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 px-4 py-3">
              <Avatar seed={m.user_id} label={initials(m.profile.first_name, m.profile.last_name, m.profile.email)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 truncate font-medium">
                  {displayName(m.profile)}
                  {m.user_id === meId && <span className="text-xs font-normal text-muted-foreground">(du)</span>}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {[m.profile.email, m.org_unit, m.team_lead && `Lead: ${m.team_lead}`].filter(Boolean).join(" · ")}
                </div>
              </div>
              <Badge variant={m.role === "member" ? "secondary" : "default"}>
                {m.role === "owner" && <Crown />}
                {m.role === "admin" && <ShieldCheck />}
                {ROLE_LABEL[m.role]}
              </Badge>
              {isOwner && m.role !== "owner" && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" disabled={pending} aria-label={`Rechte für ${displayName(m.profile)}`}>
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    {m.role === "member" ? (
                      <DropdownMenuItem onSelect={() => run(() => setMemberRole(department.id, m.user_id, "admin"), `${displayName(m.profile)} ist jetzt Admin`)}>
                        <ShieldCheck /> Zum Admin machen
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem onSelect={() => run(() => setMemberRole(department.id, m.user_id, "member"), `${displayName(m.profile)} hat jetzt User-Rechte`)}>
                        <User /> User-Rechte geben
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onSelect={() => {
                        if (confirm(`Owner-Rolle an ${displayName(m.profile)} übergeben? Du wirst danach Admin.`))
                          run(() => transferOwnership(department.id, m.user_id), "Owner-Rolle übergeben");
                      }}
                    >
                      <Crown /> Owner-Rolle übergeben
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => {
                        if (confirm(`${displayName(m.profile)} aus der Abteilung entfernen? Die eingetragenen Kapazitäten werden gelöscht.`))
                          run(() => removeMember(department.id, m.user_id), `${displayName(m.profile)} entfernt`);
                      }}
                    >
                      <UserMinus /> Aus Abteilung entfernen
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
        </ul>

        {isAdmin && invitations.length > 0 && (
          <div className="grid gap-2">
            <h3 className="text-sm font-medium">Offene Einladungen</h3>
            <ul className="divide-y rounded-xl border border-dashed">
              {invitations.map((inv) => (
                <li key={inv.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Mail className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{inv.email}</div>
                    <div className="text-xs text-muted-foreground">
                      Wartet auf erste Anmeldung · eingeladen am {new Date(inv.created_at).toLocaleDateString("de-CH")}
                    </div>
                  </div>
                  <Badge variant="outline">{ROLE_LABEL[inv.role]}</Badge>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={pending}
                    aria-label={`Einladung an ${inv.email} zurückziehen`}
                    onClick={() => run(() => revokeInvitation(department.id, inv.id), "Einladung zurückgezogen")}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid gap-2 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
          <p><b className="font-medium text-foreground">Owner</b> vergibt Rechte, entfernt Personen und kann die Abteilung löschen.</p>
          <p><b className="font-medium text-foreground">Admin</b> lädt ein, bearbeitet das ganze Board und die Einstellungen.</p>
          <p><b className="font-medium text-foreground">User</b> trägt Kapazitäten, Team Lead und Org Unit nur in der eigenen Zeile ein.</p>
        </div>
      </CardContent>
    </Card>
  );
}
