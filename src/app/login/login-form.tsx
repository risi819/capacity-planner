"use client";

import { useState } from "react";
import { Loader2, Mail, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function MicrosoftIcon() {
  return (
    <svg viewBox="0 0 21 21" className="size-4" aria-hidden>
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}

export function LoginForm({ next, initialError }: { next: string; initialError?: string }) {
  const [busy, setBusy] = useState<null | "azure" | "google" | "email">(null);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | undefined>(
    initialError ? "Die Anmeldung hat nicht geklappt. Bitte versuche es erneut." : undefined,
  );

  const callback = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function oauth(provider: "azure" | "google") {
    setBusy(provider);
    setError(undefined);
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: callback(),
        scopes: provider === "azure" ? "openid profile email" : undefined,
        queryParams: provider === "google" ? { prompt: "select_account" } : { prompt: "select_account" },
      },
    });
    if (error) {
      setBusy(null);
      setError("Dieser Anbieter ist noch nicht eingerichtet. Bitte wende dich an den Administrator.");
    }
  }

  async function magicLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy("email");
    setError(undefined);
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: callback() },
    });
    setBusy(null);
    if (error) setError("Der Link konnte nicht gesendet werden. Prüfe die Adresse und versuche es erneut.");
    else setSent(true);
  }

  if (sent) {
    return (
      <div className="mt-8 rounded-2xl border bg-card p-6 text-center shadow-sm">
        <CheckCircle2 className="mx-auto size-10 text-emerald-500" />
        <h3 className="mt-3 font-semibold">Schau in dein Postfach</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Wir haben einen Anmelde-Link an <span className="font-medium text-foreground">{email}</span> geschickt.
        </p>
        <Button variant="link" className="mt-2" onClick={() => setSent(false)}>
          Andere Adresse verwenden
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="grid gap-2.5">
        <Button variant="outline" size="lg" className="justify-center text-sm" disabled={!!busy} onClick={() => oauth("azure")}>
          {busy === "azure" ? <Loader2 className="animate-spin" /> : <MicrosoftIcon />}
          Mit Microsoft anmelden
        </Button>
        <Button variant="outline" size="lg" className="justify-center text-sm" disabled={!!busy} onClick={() => oauth("google")}>
          {busy === "google" ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
          Mit Google anmelden
        </Button>
      </div>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        oder per E-Mail
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={magicLink} className="grid gap-2.5">
        <Label htmlFor="email" className="sr-only">E-Mail</Label>
        <Input
          id="email"
          type="email"
          required
          autoComplete="email"
          placeholder="vorname.nachname@firma.ch"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11"
        />
        <Button type="submit" size="lg" className="text-sm" disabled={!!busy}>
          {busy === "email" ? <Loader2 className="animate-spin" /> : <Mail />}
          Anmelde-Link senden
        </Button>
      </form>

      {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

      <p className="text-xs leading-relaxed text-muted-foreground">
        Du siehst nur Abteilungen, zu denen du eingeladen wurdest. Melde dich mit derselben Adresse an, an die
        die Einladung ging.
      </p>
    </div>
  );
}
