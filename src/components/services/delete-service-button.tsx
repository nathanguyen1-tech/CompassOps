"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteService } from "@/actions/services";

export function DeleteServiceButton({
  id,
  redirectTo,
}: {
  id: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Xoá"
      icon={<Trash2 className="size-3.5" />}
      variant="destructive"
      size="sm"
      title="Xoá dịch vụ?"
      description="Không thể hoàn tác. Lịch sử thanh toán & nhắc nhở của dịch vụ cũng bị xoá."
      confirmLabel="Xoá"
      successMsg="Đã xoá dịch vụ."
      onConfirm={() => deleteService(id)}
      onDone={() => {
        if (redirectTo) router.push(redirectTo);
        else router.refresh();
      }}
    />
  );
}
