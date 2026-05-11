import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { NewServiceButton } from "@/components/services/new-service-button";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [vendors, categories] = await Promise.all([
    prisma.vendor.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="flex min-h-screen">
      <aside className="bg-sidebar hidden w-64 shrink-0 border-r p-4 lg:flex lg:flex-col">
        <Sidebar />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          action={
            <NewServiceButton vendors={vendors} categories={categories}>
              <span className="inline-flex items-center gap-1.5">
                <Plus className="size-4" /> Dịch vụ
              </span>
            </NewServiceButton>
          }
        />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
      <p className="sr-only">
        <Link href="/">CompassOps</Link>
      </p>
    </div>
  );
}
