"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SUPPORTED_CURRENCIES } from "@/lib/format";
import { SERVICE_STATUS_OPTIONS } from "@/lib/labels";

type Option = { id: string; name: string };

export type ServicesFilterValues = {
  q?: string;
  vendor?: string;
  category?: string;
  status?: string;
  currency?: string;
  sort?: string;
};

const SORT_OPTIONS = [
  { value: "renewal", label: "Sắp gia hạn" },
  { value: "name", label: "Tên A→Z" },
  { value: "cost", label: "Chi phí cao→thấp" },
  { value: "created", label: "Mới thêm" },
];

export function ServicesFilters({
  vendors,
  categories,
  current,
}: {
  vendors: Option[];
  categories: Option[];
  current: ServicesFilterValues;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = React.useState(current.q ?? "");

  const pushWith = React.useCallback(
    (patch: Partial<ServicesFilterValues>) => {
      const merged: ServicesFilterValues = { ...current, ...patch };
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    },
    [current, pathname, router],
  );

  const hasFilters =
    !!current.q ||
    !!current.vendor ||
    !!current.category ||
    !!current.status ||
    !!current.currency ||
    (!!current.sort && current.sort !== "renewal");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          pushWith({ q: q.trim() || undefined });
        }}
        className="relative min-w-[200px] flex-1"
      >
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tìm theo tên, mô tả, tag…"
          className="pl-8"
        />
      </form>

      <NativeSelect
        className="w-auto"
        value={current.vendor ?? ""}
        onChange={(e) => pushWith({ vendor: e.target.value || undefined })}
        aria-label="Lọc theo nhà cung cấp"
      >
        <option value="">Mọi nhà cung cấp</option>
        {vendors.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </NativeSelect>

      <NativeSelect
        className="w-auto"
        value={current.category ?? ""}
        onChange={(e) => pushWith({ category: e.target.value || undefined })}
        aria-label="Lọc theo danh mục"
      >
        <option value="">Mọi danh mục</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </NativeSelect>

      <NativeSelect
        className="w-auto"
        value={current.status ?? ""}
        onChange={(e) => pushWith({ status: e.target.value || undefined })}
        aria-label="Lọc theo trạng thái"
      >
        <option value="">Mọi trạng thái</option>
        {SERVICE_STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>

      <NativeSelect
        className="w-auto"
        value={current.currency ?? ""}
        onChange={(e) => pushWith({ currency: e.target.value || undefined })}
        aria-label="Lọc theo đơn vị tiền"
      >
        <option value="">Mọi đơn vị tiền</option>
        {SUPPORTED_CURRENCIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </NativeSelect>

      <NativeSelect
        className="w-auto"
        value={current.sort ?? "renewal"}
        onChange={(e) => pushWith({ sort: e.target.value })}
        aria-label="Sắp xếp"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>

      {hasFilters && (
        <Link href={pathname} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
          <X className="size-3.5" /> Xoá lọc
        </Link>
      )}
    </div>
  );
}
