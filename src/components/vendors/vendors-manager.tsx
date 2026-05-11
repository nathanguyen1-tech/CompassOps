"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Plus, Trash2, ExternalLink } from "lucide-react";
import { vendorSchema } from "@/lib/schemas";
import { createVendor, updateVendor, deleteVendor } from "@/actions/vendors";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

export type VendorRow = {
  id: string;
  name: string;
  website: string | null;
  contactInfo: string | null;
  logoUrl: string | null;
  notes: string | null;
  serviceCount: number;
};

type FormValues = {
  name: string;
  website: string;
  contactInfo: string;
  logoUrl: string;
  notes: string;
};

function emptyFor(v?: VendorRow): FormValues {
  return {
    name: v?.name ?? "",
    website: v?.website ?? "",
    contactInfo: v?.contactInfo ?? "",
    logoUrl: v?.logoUrl ?? "",
    notes: v?.notes ?? "",
  };
}

export function VendorsManager({ vendors }: { vendors: VendorRow[] }) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<VendorRow | null>(null);
  const [deleting, setDeleting] = React.useState<VendorRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(vendorSchema) as unknown as Resolver<FormValues>,
    defaultValues: emptyFor(),
  });

  function openCreate() {
    setEditing(null);
    reset(emptyFor());
    setDialogOpen(true);
  }
  function openEdit(v: VendorRow) {
    setEditing(v);
    reset(emptyFor(v));
    setDialogOpen(true);
  }

  async function onSubmit(values: FormValues) {
    const res = editing ? await updateVendor(editing.id, values) : await createVendor(values);
    if (res.ok) {
      toast.success(editing ? "Đã cập nhật nhà cung cấp." : "Đã thêm nhà cung cấp.");
      setDialogOpen(false);
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  function doDelete(v: VendorRow) {
    startTransition(async () => {
      const res = await deleteVendor(v.id);
      if (res.ok) {
        toast.success("Đã xoá nhà cung cấp.");
        setDeleting(null);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Nhà cung cấp</h1>
        <Button size="sm" onClick={openCreate}>
          <Plus className="size-3.5" /> Thêm
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tên</TableHead>
              <TableHead className="hidden sm:table-cell">Website</TableHead>
              <TableHead className="hidden md:table-cell">Liên hệ</TableHead>
              <TableHead className="text-right">Dịch vụ</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {vendors.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground py-10 text-center">
                  Chưa có nhà cung cấp nào.
                </TableCell>
              </TableRow>
            )}
            {vendors.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="font-medium">{v.name}</TableCell>
                <TableCell className="hidden sm:table-cell">
                  {v.website ? (
                    <a
                      href={v.website}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary inline-flex items-center gap-1 hover:underline"
                    >
                      {v.website.replace(/^https?:\/\//, "")}
                      <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground hidden md:table-cell">
                  {v.contactInfo ?? "—"}
                </TableCell>
                <TableCell className="text-right">
                  <Link href={`/services?vendor=${v.id}`} className="hover:underline">
                    {v.serviceCount}
                  </Link>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button variant="ghost" size="icon-sm" aria-label="Tác vụ" />}
                    >
                      <MoreHorizontal className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(v)}>
                        <Pencil className="size-3.5" /> Sửa
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onClick={() => setDeleting(v)}>
                        <Trash2 className="size-3.5" /> Xoá
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <div>
              <Label htmlFor="vd-name">Tên *</Label>
              <Input id="vd-name" {...register("name")} />
              {errors.name?.message && (
                <p className="text-destructive mt-1 text-xs">{errors.name.message}</p>
              )}
            </div>
            <div>
              <Label htmlFor="vd-website">Website</Label>
              <Input id="vd-website" placeholder="https://…" {...register("website")} />
            </div>
            <div>
              <Label htmlFor="vd-contact">Liên hệ hỗ trợ</Label>
              <Input id="vd-contact" placeholder="email · hotline" {...register("contactInfo")} />
            </div>
            <div>
              <Label htmlFor="vd-logo">Logo URL</Label>
              <Input id="vd-logo" placeholder="https://…" {...register("logoUrl")} />
            </div>
            <div>
              <Label htmlFor="vd-notes">Ghi chú</Label>
              <Textarea id="vd-notes" rows={2} {...register("notes")} />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Đang lưu…" : editing ? "Lưu" : "Thêm"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(v) => !v && !pending && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá nhà cung cấp “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && deleting.serviceCount > 0
                ? `Không thể xoá khi còn ${deleting.serviceCount} dịch vụ. Hãy chuyển/xoá các dịch vụ trước.`
                : "Hành động này không thể hoàn tác."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setDeleting(null)}>
              Huỷ
            </Button>
            <Button
              variant="destructive"
              disabled={pending || (deleting?.serviceCount ?? 0) > 0}
              onClick={() => deleting && doDelete(deleting)}
            >
              Xoá
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
