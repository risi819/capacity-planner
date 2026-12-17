"use client";

import { useState, useTransition } from "react";
import { LogOut, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteDepartment, leaveDepartment } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Department } from "@/lib/types";

export function DangerZone({ department, isOwner }: { department: Department; isOwner: boolean }) {
  const [pending, start] = useTransition();
  const [confirmName, setConfirmName] = useState("");

  if (!isOwner) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Abteilung verlassen</CardTitle>
          <CardDescription>Du verlierst den Zugriff auf dieses Board. Deine eingetragenen Werte werden gelöscht.</CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" disabled={pending}><LogOut /> Verlassen</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>„{department.name}“ verlassen?</AlertDialogTitle>
                <AlertDialogDescription>Um wieder Zugriff zu bekommen, muss dich ein Admin erneut einladen.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                <AlertDialogAction destructive onClick={() => start(async () => {
                  const res = await leaveDepartment(department.id);
                  if (res && !res.ok) toast.error(res.error);
                })}>Verlassen</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-destructive">Abteilung löschen</CardTitle>
        <CardDescription>Löscht das Board mit allen Jahren und Einladungen endgültig.</CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog onOpenChange={() => setConfirmName("")}>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={pending}>
              <Trash2 /> Abteilung löschen
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Wirklich löschen?</AlertDialogTitle>
              <AlertDialogDescription>
                Tippe <b className="font-medium text-foreground">{department.name}</b> ein, um zu bestätigen.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Input value={confirmName} onChange={(e) => setConfirmName(e.target.value)} placeholder={department.name} />
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction
                destructive
                disabled={confirmName.trim() !== department.name}
                onClick={() => start(async () => {
                  const res = await deleteDepartment(department.id);
                  if (res && !res.ok) toast.error(res.error);
                })}
              >
                Endgültig löschen
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
