"use client";

import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { serviceSchema } from "@/lib/schemas";
import { createService, updateService } from "@/actions/services";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { SUPPORTED_CURRENCIES } from "@/lib/format";
import { BILLING_CYCLE_OPTIONS, SERVICE_STATUS_OPTIONS } from "@/lib/labels";
import type { BillingCycle } from "@/lib/renewal";

type Option = { id: string; name: string };

type FormValues = {
  name: string;
  description: string;
  vendorId: string;
  categoryId: string;
  cost: number;
  currency: string;
  billingCycle: BillingCycle;
  customDays: number;
  startDate: string;
  lastRenewalDate: string;
  status: "ACTIVE" | "PAUSED" | "CANCELLED" | "EXPIRED";
  autoRenew: boolean;
  projectName: string;
  authMethod: string;
  billingOwner: string;
  accountUrl: string;
  accountEmail: string;
  notes: string;
  tags: string;
};

export type ServiceFormService = {
  id: string;
  name: string;
  description: string | null;
  vendorId: string;
  categoryId: string;
  cost: number;
  currency: string;
  billingCycle: string;
  customDays: number | null;
  startDate: string | Date;
  lastRenewalDate: string | Date | null;
  status: string;
  autoRenew: boolean;
  projectName?: string | null;
  authMethod?: string | null;
  billingOwner?: string | null;
  accountUrl: string | null;
  accountEmail: string | null;
  notes: string | null;
  tags: string | null;
};

function toDateInput(d: string | Date | null | undefined): string {
  if (!d) return "";
  return format(new Date(d), "yyyy-MM-dd");
}

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-destructive mt-1 text-xs">{msg}</p>;
}

