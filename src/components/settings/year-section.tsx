"use client";

import { useTransition } from "react";
import { CalendarPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { startNewYear } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Department } from "@/lib/types";

export function YearSection({ department }: { department: Department }) {
  const [pending, start] = useTransition();
  const next = department.current_year + 1;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Neues Jahr starten</CardTitle>
        <CardDescription>
          Aktuelles Board: <b className="font-medium text-foreground">{department.current_year}</b>. Beim Zurücksetzen bleiben
          alle Personen, Team Leads und Org Units erhalten. Nur die Prozente starten wieder bei 0. Das Jahr{" "}
          {department.current_year} bleibt als Archiv abrufbar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <CalendarPlus />} Board für {next} starten
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Board für {next} starten?</AlertDialogTitle>
              <AlertDialogDescription>
                Alle Kapazitäten starten für {next} bei 0 %. Die Werte aus {department.current_year} werden archiviert und können
                nicht mehr bearbeitet werden. Das kann nicht rückgängig gemacht werden.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction
                onClick={() =>
                  start(async () => {
                    const res = await startNewYear(department.id);
                    if (res.ok) toast.success(res.message);
                    else toast.error(res.error);
                  })
                }
              >
                {next} starten
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
