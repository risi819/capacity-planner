"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { updateDepartment } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Department } from "@/lib/types";

export function BoardSettings({ department, isOwner }: { department: Department; isOwner: boolean }) {
  const [name, setName] = useState(department.name);
  const [max, setMax] = useState(String(department.max_percent));
  const [domain, setDomain] = useState(department.invite_domain ?? "");
  const [restrict, setRestrict] = useState(Boolean(department.invite_domain));
  const [pending, start] = useTransition();

  const dirty =
    name !== department.name ||
    Number(max) !== department.max_percent ||
    (isOwner && (restrict ? domain : "") !== (department.invite_domain ?? ""));

  function save() {
    start(async () => {
      const res = await updateDepartment(department.id, {
        name,
        max_percent: Number(max),
        ...(isOwner ? { invite_domain: restrict ? domain : null } : {}),
      });
      if (res.ok) toast.success("Einstellungen gespeichert");
      else toast.error(res.error);
    });
  }

  function toggleAuto(v: boolean) {
    start(async () => {
      const res = await updateDepartment(department.id, { auto_reset: v });
      if (res.ok) toast.success(v ? "Automatischer Jahreswechsel aktiviert" : "Automatischer Jahreswechsel deaktiviert");
      else toast.error(res.error);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Board-Einstellungen</CardTitle>
        <CardDescription>Gilt für alle Personen in dieser Abteilung.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor="s-name">Name der Abteilung</Label>
          <Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="s-max">Maximum pro Person und Monat</Label>
          <div className="relative w-36">
            <Input id="s-max" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, "").slice(0, 4))} className="pr-8" />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">%</span>
          </div>
          <p className="text-xs text-muted-foreground">Höhere Werte können nicht eingetragen werden. Typisch: 100 %.</p>
        </div>
        {isOwner && (
          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="s-restrict">Nur Firmenadressen einladen</Label>
              <Switch id="s-restrict" checked={restrict} onCheckedChange={setRestrict} />
            </div>
            {restrict && (
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">@</span>
                <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="firma.ch" className="pl-7" />
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {restrict ? "Es können nur Adressen dieser Domain eingeladen werden." : "Es kann jede E-Mail-Adresse eingeladen werden."}
            </p>
          </div>
        )}
        <Button onClick={save} disabled={!dirty || pending} className="justify-self-start">
          {pending && <Loader2 className="animate-spin" />} Speichern
        </Button>

        <div className="flex items-start justify-between gap-4 border-t pt-5">
          <div className="grid gap-1">
            <Label htmlFor="s-auto">Jedes Jahr automatisch zurücksetzen</Label>
            <p className="text-xs text-muted-foreground">
              Am 1. Januar startet automatisch ein neues Board mit 0 %. Personen und Angaben bleiben, das alte Jahr wird archiviert.
            </p>
          </div>
          <Switch id="s-auto" defaultChecked={department.auto_reset} onCheckedChange={toggleAuto} disabled={pending} />
        </div>
      </CardContent>
    </Card>
  );
}
