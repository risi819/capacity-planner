import { Logo } from "@/components/brand/logo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { redirect } from "next/navigation";

export default function SetupPage() {
  if (isSupabaseConfigured) redirect("/");
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-8">
      <Logo />
      <h1 className="text-2xl font-semibold">Fast geschafft – die Datenbank fehlt noch</h1>
      <p className="text-muted-foreground">
        Setze die Umgebungsvariablen <code className="rounded bg-muted px-1">NEXT_PUBLIC_SUPABASE_URL</code> und{" "}
        <code className="rounded bg-muted px-1">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (siehe README,
        Abschnitt „Einrichtung“) und starte die App neu.
      </p>
    </main>
  );
}
