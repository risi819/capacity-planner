import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileForm } from "@/components/app/profile-form";
import { getMyProfile } from "@/lib/data";

export const metadata: Metadata = { title: "Profil" };

export default async function ProfilePage() {
  const profile = await getMyProfile();
  return (
    <main className="mx-auto w-full max-w-2xl p-6 sm:py-10">
      <Card>
        <CardHeader>
          <CardTitle>Dein Profil</CardTitle>
          <CardDescription>Angemeldet als {profile.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm firstName={profile.first_name} lastName={profile.last_name} />
        </CardContent>
      </Card>
    </main>
  );
}
