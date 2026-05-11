"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { categorySchema } from "@/lib/schemas";
import { createCategory, updateCategory, deleteCategory } from "@/actions/categories";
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

export type CategoryRow = {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  serviceCount: number;
};

type FormValues = { name: string; icon: string; color: string };

function emptyFor(c?: CategoryRow): FormValues {
  return { name: c?.name ?? "", icon: c?.icon ?? "", color: c?.color ?? "#6366f1" };
}

export function CategoriesManager({ categories }: { categories: CategoryRow[] }) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CategoryRow | null>(null);
  const [deleting, setDeleting] = React.useState<CategoryRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(categorySchema) as unknown as Resolver<FormValues>,
    defaultValues: emptyFor(),
  });
  const color = watch("color");

  function openCreate() {
    setEditing(null);
    reset(emptyFor());
    setDialogOpen(true);
  }
  function openEdit(c: CategoryRow) {
    setEditing(c);
    reset(emptyFor(c));
    setDialogOpen(true);
  }

  async function onSubmit(values: FormValues) {
    const res = editing ? await updateCategory(editing.id, values) : await createCategory(values);
    if (res.ok) {
      toast.success(editing ? "Đã cập nhật danh mục." : "Đã thêm danh mục.");
      setDialogOpen(false);
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  function doDelete(c: CategoryRow) {
    startTransition(async () => {
      const res = await deleteCategory(c.id);
      if (res.ok) {
        toast.success("Đã xoá danh mục.");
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
        <h1 className="text-2xl font-semibold">Danh mục</h1>
        <Button size="sm" onClick={openCreate}>
          <Plus className="size-3.5" /> Thêm
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10" />
              <TableHead>Tên</TableHead>
              <TableHead className="text-right">Dịch vụ</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground py-10 text-center">
                  Chưa có danh mục nào.
                </TableCell>
              </TableRow>
            )}
            {categories.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <span
                    className="inline-flex size-6 items-center justify-center rounded text-sm"
                    style={{ background: c.color ? `${c.color}22` : "var(--muted)" }}
                  >
                    {c.icon ?? "•"}
                  </span>
                </TableCell>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell className="text-right">
                  <Link href={`/services?category=${c.id}`} className="hover:underline">
                    {c.serviceCount}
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
                      <DropdownMenuItem onClick={() => openEdit(c)}>
                        <Pencil className="size-3.5" /> Sửa
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onClick={() => setDeleting(c)}>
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
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? "Sửa danh mục" : "Thêm danh mục"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <div>
              <Label htmlFor="cat-name">Tên *</Label>
              <Input id="cat-name" placeholder="VD: Domain, Hosting…" {...register("name")} />
              {errors.name?.message && (
                <p className="text-destructive mt-1 text-xs">{errors.name.message}</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="cat-icon">Icon (emoji)</Label>
                <Input id="cat-icon" placeholder="🌐" maxLength={4} {...register("icon")} />
              </div>
              <div>
                <Label htmlFor="cat-color">Màu</Label>
                <div className="flex items-center gap-2">
                  <Input id="cat-color" placeholder="#6366f1" {...register("color")} />
                  <span
                    className="size-8 shrink-0 rounded border"
                    style={{ background: color || "transparent" }}
                  />
                </div>
              </div>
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
            <AlertDialogTitle>Xoá danh mục “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && deleting.serviceCount > 0
                ? `Không thể xoá khi còn ${deleting.serviceCount} dịch vụ.`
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
