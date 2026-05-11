import { prisma } from "@/lib/db";

export const SETTINGS_DEFAULTS = {
  defaultCurrency: "VND",
  reminderEmail: "",
  slackWebhookUrl: "",
  discordWebhookUrl: "",
};

export type AppSettings = typeof SETTINGS_DEFAULTS;
export type SettingKey = keyof AppSettings;

export async function getSettings(): Promise<AppSettings> {
  const rows = await prisma.setting.findMany();
  const overrides = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { ...SETTINGS_DEFAULTS, ...overrides } as AppSettings;
}

export async function getDefaultCurrency(): Promise<string> {
  const row = await prisma.setting.findUnique({ where: { key: "defaultCurrency" } });
  return row?.value || SETTINGS_DEFAULTS.defaultCurrency;
}

export async function saveSettings(values: Partial<AppSettings>): Promise<void> {
  const entries = Object.entries(values).filter(([key]) => key in SETTINGS_DEFAULTS);
  await Promise.all(
    entries.map(([key, value]) =>
      prisma.setting.upsert({
        where: { key },
        update: { value: String(value ?? "") },
        create: { key, value: String(value ?? "") },
      }),
    ),
  );
}
