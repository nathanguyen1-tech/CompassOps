"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ServiceFormDialog } from "./service-form-dialog";

type Option = { id: string; name: string };

export function NewServiceButton({
  vendors,
  categories,
  defaultCurrency,
  children,
  size = "sm",
  variant = "default",
}: {
  vendors: Option[];
  categories: Option[];
  defaultCurrency?: string;
  children?: React.ReactNode;
  size?: "sm" | "default" | "lg";
  variant?: "default" | "outline" | "secondary";
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)}>
        {children ?? "Thêm dịch vụ"}
      </Button>
      <ServiceFormDialog
        open={open}
        onOpenChange={setOpen}
        vendors={vendors}
        categories={categories}
        defaultCurrency={defaultCurrency}
      />
    </>
  );
}
