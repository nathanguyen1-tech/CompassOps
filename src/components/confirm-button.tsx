"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Result = { ok: boolean; error?: string };

export function ConfirmButton({
  label,
  title,
  description,
  confirmLabel = "Xác nhận",
  successMsg,
  onConfirm,
  onDone,
  variant = "destructive",
  size = "sm",
  icon,
  className,
}: {
  label: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  successMsg?: string;
  onConfirm: () => Promise<Result>;
  onDone?: () => void;
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive";
  size?: "xs" | "sm" | "default" | "lg" | "icon" | "icon-sm";
  icon?: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  async function handleConfirm() {
    setPending(true);
    try {
      const res = await onConfirm();
      if (res.ok) {
        if (successMsg) toast.success(successMsg);
        setOpen(false);
        onDone?.();
      } else {
        toast.error(res.error ?? "Đã xảy ra lỗi.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        onClick={() => setOpen(true)}
      >
        {icon}
        {label}
      </Button>
      <AlertDialog open={open} onOpenChange={(v) => !pending && setOpen(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            {description ? (
              <AlertDialogDescription>{description}</AlertDialogDescription>
            ) : null}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button variant={variant === "ghost" ? "destructive" : variant} disabled={pending} onClick={handleConfirm}>
              {pending ? "Đang xử lý…" : confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
