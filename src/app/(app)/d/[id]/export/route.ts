import { NextResponse, type NextRequest } from "next/server";
import { getCapacities, getDepartment } from "@/lib/data";
import { MONTHS_LONG, buildGrid, displayName, monthTotals } from "@/lib/capacity";

const esc = (v: string | number | null | undefined) => {
  const s = String(v ?? "");
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV-Export (Semikolon, UTF-8 mit BOM) – öffnet direkt in Excel. */
export async function GET(request: NextRequest, ctx: RouteContext<"/d/[id]/export">) {
  const { id } = await ctx.params;
  const { department, members } = await getDepartment(id);
  const y = Number(request.nextUrl.searchParams.get("year")) || department.current_year;
  const rows = await getCapacities(department.id, y);
  const ids = members.map((m) => m.user_id);
  const grid = buildGrid(ids, rows);
  const totals = monthTotals(grid, ids, department.max_percent);

  const lines = [
    ["Name", "E-Mail", "Team Lead", "Org Unit", ...MONTHS_LONG].map(esc).join(";"),
    ...members.map((m) =>
      [displayName(m.profile), m.profile.email, m.team_lead, m.org_unit, ...grid[m.user_id]].map(esc).join(";"),
    ),
    ["Summe", "", "", "", ...totals.map((t) => t.total)].map(esc).join(";"),
    ["Frei", "", "", "", ...totals.map((t) => t.free)].map(esc).join(";"),
  ];
  const filename = `${department.name.replace(/[^\p{L}\p{N}-]+/gu, "_")}_${y}.csv`;
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}
