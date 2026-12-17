import type { Metadata } from "next";
import { Board } from "@/components/board/board";
import { BoardToolbar } from "@/components/board/board-toolbar";
import { getCapacities, getDepartment, getYears } from "@/lib/data";

export async function generateMetadata({ params }: PageProps<"/d/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { department } = await getDepartment(id);
  return { title: department.name };
}

export default async function BoardPage({ params, searchParams }: PageProps<"/d/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { department, members, me } = await getDepartment(id);
  const years = await getYears(department.id, department.current_year);
  const requested = Number(sp.year);
  const year = years.includes(requested) ? requested : department.current_year;
  const rows = await getCapacities(department.id, year);
  const isAdmin = me.role !== "member";

  return (
    <div className="flex flex-col gap-6">
      <BoardToolbar department={department} years={years} year={year} isAdmin={isAdmin} isOwner={me.role === "owner"} />
      <Board department={department} members={members} meId={me.user_id} isAdmin={isAdmin} year={year} rows={rows} />
    </div>
  );
}
