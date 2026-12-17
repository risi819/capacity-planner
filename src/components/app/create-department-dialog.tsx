"use client";

import { useActionState } from "react";
import { Loader2, Plus } from "lucide-react";
import { createDepartment, type ActionResult } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

export function CreateDepartmentDialog({ primary = false }: { primary?: boolean }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(createDepartment, null);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size={primary ? "lg" : "default"}>
          <Plus /> Abteilung erstellen
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={action} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Neue Abteilung</DialogTitle>
            <DialogDescription>
              Du wirst Owner und kannst danach dein Team einladen und Rechte vergeben.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="dept-name">Name der Abteilung</Label>
            <Input id="dept-name" name="name" placeholder="z.B. Projektmanagement Schweiz" required maxLength={120} autoFocus />
          </div>
          {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />} Erstellen
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
