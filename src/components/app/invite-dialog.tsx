"use client";

import { useState, useTransition } from "react";
import { Copy, Loader2, UserPlus, Info } from "lucide-react";
import { toast } from "sonner";
import { inviteMembers } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import type { Department } from "@/lib/types";

export function splitEmails(text: string) {
  return text.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);
}

export function InviteDialog({ department, canInviteAdmins = false }: { department: Department; canInviteAdmins?: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState<{ email: string; error: string }[]>([]);
  const emails = splitEmails(text);
  const domain = department.invite_domain;
  const wrongDomain = domain ? emails.filter((e) => !e.toLowerCase().endsWith(`@${domain}`)) : [];

  function submit() {
    start(async () => {
      const res = await inviteMembers(department.id, emails, role);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setFailed(res.failed ?? []);
      if (res.invited?.length) {
        toast.success(
          res.invited.length === 1 ? `${res.invited[0]} wurde eingeladen` : `${res.invited.length} Personen eingeladen`,
          { description: "Sie sehen das Board, sobald sie sich mit dieser Adresse anmelden." },
        );
      }
      if (!res.failed?.length) {
        setText("");
        setOpen(false);
      } else {
        setText(res.failed.map((f) => f.email).join("\n"));
      }
    });
  }

  function copyLink() {
    navigator.clipboard.writeText(`${window.location.origin}/login?next=/d/${department.id}`);
    toast.success("Link kopiert", { description: "Schick ihn den eingeladenen Personen, z.B. per Teams." });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setFailed([]); }}>
      <DialogTrigger asChild>
        <Button><UserPlus /> Personen einladen</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Personen einladen</DialogTitle>
          <DialogDescription>
            Nur eingeladene Personen haben Zugriff auf das Board. Mehrere Adressen mit Komma oder Zeilenumbruch trennen.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="invite-emails">E-Mail-Adressen</Label>
            <textarea
              id="invite-emails"
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={domain ? `vorname.nachname@${domain}` : "name@beispiel.ch"}
              className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
              autoFocus
            />
            {domain ? (
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <Info className="mt-px size-3.5 shrink-0" /> Es können nur Adressen von <b className="font-medium text-foreground">@{domain}</b> eingeladen werden.
              </p>
            ) : null}
            {wrongDomain.length > 0 && (
              <p className="text-xs text-destructive">Nicht @{domain}: {wrongDomain.join(", ")}</p>
            )}
          </div>
          {canInviteAdmins && (
            <div className="grid gap-2">
              <Label>Rolle</Label>
              <Select value={role} onValueChange={(v) => setRole(v as "member" | "admin")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">User – trägt nur die eigene Zeile ein</SelectItem>
                  <SelectItem value="admin">Admin – lädt ein und bearbeitet das ganze Board</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {failed.length > 0 && (
            <ul className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {failed.map((f) => <li key={f.email}><b className="font-medium">{f.email}</b>: {f.error}</li>)}
            </ul>
          )}
        </div>
        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" onClick={copyLink} type="button"><Copy /> Login-Link kopieren</Button>
          <Button onClick={submit} disabled={pending || emails.length === 0 || wrongDomain.length > 0}>
            {pending && <Loader2 className="animate-spin" />}
            {emails.length > 1 ? `${emails.length} Personen einladen` : "Einladen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
