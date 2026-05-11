"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deletePayment } from "@/actions/payments";

export function DeletePaymentButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Xoá thanh toán"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await deletePayment(id);
          if (r.ok) {
            toast.success("Đã xoá bản ghi thanh toán.");
            router.refresh();
          } else {
            toast.error(r.error);
          }
        })
      }
    >
      <Trash2 className="size-3.5" />
    </Button>
  );
}