export function ServiceForm({
  vendors,
  categories,
  service,
  defaultCurrency = "VND",
  onSuccess,
}: {
  vendors: Option[];
  categories: Option[];
  service?: ServiceFormService;
  defaultCurrency?: string;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const isEdit = !!service;

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(serviceSchema) as unknown as Resolver<FormValues>,
    defaultValues: {
      name: service?.name ?? "",
      description: service?.description ?? "",
      vendorId: service?.vendorId ?? vendors[0]?.id ?? "",
      categoryId: service?.categoryId ?? categories[0]?.id ?? "",
      cost: service?.cost ?? 0,
      currency: service?.currency ?? defaultCurrency,
      billingCycle: (service?.billingCycle as BillingCycle) ?? "YEARLY",
      customDays: service?.customDays ?? 30,
      startDate: toDateInput(service?.startDate ?? new Date()),
      lastRenewalDate: toDateInput(service?.lastRenewalDate ?? null),
      status: (service?.status as FormValues["status"]) ?? "ACTIVE",
      autoRenew: service?.autoRenew ?? true,
      projectName: service?.projectName ?? "",
      authMethod: service?.authMethod ?? "",
      billingOwner: service?.billingOwner ?? "",
      accountUrl: service?.accountUrl ?? "",
      accountEmail: service?.accountEmail ?? "",
      notes: service?.notes ?? "",
      tags: service?.tags ?? "",
    },
  });

  const billingCycle = watch("billingCycle");

  async function onSubmit(values: FormValues) {
    const res = isEdit
      ? await updateService(service!.id, values)
      : await createService(values);
    if (res.ok) {
      toast.success(isEdit ? "Đã cập nhật dịch vụ." : "Đã thêm dịch vụ.");
      router.refresh();
      onSuccess?.();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <Label htmlFor="svc-name">Tên dịch vụ *</Label>
        <Input id="svc-name" placeholder="VD: Tên miền compass247.vn" {...register("name")} />
        <FieldError msg={errors.name?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="svc-vendor">Nhà cung cấp *</Label>
          <NativeSelect id="svc-vendor" {...register("vendorId")}>
            {vendors.length === 0 && <option value="">— chưa có —</option>}
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </NativeSelect>
          <FieldError msg={errors.vendorId?.message} />
        </div>
        <div>
          <Label htmlFor="svc-category">Danh mục *</Label>
          <NativeSelect id="svc-category" {...register("categoryId")}>
            {categories.length === 0 && <option value="">— chưa có —</option>}
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          <FieldError msg={errors.categoryId?.message} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Label htmlFor="svc-cost">Chi phí mỗi chu kỳ *</Label>
          <Input
            id="svc-cost"
            type="number"
            step="any"
            min="0"
            {...register("cost", { valueAsNumber: true })}
          />
          <FieldError msg={errors.cost?.message} />
        </div>
        <div>
          <Label htmlFor="svc-currency">Đơn vị tiền *</Label>
          <NativeSelect id="svc-currency" {...register("currency")}>
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Label htmlFor="svc-cycle">Chu kỳ thanh toán *</Label>
          <NativeSelect id="svc-cycle" {...register("billingCycle")}>
            {BILLING_CYCLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        {billingCycle === "CUSTOM" && (
          <div>
            <Label htmlFor="svc-customdays">Số ngày / chu kỳ *</Label>
            <Input
              id="svc-customdays"
              type="number"
              min="1"
              {...register("customDays", { valueAsNumber: true })}
            />
            <FieldError msg={errors.customDays?.message} />
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="svc-start">Ngày bắt đầu sử dụng *</Label>
          <Input id="svc-start" type="date" {...register("startDate")} />
          <FieldError msg={errors.startDate?.message} />
        </div>
        <div>
          <Label htmlFor="svc-last">Lần gia hạn gần nhất</Label>
          <Input id="svc-last" type="date" {...register("lastRenewalDate")} />
          <p className="text-muted-foreground mt-1 text-xs">
            Để trống nếu chưa gia hạn lần nào — ngày gia hạn tiếp theo sẽ tự tính.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="svc-status">Trạng thái</Label>
          <NativeSelect id="svc-status" {...register("status")}>
            {SERVICE_STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="border-input size-4 rounded border accent-[var(--primary)]"
              {...register("autoRenew")}
            />
            Tự động gia hạn
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="svc-project">Thuộc Project</Label>
          <Input id="svc-project" placeholder="VD: compass247.vn" {...register("projectName")} />
          <p className="text-muted-foreground mt-1 text-xs">Dịch vụ này phục vụ dự án nào.</p>
        </div>
        <div>
          <Label htmlFor="svc-billing">Thuộc Billing</Label>
          <Input
            id="svc-billing"
            placeholder="VD: Compass JSC — CN. HCM"
            {...register("billingOwner")}
          />
          <p className="text-muted-foreground mt-1 text-xs">
            Chi phí / hoá đơn tính cho dự án — công ty con nào.
          </p>
        </div>
      </div>

      <div>
        <Label htmlFor="svc-auth">Hình thức xác thực</Label>
        <Input
          id="svc-auth"
          placeholder="VD: OTP SMS · Email xác nhận · MS Authenticator"
          {...register("authMethod")}
        />
        <p className="text-muted-foreground mt-1 text-xs">
          Cách đăng nhập / xác thực 2 lớp của tài khoản dịch vụ.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="svc-accurl">Trang quản lý tài khoản</Label>
          <Input id="svc-accurl" placeholder="https://…" {...register("accountUrl")} />
        </div>
        <div>
          <Label htmlFor="svc-accemail">Email đăng nhập (tham chiếu)</Label>
          <Input id="svc-accemail" placeholder="admin@compass247.vn" {...register("accountEmail")} />
          <p className="text-muted-foreground mt-1 text-xs">Không lưu mật khẩu.</p>
        </div>
      </div>

      <div>
        <Label htmlFor="svc-tags">Tags</Label>
        <Input id="svc-tags" placeholder="production,critical" {...register("tags")} />
      </div>

      <div>
        <Label htmlFor="svc-desc">Mô tả</Label>
        <Textarea id="svc-desc" rows={2} {...register("description")} />
      </div>

      <div>
        <Label htmlFor="svc-notes">Ghi chú</Label>
        <Textarea id="svc-notes" rows={3} {...register("notes")} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Đang lưu…" : isEdit ? "Lưu thay đổi" : "Thêm dịch vụ"}
        </Button>
      </div>
    </form>
  );
}
