export type ActionOk<T = undefined> = { ok: true } & (T extends undefined
  ? object
  : { data: T });
export type ActionErr = { ok: false; error: string };
export type ActionResult<T = undefined> = ActionOk<T> | ActionErr;

export function ok(): { ok: true };
export function ok<T>(data: T): { ok: true; data: T };
export function ok<T>(data?: T) {
  return data === undefined ? { ok: true as const } : { ok: true as const, data };
}

export function err(error: string): ActionErr {
  return { ok: false, error };
}

/** Bọc lỗi Prisma/JS thành thông báo thân thiện. */
export function toMessage(e: unknown, fallback = "Đã xảy ra lỗi."): string {
  if (e instanceof Error) {
    if (e.message.includes("Unique constraint")) return "Bản ghi đã tồn tại (trùng giá trị duy nhất).";
    if (e.message.includes("Foreign key constraint")) return "Đang được tham chiếu bởi bản ghi khác — không thể xoá.";
    return e.message.length < 200 ? e.message : fallback;
  }
  return fallback;
}
