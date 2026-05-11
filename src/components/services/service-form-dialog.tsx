"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ServiceForm, type ServiceFormService } from "./service-form";

type Option = { id: string; name: string };

export function ServiceFormDialog({
  open,
  onOpenChange,
  vendors,
  categories,
  service,
  defaultCurrency,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  vendors: Option[];
  categories: Option[];
  service?: ServiceFormService;
  defaultCurrency?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{service ? "Sửa dịch vụ" : "Thêm dịch vụ mới"}</DialogTitle>
          <DialogDescription>
            {service
              ? "Cập nhật thông tin. Ngày gia hạn tiếp theo sẽ được tính lại."
              : "Nhập thông tin dịch vụ trả phí cần theo dõi."}
          </DialogDescription>
        </DialogHeader>
        <ServiceForm
          vendors={vendors}
          categories={categories}
          service={service}
          defaultCurrency={defaultCurrency}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
