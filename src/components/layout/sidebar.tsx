"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Boxes,
  Building2,
  Tags,
  Receipt,
  Settings,
  Compass,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard, exact: true },
  { href: "/services", label: "Dịch vụ", icon: Boxes },
  { href: "/vendors", label: "Nhà cung cấp", icon: Building2 },
  { href: "/categories", label: "Danh mục", icon: Tags },
  { href: "/payments", label: "Thanh toán", icon: Receipt },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];

export function Sidebar({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <div className={cn("flex h-full flex-col gap-1", className)}>
      <Link
        href="/"
        className="mb-4 flex items-center gap-2 px-3 py-1 text-lg font-semibold"
      >
        <Compass className="size-6 text-primary" />
        <span>CompassOps</span>
      </Link>
      <nav className="flex flex-col gap-1">
        {NAV.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto px-3 py-4 text-xs text-muted-foreground">
        Self-hosted · SQLite
      </div>
    </div>
  );
}
