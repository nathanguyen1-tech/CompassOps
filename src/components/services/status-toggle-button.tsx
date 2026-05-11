"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setServiceStatus } from "@/actions/services";

export function StatusToggleButton({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const isActive = status === "ACTIVE";
  const next = isActive ? "PAUSED" : "ACTIVE";

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await setServiceStatus(id, next);
          if (r.ok) {
            toast.success(isActive ? "Đã tạm dừng dịch vụ." : "Đã kích hoạt dịch vụ.");
            router.refresh();
          } else {
            toast.error(r.error);
          }
        })
      }
    >
      {isActive ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      {isActive ? "Tạm dừng" : "Kích hoạt"}
    </Button>
  );
}
