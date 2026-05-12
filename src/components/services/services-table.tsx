"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, CheckCircle2, Pause, Play, Trash2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ServiceFormDialog } from "./service-form-dialog";
import { formatDate, formatMoney } from "@/lib/format";
import {
  BILLING_CYCLE_LABELS,
  SERVICE_STATUS_LABELS,
  STATUS_BADGE_CLASS,
  renewalUrgency,
  type ServiceStatus,
} from "@/lib/labels";
import { cn } from "@/lib/utils";
import {
  bulkDeleteServices,
  bulkSetServiceStatus,
  deleteService,
  markServiceRenewed,
  setServiceStatus,
} from "@/actions/services";
import type { BillingCycle } from "@/lib/renewal";

export type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  vendorId: string;
  vendorName: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string | null;
  cost: number;
  currency: string;
  billingCycle: string;
  customDays: number | null;
  startDate: string;
  lastRenewalDate: string | null;
  nextRenewalDate: string;
  status: string;
  autoRenew: boolean;
  daysLeft: number;
  projectName: string | null;
  authMethod: string | null;
  billingOwner: string | null;
  accountUrl: string | null;
  accountEmail: string | null;
  notes: string | null;
  tags: string | null;
};

type Option = { id: string; name: string };

export function ServicesTable({
  rows,
  vendors,
  categories,
  defaultCurrency,
}: {
  rows: ServiceRow[];
  vendors: Option[];
  categories: Option[];
  defaultCurrency: string;
}) {
  const router = useRouter();
  const [rawSelected, setSelected] = React.useState<Set<string>>(new Set());
  const [editing, setEditing] = React.useState<ServiceRow | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  // Chỉ tính những lựa chọn còn hiển thị (sau khi filter/refresh) — tránh tác động lên dòng đã ẩn.
  const rowIds = React.useMemo(() => new Set(rows.map((r) => r.id)), [rows]);
  const selectedIds = React.useMemo(
    () => [...rawSelected].filter((id) => rowIds.has(id)),
    [rawSelected, rowIds],
  );
  const selected = React.useMemo(() => new Set(selectedIds), [selectedIds]);

  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someChecked = selected.size > 0 && !allChecked;

  function toggleAll(v: boolean) {
    setSelected(v ? new Set(rows.map((r) => r.id)) : new Set());
  }
  function toggleOne(id: string, v: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (v) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function runAction(fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(okMsg);
        router.refresh();
      } else {
        toast.error(res.error ?? "Đã xảy ra lỗi.");
      }
    });
  }

  return (
    <div className="space-y-3">
      {selected.size > 0 && (
        <div className="bg-muted/60 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm">
          <span className="font-medium">Đã chọn {selected.size}</span>
          <div className="flex-1" />
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button size="sm" variant="outline" disabled={pending} />}>
              Đổi trạng thái
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {(Object.keys(SERVICE_STATUS_LABELS) as ServiceStatus[]).map((s) => (
                <DropdownMenuItem
                  key={s}
                  onClick={() =>
                    runAction(() => bulkSetServiceStatus(selectedIds, s), "Đã cập nhật trạng thái.")
                  }
                >
                  {SERVICE_STATUS_LABELS[s]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" variant="destructive" disabled={pending} onClick={() => setBulkDeleteOpen(true)}>
            <Trash2 className="size-3.5" /> Xoá
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Bỏ chọn
          </Button>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allChecked}
                  indeterminate={someChecked}
                  onCheckedChange={(v) => toggleAll(v === true)}
                  aria-label="Chọn tất cả"
                />
              </TableHead>
              <TableHead>Dịch vụ</TableHead>
              <TableHead className="hidden md:table-cell">Nhà cung cấp</TableHead>
              <TableHead className="hidden lg:table-cell">Danh mục</TableHead>
              <TableHead className="text-right">Chi phí</TableHead>
              <TableHead>Gia hạn kế tiếp</TableHead>
              <TableHead className="hidden sm:table-cell">Trạng thái</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-muted-foreground py-10 text-center">
                  Không có dịch vụ nào khớp.
                </TableCell>
              </TableRow>
            )}
            {rows.map((r) => {
              const urgency = renewalUrgency(r.daysLeft);
              const status = r.status as ServiceStatus;
              return (
                <TableRow key={r.id} data-state={selected.has(r.id) ? "selected" : undefined}>
                  <TableCell>
                    <Checkbox
                      checked={selected.has(r.id)}
                      onCheckedChange={(v) => toggleOne(r.id, v === true)}
                      aria-label={`Chọn ${r.name}`}
                    />
                  </TableCell>
                  <TableCell>
                    <Link href={`/services/${r.id}`} className="font-medium hover:underline">
                      {r.name}
                    </Link>
                    <div className="text-muted-foreground text-xs">
                      {BILLING_CYCLE_LABELS[r.billingCycle as BillingCycle]}
                      {r.tags ? ` · ${r.tags}` : ""}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{r.vendorName}</TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {r.categoryIcon ? `${r.categoryIcon} ` : ""}
                    {r.categoryName}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {formatMoney(r.cost, r.currency)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      <span>{formatDate(r.nextRenewalDate)}</span>
                      {status === "ACTIVE" && (
                        <Badge className={cn("w-fit border-transparent", urgency.className)}>
                          {urgency.label}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge className={cn("border-transparent", STATUS_BADGE_CLASS[status])}>
                      {SERVICE_STATUS_LABELS[status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon-sm" aria-label="Tác vụ" />}
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setEditing(r)}>
                          <Pencil className="size-3.5" /> Sửa
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            runAction(() => markServiceRenewed(r.id), "Đã ghi nhận gia hạn.")
                          }
                        >
                          <CheckCircle2 className="size-3.5" /> Đánh dấu đã gia hạn
                        </DropdownMenuItem>
                        {status === "ACTIVE" ? (
                          <DropdownMenuItem
                            onClick={() =>
                              runAction(() => setServiceStatus(r.id, "PAUSED"), "Đã tạm dừng.")
                            }
                          >
                            <Pause className="size-3.5" /> Tạm dừng
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            onClick={() =>
                              runAction(() => setServiceStatus(r.id, "ACTIVE"), "Đã kích hoạt.")
                            }
                          >
                            <Play className="size-3.5" /> Kích hoạt
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingId(r.id)}
                        >
                          <Trash2 className="size-3.5" /> Xoá
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Edit dialog */}
      {editing && (
        <ServiceFormDialog
          open={!!editing}
          onOpenChange={(v) => !v && setEditing(null)}
          vendors={vendors}
          categories={categories}
          defaultCurrency={defaultCurrency}
          service={editing}
        />
      )}

      {/* Delete one */}
      <AlertDialog open={!!deletingId} onOpenChange={(v) => !v && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá dịch vụ?</AlertDialogTitle>
            <AlertDialogDescription>
              Hành động này không thể hoàn tác. Lịch sử thanh toán & nhắc nhở của dịch vụ cũng bị xoá.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => setDeletingId(null)} disabled={pending}>
              Huỷ
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => {
                const id = deletingId!;
                setDeletingId(null);
                runAction(() => deleteService(id), "Đã xoá dịch vụ.");
              }}
            >
              Xoá
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk delete */}
      <AlertDialog open={bulkDeleteOpen} onOpenChange={(v) => !v && setBulkDeleteOpen(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá {selected.size} dịch vụ?</AlertDialogTitle>
            <AlertDialogDescription>Hành động này không thể hoàn tác.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => setBulkDeleteOpen(false)} disabled={pending}>
              Huỷ
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => {
                const ids = [...selected];
                setBulkDeleteOpen(false);
                runAction(() => bulkDeleteServices(ids), "Đã xoá các dịch vụ đã chọn.");
              }}
            >
              Xoá
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
