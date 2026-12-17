import { cn } from "@/lib/utils";

const PALETTE = [
  "bg-indigo-100 text-indigo-700", "bg-emerald-100 text-emerald-700", "bg-sky-100 text-sky-700",
  "bg-amber-100 text-amber-800", "bg-rose-100 text-rose-700", "bg-violet-100 text-violet-700",
  "bg-teal-100 text-teal-700", "bg-orange-100 text-orange-700",
];

export function initials(first?: string | null, last?: string | null, email?: string | null) {
  const i = `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
  return i || (email?.[0]?.toUpperCase() ?? "?");
}

export function Avatar({ seed, label, className }: { seed: string; label: string; className?: string }) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        PALETTE[h % PALETTE.length],
        className,
      )}
    >
      {label}
    </span>
  );
}
