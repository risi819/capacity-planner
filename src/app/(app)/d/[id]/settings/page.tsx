import type { Metadata } from "next";
import { getDepartment, getInvitations } from "@/lib/data";
import { TeamSection } from "@/components/settings/team-section";
import { BoardSettings } from "@/components/settings/board-settings";
import { YearSection } from "@/components/settings/year-section";
import { DangerZone } from "@/components/settings/danger-zone";

export const metadata: Metadata = { title: "Team & Einstellungen" };

export default async function SettingsPage({ params }: PageProps<"/d/[id]/settings">) {
  const { id } = await params;
  const { department, members, me } = await getDepartment(id);
  const isAdmin = me.role !== "member";
  const isOwner = me.role === "owner";
  const invitations = isAdmin ? await getInvitations(department.id) : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
      <TeamSection department={department} members={members} invitations={invitations} meId={me.user_id} role={me.role} />
      <div className="grid gap-6">
        {isAdmin && <BoardSettings department={department} isOwner={isOwner} />}
        {isAdmin && <YearSection department={department} />}
        <DangerZone department={department} isOwner={isOwner} />
      </div>
    </div>
  );
}
