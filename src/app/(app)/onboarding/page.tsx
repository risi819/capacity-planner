import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileForm } from "@/components/app/profile-form";
import { getMyProfile } from "@/lib/data";

export const metadata: Metadata = { title: "Willkommen" };

export default async function OnboardingPage() {
  const profile = await getMyProfile();
  if (profile.first_name && profile.last_name) redirect("/");
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <span className="mb-2 inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-5" />
          </span>
          <CardTitle className="text-xl">Schön, dass du da bist!</CardTitle>
          <CardDescription>
            Wie heisst du? So erscheinst du auf den Boards deiner Kolleginnen und Kollegen.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm firstName={profile.first_name} lastName={profile.last_name} next="/" submitLabel="Weiter" />
        </CardContent>
      </Card>
    </main>
  );
}
