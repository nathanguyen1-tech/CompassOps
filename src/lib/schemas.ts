import { z } from "zod";

// Idempotent: chấp nhận string | null | undefined → trả "" -> null, có chữ -> trim.
const optionalString = z
  .string()
  .nullish()
  .transform((v) => {
    const s = (v ?? "").trim();
    return s.length ? s : null;
  });

export const billingCycleEnum = z.enum([
  "MONTHLY",
  "QUARTERLY",
  "YEARLY",
  "ONE_TIME",
  "CUSTOM",
]);
export const serviceStatusEnum = z.enum([
  "ACTIVE",
  "PAUSED",
  "CANCELLED",
  "EXPIRED",
]);
export const reminderChannelEnum = z.enum(["EMAIL", "WEBHOOK", "IN_APP"]);

export const serviceSchema = z
  .object({
    name: z.string().trim().min(1, "Tên dịch vụ là bắt buộc"),
    description: optionalString,
    vendorId: z.string().min(1, "Chọn nhà cung cấp"),
    categoryId: z.string().min(1, "Chọn danh mục"),
    cost: z.coerce.number().min(0, "Chi phí không hợp lệ"),
    currency: z.string().trim().min(1, "Chọn đơn vị tiền"),
    billingCycle: billingCycleEnum,
    customDays: z.coerce
      .number()
      .int()
      .positive("Số ngày phải > 0")
      .optional()
      .nullable(),
    startDate: z.coerce.date(),
    lastRenewalDate: z.preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.coerce.date().nullable(),
    ),
    status: serviceStatusEnum.default("ACTIVE"),
    autoRenew: z.coerce.boolean().default(true),
    projectName: optionalString,
    authMethod: optionalString,
    billingOwner: optionalString,
    accountUrl: optionalString,
    accountEmail: optionalString,
    notes: optionalString,
    tags: optionalString,
  })
  .refine(
    (d) => d.billingCycle !== "CUSTOM" || (d.customDays != null && d.customDays > 0),
    { message: "Nhập số ngày cho chu kỳ tuỳ chỉnh", path: ["customDays"] },
  );

export type ServiceInput = z.input<typeof serviceSchema>;
export type ServiceData = z.output<typeof serviceSchema>;

export const vendorSchema = z.object({
  name: z.string().trim().min(1, "Tên nhà cung cấp là bắt buộc"),
  website: optionalString,
  contactInfo: optionalString,
  logoUrl: optionalString,
  notes: optionalString,
});
export type VendorInput = z.input<typeof vendorSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Tên danh mục là bắt buộc"),
  icon: optionalString,
  color: optionalString,
});
export type CategoryInput = z.input<typeof categorySchema>;

export const paymentSchema = z.object({
  serviceId: z.string().min(1),
  amount: z.coerce.number().min(0, "Số tiền không hợp lệ"),
  currency: z.string().trim().min(1),
  paidAt: z.coerce.date(),
  paymentMethod: optionalString,
  transactionId: optionalString,
  invoiceUrl: optionalString,
  notes: optionalString,
});
export type PaymentInput = z.input<typeof paymentSchema>;

export const invoiceSchema = z.object({
  serviceId: z.string().min(1),
  // ID của thanh toán liên kết — "" / null nếu hoá đơn chưa gắn lần thanh toán nào.
  paymentId: optionalString,
  invoiceNumber: optionalString,
  issuedAt: z.coerce.date(),
  amount: z.coerce.number().min(0, "Số tiền không hợp lệ"),
  currency: z.string().trim().min(1),
  fileUrl: optionalString,
  notes: optionalString,
});
export type InvoiceInput = z.input<typeof invoiceSchema>;

export const reminderSchema = z.object({
  id: z.string().optional(),
  serviceId: z.string().min(1),
  daysBefore: z.coerce.number().int().min(0, "Không hợp lệ"),
  channel: reminderChannelEnum,
  destination: optionalString,
  enabled: z.coerce.boolean().default(true),
});
export type ReminderInput = z.input<typeof reminderSchema>;

export const settingsSchema = z.object({
  defaultCurrency: z.string().trim().min(1),
  reminderEmail: z.string().trim().email("Email không hợp lệ").or(z.literal("")),
  slackWebhookUrl: z.string().trim().url("URL không hợp lệ").or(z.literal("")),
  discordWebhookUrl: z.string().trim().url("URL không hợp lệ").or(z.literal("")),
});
export type SettingsInput = z.input<typeof settingsSchema>;
