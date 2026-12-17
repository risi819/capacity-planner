import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DepartmentTabs } from "@/components/app/department-tabs";
import { getDepartment, requireCompleteProfile } from "@/lib/data";
import { ROLE_LABEL } from "@/lib/types";

export default async function DepartmentLayout({ children, params }: LayoutProps<"/d/[id]">) {
  await requireCompleteProfile();
  const { id } = await params;
  const { department, me } = await getDepartment(id);
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground">
            <ChevronLeft className="size-4" /> Abteilungen
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{department.name}</h1>
            <Badge variant={me.role === "member" ? "secondary" : "default"}>{ROLE_LABEL[me.role]}</Badge>
          </div>
        </div>
        <DepartmentTabs id={department.id} isAdmin={me.role !== "member"} />
      </div>
      {children}
    </main>
  );
}
