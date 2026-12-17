import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Department, Invitation, Member, Profile, Role } from "@/lib/types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");
  return { supabase, userId };
});

export const getMyProfile = cache(async (): Promise<Profile> => {
  const { supabase, userId } = await getSession();
  const { data } = await supabase
    .from("profiles")
    .select("id, email, first_name, last_name")
    .eq("id", userId)
    .single();
  if (!data) redirect("/login");
  return data as Profile;
});

/** Profil muss Vor- und Nachname haben, sonst geht es zuerst zum Onboarding. */
export async function requireCompleteProfile() {
  const profile = await getMyProfile();
  if (!profile.first_name || !profile.last_name) redirect("/onboarding");
  return profile;
}

export type DepartmentSummary = Department & { role: Role; member_count: number };

export const getMyDepartments = cache(async (): Promise<DepartmentSummary[]> => {
  const { supabase, userId } = await getSession();
  await supabase.rpc("accept_my_invitations");
  const { data, error } = await supabase
    .from("department_members")
    .select("role, department:departments(*, department_members(count))")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? [])
    .map((row) => {
      const d = row.department as unknown as Department & { department_members: { count: number }[] };
      return {
        ...d,
        role: row.role as Role,
        member_count: d.department_members?.[0]?.count ?? 0,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
});

export const getDepartment = cache(async (id: string) => {
  const { supabase, userId } = await getSession();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: year, error: yearError } = await supabase.rpc("ensure_current_year", { dept: id });
  if (yearError) notFound();
  const [{ data: department }, { data: members }] = await Promise.all([
    supabase.from("departments").select("*").eq("id", id).single(),
    supabase
      .from("department_members")
      .select("department_id, user_id, role, team_lead, org_unit, joined_at, profile:profiles(id, email, first_name, last_name)")
      .eq("department_id", id),
  ]);
  if (!department) notFound();
  const list = ((members ?? []) as unknown as Member[]).sort((a, b) =>
    `${a.profile.last_name ?? ""} ${a.profile.first_name ?? ""} ${a.profile.email}`.localeCompare(
      `${b.profile.last_name ?? ""} ${b.profile.first_name ?? ""} ${b.profile.email}`,
      "de",
    ),
  );
  const me = list.find((m) => m.user_id === userId);
  if (!me) notFound();
  return { department: { ...(department as Department), current_year: year as number }, members: list, me, userId };
});

export async function getYears(departmentId: string, currentYear: number) {
  const { supabase } = await getSession();
  const { data } = await supabase
    .from("capacities")
    .select("year")
    .eq("department_id", departmentId)
    .lt("year", currentYear)
    .order("year", { ascending: false });
  const years = Array.from(new Set((data ?? []).map((r) => r.year as number)));
  return [currentYear, ...years];
}

export async function getCapacities(departmentId: string, year: number) {
  const { supabase } = await getSession();
  const { data, error } = await supabase
    .from("capacities")
    .select("user_id, month, percent")
    .eq("department_id", departmentId)
    .eq("year", year);
  if (error) throw error;
  return data ?? [];
}

export async function getInvitations(departmentId: string): Promise<Invitation[]> {
  const { supabase } = await getSession();
  const { data } = await supabase
    .from("invitations")
    .select("id, department_id, email, role, created_at")
    .eq("department_id", departmentId)
    .order("created_at", { ascending: false });
  return (data ?? []) as Invitation[];
}
