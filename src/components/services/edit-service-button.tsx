"use client";

import * as React from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ServiceFormDialog } from "./service-form-dialog";
import type { ServiceFormService } from "./service-form";

type Option = { id: string; name: string };

export function EditServiceButton({
  service,
  vendors,
  categories,
  defaultCurrency,
  size = "sm",
  variant = "outline",
  label = "Sửa",
}: {
  service: ServiceFormService;
  vendors: Option[];
  categories: Option[];
  defaultCurrency?: string;
  size?: "xs" | "sm" | "default";
  variant?: "default" | "outline" | "secondary" | "ghost";
  label?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)}>
        <Pencil className="size-3.5" />
        {label}
      </Button>
      <ServiceFormDialog
        open={open}
        onOpenChange={setOpen}
        service={service}
        vendors={vendors}
        categories={categories}
        defaultCurrency={defaultCurrency}
      />
    </>
  );
}
