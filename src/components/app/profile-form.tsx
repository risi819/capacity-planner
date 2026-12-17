"use client";

import { useActionState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveProfile, type ActionResult } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProfileForm({
  firstName, lastName, next, submitLabel = "Speichern",
}: { firstName?: string | null; lastName?: string | null; next?: string; submitLabel?: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(saveProfile, null);
  useEffect(() => {
    if (state?.ok && state.message) toast.success(state.message);
  }, [state]);

  return (
    <form action={action} className="grid gap-5">
      {next && <input type="hidden" name="next" value={next} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="first_name">Vorname</Label>
          <Input id="first_name" name="first_name" defaultValue={firstName ?? ""} required autoComplete="given-name" autoFocus={!firstName} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="last_name">Nachname</Label>
          <Input id="last_name" name="last_name" defaultValue={lastName ?? ""} required autoComplete="family-name" />
        </div>
      </div>
      {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending && <Loader2 className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}
