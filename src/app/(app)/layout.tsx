import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { UserMenu } from "@/components/app/user-menu";
import { getMyProfile } from "@/lib/data";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const profile = await getMyProfile();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40">
            <Logo className="text-[15px]" />
          </Link>
          <UserMenu profile={profile} />
        </div>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
