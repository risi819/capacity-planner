"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) throw new Error("Nicht angemeldet");
  return { supabase, userId };
}

function fail(error: unknown): ActionResult {
  const msg =
    typeof error === "object" && error && "message" in error ? String((error as { message: string }).message) : "";
  return { ok: false, error: msg || "Etwas ist schiefgelaufen. Bitte versuche es erneut." };
}

const clean = (v: FormDataEntryValue | null, max = 120) => String(v ?? "").trim().slice(0, max);

export async function saveProfile(_: unknown, form: FormData): Promise<ActionResult> {
  const { supabase, userId } = await session();
  const first_name = clean(form.get("first_name"), 80);
  const last_name = clean(form.get("last_name"), 80);
  if (!first_name || !last_name) return { ok: false, error: "Bitte Vor- und Nachname angeben." };
  const { error } = await supabase.from("profiles").update({ first_name, last_name }).eq("id", userId);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  const next = clean(form.get("next"), 300);
  if (next.startsWith("/") && !next.startsWith("//")) redirect(next);
  return { ok: true, message: "Profil gespeichert" };
}

export async function createDepartment(_: unknown, form: FormData): Promise<ActionResult> {
  const { supabase } = await session();
  const name = clean(form.get("name"));
  if (!name) return { ok: false, error: "Bitte einen Namen angeben." };
  const { data, error } = await supabase.rpc("create_department", { dept_name: name });
  if (error) return fail(error);
  redirect(`/d/${data}`);
}

export async function inviteMembers(departmentId: string, emails: string[], role: "admin" | "member"): Promise<
  ActionResult & { invited?: string[]; failed?: { email: string; error: string }[] }
> {
  const { supabase } = await session();
  const unique = Array.from(new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean)));
  if (!unique.length) return { ok: false, error: "Bitte mindestens eine E-Mail-Adresse angeben." };

  const invited: string[] = [];
  const failed: { email: string; error: string }[] = [];
  const admin = createAdminClient();
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;

  for (const email of unique) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      failed.push({ email, error: "Keine gültige E-Mail-Adresse" });
      continue;
    }
    const { error } = await supabase.from("invitations").insert({ department_id: departmentId, email, role });
    if (error) {
      failed.push({ email, error: error.code === "23505" ? "Bereits eingeladen" : error.message });
      continue;
    }
    invited.push(email);
    // Neue Personen bekommen eine Einladungs-Mail; bestehende Konten treten beim nächsten Login bei.
    if (admin) {
      await admin.auth.admin
        .inviteUserByEmail(email, { redirectTo: `${origin}/auth/callback?next=/d/${departmentId}` })
        .catch(() => undefined);
    }
  }
  revalidatePath(`/d/${departmentId}`, "layout");
  return { ok: true, invited, failed };
}

export async function revokeInvitation(departmentId: string, invitationId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.from("invitations").delete().eq("id", invitationId);
  if (error) return fail(error);
  revalidatePath(`/d/${departmentId}`, "layout");
  return { ok: true };
}

export async function setMemberRole(departmentId: string, userId: string, role: "admin" | "member"): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase
    .from("department_members")
    .update({ role })
    .eq("department_id", departmentId)
    .eq("user_id", userId);
  if (error) return fail(error);
  revalidatePath(`/d/${departmentId}`, "layout");
  return { ok: true };
}

export async function removeMember(departmentId: string, userId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error, count } = await supabase
    .from("department_members")
    .delete({ count: "exact" })
    .eq("department_id", departmentId)
    .eq("user_id", userId);
  if (error) return fail(error);
  if (!count) return { ok: false, error: "Keine Berechtigung" };
  revalidatePath(`/d/${departmentId}`, "layout");
  return { ok: true };
}

export async function leaveDepartment(departmentId: string): Promise<ActionResult> {
  const { userId } = await session();
  const res = await removeMember(departmentId, userId);
  if (!res.ok) return res;
  redirect("/");
}

export async function transferOwnership(departmentId: string, userId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("transfer_ownership", { dept: departmentId, new_owner: userId });
  if (error) return fail(error);
  revalidatePath(`/d/${departmentId}`, "layout");
  return { ok: true };
}

export async function updateDepartment(
  departmentId: string,
  patch: { name?: string; max_percent?: number; auto_reset?: boolean; invite_domain?: string | null },
): Promise<ActionResult> {
  const { supabase } = await session();
  const update: Record<string, unknown> = {};
  if (patch.name !== undefined) {
    const name = patch.name.trim().slice(0, 120);
    if (!name) return { ok: false, error: "Der Name darf nicht leer sein." };
    update.name = name;
  }
  if (patch.max_percent !== undefined) {
    const m = Math.round(patch.max_percent);
    if (!Number.isFinite(m) || m < 1 || m > 1000) return { ok: false, error: "Maximum zwischen 1 und 1000 %." };
    update.max_percent = m;
  }
  if (patch.auto_reset !== undefined) update.auto_reset = patch.auto_reset;
  if (patch.invite_domain !== undefined) {
    const d = patch.invite_domain?.trim().toLowerCase().replace(/^@/, "") || null;
    if (d && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) return { ok: false, error: "Keine gültige Domain." };
    update.invite_domain = d;
  }
  const { error } = await supabase.from("departments").update(update).eq("id", departmentId);
  if (error) return fail(error);
  revalidatePath(`/d/${departmentId}`, "layout");
  revalidatePath("/");
  return { ok: true, message: "Gespeichert" };
}

export async function startNewYear(departmentId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { data, error } = await supabase.rpc("start_new_year", { dept: departmentId });
  if (error) return fail(error);
  revalidatePath(`/d/${departmentId}`, "layout");
  return { ok: true, message: `Das Jahr ${data} ist gestartet. Alle Kapazitäten stehen auf 0 %.` };
}

export async function deleteDepartment(departmentId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error, count } = await supabase.from("departments").delete({ count: "exact" }).eq("id", departmentId);
  if (error) return fail(error);
  if (!count) return { ok: false, error: "Nur der Owner kann die Abteilung löschen." };
  revalidatePath("/");
  redirect("/");
}
