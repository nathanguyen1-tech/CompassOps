"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteInvoice } from "@/actions/invoices";

export function DeleteInvoiceButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Xoá hoá đơn"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await deleteInvoice(id);
          if (r.ok) {
            toast.success("Đã xoá hoá đơn.");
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
