export type Role = "owner" | "admin" | "member";

export type Profile = {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
};

export type Department = {
  id: string;
  name: string;
  created_by: string | null;
  max_percent: number;
  auto_reset: boolean;
  current_year: number;
  invite_domain: string | null;
  created_at: string;
};

export type Member = {
  department_id: string;
  user_id: string;
  role: Role;
  team_lead: string | null;
  org_unit: string | null;
  joined_at: string;
  profile: Profile;
};

export type Invitation = {
  id: string;
  department_id: string;
  email: string;
  role: "admin" | "member";
  created_at: string;
};

export type CapacityRow = {
  department_id: string;
  user_id: string;
  year: number;
  month: number;
  percent: number;
};

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "User",
};
