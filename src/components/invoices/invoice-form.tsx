"use client";

import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { invoiceSchema } from "@/lib/schemas";
import { createInvoice } from "@/actions/invoices";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { SUPPORTED_CURRENCIES, formatDate, formatMoney } from "@/lib/format";

type PaymentOption = {
  id: string;
  paidAt: string;
  amount: number;
  currency: string;
  hasInvoice: boolean;
};

type FormValues = {
  serviceId: string;
  paymentId: string;
  invoiceNumber: string;
  issuedAt: string;
  amount: number;
  currency: string;
  fileUrl: string;
  notes: string;
};

export function InvoiceForm({
  serviceId,
  defaultAmount,
  defaultCurrency,
  payments,
  onSuccess,
}: {
  serviceId: string;
  defaultAmount: number;
  defaultCurrency: string;
  payments: PaymentOption[];
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const linkable = payments.filter((p) => !p.hasInvoice);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(invoiceSchema) as unknown as Resolver<FormValues>,
    defaultValues: {
      serviceId,
      paymentId: "",
      invoiceNumber: "",
      issuedAt: format(new Date(), "yyyy-MM-dd"),
      amount: defaultAmount,
      currency: defaultCurrency,
      fileUrl: "",
      notes: "",
    },
  });

  async function onSubmit(v: FormValues) {
    const res = await createInvoice(v);
    if (res.ok) {
      toast.success("Đã thêm hoá đơn.");
      reset();
      router.refresh();
      onSuccess?.();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <input type="hidden" {...register("serviceId")} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="inv-number">Số hoá đơn</Label>
          <Input id="inv-number" placeholder="VD: INV-2026-0042" {...register("invoiceNumber")} />
        </div>
        <div>
          <Label htmlFor="inv-date">Ngày phát hành</Label>
          <Input id="inv-date" type="date" {...register("issuedAt")} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Label htmlFor="inv-amount">Số tiền</Label>
          <Input
            id="inv-amount"
            type="number"
            step="any"
            min="0"
            {...register("amount", { valueAsNumber: true })}
          />
          {errors.amount?.message && (
            <p className="text-destructive mt-1 text-xs">{errors.amount.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="inv-currency">Đơn vị</Label>
          <NativeSelect id="inv-currency" {...register("currency")}>
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div>
        <Label htmlFor="inv-payment">Gắn với thanh toán</Label>
        <NativeSelect id="inv-payment" {...register("paymentId")}>
          <option value="">— không gắn —</option>
          {linkable.map((p) => (
            <option key={p.id} value={p.id}>
              {formatDate(p.paidAt)} · {formatMoney(p.amount, p.currency)}
            </option>
          ))}
        </NativeSelect>
        <p className="text-muted-foreground mt-1 text-xs">
          {payments.length === 0
            ? "Chưa có lần thanh toán nào để gắn."
            : "Liên kết hoá đơn với lần thanh toán tương ứng (tuỳ chọn)."}
        </p>
      </div>
      <div>
        <Label htmlFor="inv-file">Link / file hoá đơn</Label>
        <Input id="inv-file" placeholder="https://… (PDF, ảnh chụp…)" {...register("fileUrl")} />
      </div>
      <div>
        <Label htmlFor="inv-notes">Ghi chú</Label>
        <Textarea id="inv-notes" rows={2} {...register("notes")} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? "Đang lưu…" : "Thêm hoá đơn"}
        </Button>
      </div>
    </form>
  );
}
