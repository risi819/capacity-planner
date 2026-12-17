import type { Metadata } from "next";
import { Logo } from "@/components/brand/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Anmelden" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") ? sp.next : "/";
  const error = typeof sp.error === "string" ? sp.error : undefined;

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[oklch(0.27_0.08_268)] p-12 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 opacity-[0.15] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" />
        <div className="absolute -top-32 -right-32 size-[28rem] rounded-full bg-indigo-400/30 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 size-[26rem] rounded-full bg-emerald-400/20 blur-3xl" />
        <Logo className="relative text-lg [&>span:first-child]:bg-white [&>span:first-child]:text-[oklch(0.27_0.08_268)]" />
        <div className="relative mt-auto max-w-md">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Wer hat wann Luft?
            <br />
            <span className="text-indigo-200">Auf einen Blick.</span>
          </h1>
          <p className="mt-4 text-base text-indigo-100/80">
            Alle Projektmanager tragen ihre Auslastung pro Monat ein. Das ganze Team sieht sofort, wo noch
            Kapazität frei ist – und die Leitung behält den Überblick.
          </p>
          <BoardPreview />
        </div>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          <h2 className="text-2xl font-semibold tracking-tight">Willkommen</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Melde dich mit deinem Firmenkonto an. Kein Firmenkonto? Dann einfach mit deiner E-Mail.
          </p>
          <LoginForm next={next} initialError={error} />
        </div>
      </section>
    </main>
  );
}

function BoardPreview() {
  const rows = [
    { n: "Anna M.", v: [60, 80, 100, 90] },
    { n: "Ben K.", v: [40, 40, 70, 50] },
    { n: "Carla S.", v: [100, 90, 60, 30] },
  ];
  const tone = (v: number) =>
    v >= 100 ? "bg-rose-400/90" : v >= 80 ? "bg-amber-300/90" : v >= 50 ? "bg-lime-300/90" : "bg-emerald-300/90";
  return (
    <div className="mt-10 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
      <div className="mb-2 grid grid-cols-[5rem_repeat(4,1fr)] gap-1.5 text-[11px] text-indigo-200/80">
        <span />
        {["Jan", "Feb", "Mär", "Apr"].map((m) => (
          <span key={m} className="text-center">{m}</span>
        ))}
      </div>
      {rows.map((r) => (
        <div key={r.n} className="mb-1.5 grid grid-cols-[5rem_repeat(4,1fr)] gap-1.5 text-xs">
          <span className="truncate text-indigo-50">{r.n}</span>
          {r.v.map((v, i) => (
            <span key={i} className={`rounded-md py-1 text-center font-medium text-slate-900 ${tone(v)}`}>{v}%</span>
          ))}
        </div>
      ))}
    </div>
  );
}
