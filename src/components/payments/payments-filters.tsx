"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Option = { id: string; name: string };

export type PaymentsFilterValues = {
  from?: string;
  to?: string;
  vendor?: string;
  service?: string;
};

export function PaymentsFilters({
  vendors,
  services,
  current,
}: {
  vendors: Option[];
  services: Option[];
  current: PaymentsFilterValues;
}) {
  const router = useRouter();
  const pathname = usePathname();

  function pushWith(patch: Partial<PaymentsFilterValues>) {
    const merged = { ...current, ...patch };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  const hasFilters = !!(current.from || current.to || current.vendor || current.service);

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <Label htmlFor="pf-from" className="text-xs">
          Từ ngày
        </Label>
        <Input
          id="pf-from"
          type="date"
          value={current.from ?? ""}
          onChange={(e) => pushWith({ from: e.target.value || undefined })}
        />
      </div>
      <div>
        <Label htmlFor="pf-to" className="text-xs">
          Đến ngày
        </Label>
        <Input
          id="pf-to"
          type="date"
          value={current.to ?? ""}
          onChange={(e) => pushWith({ to: e.target.value || undefined })}
        />
      </div>
      <div>
        <Label htmlFor="pf-vendor" className="text-xs">
          Nhà cung cấp
        </Label>
        <NativeSelect
          id="pf-vendor"
          value={current.vendor ?? ""}
          onChange={(e) => pushWith({ vendor: e.target.value || undefined })}
        >
          <option value="">Tất cả</option>
          {vendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div>
        <Label htmlFor="pf-service" className="text-xs">
          Dịch vụ
        </Label>
        <NativeSelect
          id="pf-service"
          value={current.service ?? ""}
          onChange={(e) => pushWith({ service: e.target.value || undefined })}
        >
          <option value="">Tất cả</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      {hasFilters && (
        <Link href={pathname} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
          <X className="size-3.5" /> Xoá lọc
        </Link>
      )}
    </div>
  );
}
