import { prisma } from "@/lib/db";
import {
  CategoriesManager,
  type CategoryRow,
} from "@/components/categories/categories-manager";

export const metadata = { title: "Danh mục" };
export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { services: true } } },
  });
  const rows: CategoryRow[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon,
    color: c.color,
    serviceCount: c._count.services,
  }));
  return <CategoriesManager categories={rows} />;
}
