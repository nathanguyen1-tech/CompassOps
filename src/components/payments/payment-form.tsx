"use client";

import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { paymentSchema } from "@/lib/schemas";
import { createPayment } from "@/actions/payments";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { SUPPORTED_CURRENCIES } from "@/lib/format";

type FormValues = {
  serviceId: string;
  amount: number;
  currency: string;
  paidAt: string;
  paymentMethod: string;
  transactionId: string;
  invoiceUrl: string;
  notes: string;
};

export function PaymentForm({
  serviceId,
  defaultAmount,
  defaultCurrency,
  onSuccess,
}: {
  serviceId: string;
  defaultAmount: number;
  defaultCurrency: string;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(paymentSchema) as unknown as Resolver<FormValues>,
    defaultValues: {
      serviceId,
      amount: defaultAmount,
      currency: defaultCurrency,
      paidAt: format(new Date(), "yyyy-MM-dd"),
      paymentMethod: "",
      transactionId: "",
      invoiceUrl: "",
      notes: "",
    },
  });

  async function onSubmit(v: FormValues) {
    const res = await createPayment(v);
    if (res.ok) {
      toast.success("Đã thêm bản ghi thanh toán.");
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
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Label htmlFor="pay-amount">Số tiền</Label>
          <Input
            id="pay-amount"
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
          <Label htmlFor="pay-currency">Đơn vị</Label>
          <NativeSelect id="pay-currency" {...register("currency")}>
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="pay-date">Ngày thanh toán</Label>
          <Input id="pay-date" type="date" {...register("paidAt")} />
        </div>
        <div>
          <Label htmlFor="pay-method">Phương thức</Label>
          <Input id="pay-method" placeholder="Chuyển khoản / Credit Card…" {...register("paymentMethod")} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="pay-txn">Mã giao dịch</Label>
          <Input id="pay-txn" {...register("transactionId")} />
        </div>
        <div>
          <Label htmlFor="pay-invoice">Link hoá đơn</Label>
          <Input id="pay-invoice" placeholder="https://…" {...register("invoiceUrl")} />
        </div>
      </div>
      <div>
        <Label htmlFor="pay-notes">Ghi chú</Label>
        <Textarea id="pay-notes" rows={2} {...register("notes")} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? "Đang lưu…" : "Thêm thanh toán"}
        </Button>
      </div>
    </form>
  );
}
