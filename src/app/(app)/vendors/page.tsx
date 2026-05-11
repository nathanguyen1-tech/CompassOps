import { prisma } from "@/lib/db";
import { VendorsManager, type VendorRow } from "@/components/vendors/vendors-manager";

export const metadata = { title: "Nhà cung cấp" };
export const dynamic = "force-dynamic";

export default async function VendorsPage() {
  const vendors = await prisma.vendor.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { services: true } } },
  });
  const rows: VendorRow[] = vendors.map((v) => ({
    id: v.id,
    name: v.name,
    website: v.website,
    contactInfo: v.contactInfo,
    logoUrl: v.logoUrl,
    notes: v.notes,
    serviceCount: v._count.services,
  }));
  return <VendorsManager vendors={rows} />;
}
