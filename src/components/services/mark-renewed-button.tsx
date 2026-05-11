"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markServiceRenewed } from "@/actions/services";

export function MarkRenewedButton({
  serviceId,
  label = "Đã gia hạn",
  size = "sm",
  variant = "outline",
  className,
}: {
  serviceId: string;
  label?: string;
  size?: "xs" | "sm" | "default";
  variant?: "default" | "outline" | "secondary" | "ghost";
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  return (
    <Button
      size={size}
      variant={variant}
      className={className}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await markServiceRenewed(serviceId);
          if (res.ok) {
            toast.success("Đã ghi nhận gia hạn & cập nhật ngày kế tiếp.");
            router.refresh();
          } else {
            toast.error(res.error);
          }
        })
      }
    >
      <CheckCircle2 className="size-3.5" />
      {pending ? "Đang lưu…" : label}
    </Button>
  );
}
