/**
 * src/lib/ms-graph.ts — Microsoft Graph client cho skill `add-invoice`.
 *
 * Trách nhiệm:
 *   - Lưu/đọc token vào `.ms-auth.json` (gitignored).
 *   - Tự refresh access token khi sắp hết hạn.
 *   - Wrapper `graphFetch` để gọi Graph API với Bearer token.
 *   - Helpers: list children folder, get item by path, download, create share link.
 *
 * KHÔNG dùng `@azure/msal-node` — tự gọi /oauth2/v2.0/* endpoints qua `fetch`
 * (Node 22 có sẵn) để giữ ít dependency.
 *
 * KHÔNG có "use server" — file này CHỈ chạy trong script CLI (tsx), không
 * import từ React component / server action.
 */
import { promises as fs } from "node:fs";
import path from "node:path";

const AUTH_FILE = path.resolve(process.cwd(), ".ms-auth.json");

export const GRAPH_SCOPES = [
  "Files.Read.All",
  "Files.ReadWrite",
  "offline_access",
];

export type AuthState = {
  accessToken: string;
  refreshToken: string;
  // Unix ms — thời điểm access token hết hạn
  expiresAt: number;
  // Tenant ID dùng khi xin token (cho phép multi-tenant nếu sau này cần)
  tenantId: string;
  clientId: string;
  // Optional: username để hiển thị status
  account?: { username?: string; name?: string };
};

function envOrThrow(key: string): string {
  const v = process.env[key];
  if (!v) {
    throw new Error(
      `Thiếu env ${key}. Tạo .env.local (xem docs/onedrive-setup.md).`,
    );
  }
  return v;
}

export function getTenantId(): string {
  return envOrThrow("MS_GRAPH_TENANT_ID");
}

export function getClientId(): string {
  return envOrThrow("MS_GRAPH_CLIENT_ID");
}

export function getOneDriveRoot(): string {
  return process.env.MS_GRAPH_ONEDRIVE_ROOT ?? "CompassOps-Invoices";
}

export function getAuthFilePath(): string {
  return AUTH_FILE;
}

export async function loadAuth(): Promise<AuthState | null> {
  try {
    const raw = await fs.readFile(AUTH_FILE, "utf8");
    return JSON.parse(raw) as AuthState;
  } catch {
    return null;
  }
}

export async function saveAuth(state: AuthState): Promise<void> {
  await fs.writeFile(AUTH_FILE, JSON.stringify(state, null, 2), {
    encoding: "utf8",
    mode: 0o600, // chỉ owner đọc/ghi (best-effort trên Windows)
  });
}

export async function deleteAuth(): Promise<void> {
  try {
    await fs.unlink(AUTH_FILE);
  } catch {
    /* ignore */
  }
}

/**
 * Đổi refresh token lấy access token mới. Trả về AuthState đã cập nhật.
 *
 * Microsoft rotate refresh token mỗi lần dùng — luôn ghi đè state cũ.
 */
export async function refreshAccessToken(state: AuthState): Promise<AuthState> {
  const tokenUrl = `https://login.microsoftonline.com/${state.tenantId}/oauth2/v2.0/token`;
  const body = new URLSearchParams({
    client_id: state.clientId,
    scope: GRAPH_SCOPES.join(" "),
    grant_type: "refresh_token",
    refresh_token: state.refreshToken,
  });
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Refresh token thất bại (${res.status}): ${text}`);
  }
  const json = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    id_token?: string;
  };

  const next: AuthState = {
    ...state,
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? state.refreshToken,
    expiresAt: Date.now() + (json.expires_in - 60) * 1000, // trừ 60s buffer
  };
  await saveAuth(next);
  return next;
}

/**
 * Trả về access token sẵn sàng dùng. Nếu sắp hết hạn (<60s) → refresh trước.
 */
export async function getAccessToken(): Promise<string> {
  let state = await loadAuth();
  if (!state) {
    throw new Error(
      "Chưa đăng nhập Microsoft Graph. Chạy: npx tsx scripts/ms-auth-login.ts",
    );
  }
  if (state.expiresAt - Date.now() < 60_000) {
    state = await refreshAccessToken(state);
  }
  return state.accessToken;
}

/**
 * Wrapper fetch cho Graph API. Tự thêm Bearer token + base URL.
 *
 * `pathOrUrl`:
 *   - bắt đầu bằng `/` → ghép vào `https://graph.microsoft.com/v1.0`
 *   - bắt đầu bằng `https://` → giữ nguyên
 */
export async function graphFetch(
  pathOrUrl: string,
  init: RequestInit = {},
): Promise<Response> {
  const url = pathOrUrl.startsWith("https://")
    ? pathOrUrl
    : `https://graph.microsoft.com/v1.0${pathOrUrl}`;
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  return fetch(url, { ...init, headers });
}

export async function graphJson<T = unknown>(
  pathOrUrl: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await graphFetch(pathOrUrl, init);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Graph API ${res.status} ${res.statusText}: ${text}`);
  }
  return (await res.json()) as T;
}

// ─── Helpers cho OneDrive ──────────────────────────────────────────────────

export type DriveItem = {
  id: string;
  name: string;
  size?: number;
  folder?: { childCount: number };
  file?: { mimeType: string; hashes?: { sha256Hash?: string; quickXorHash?: string } };
  parentReference?: { path?: string };
  webUrl?: string;
};

/** Liệt kê children của 1 path tương đối với Drive root. Path KHÔNG bắt đầu bằng `/`. */
export async function listChildrenByPath(
  relPath: string,
): Promise<DriveItem[]> {
  // Graph cú pháp: /me/drive/root:/path/to:/children
  const encoded = relPath
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
  const url = encoded
    ? `/me/drive/root:/${encoded}:/children?$top=999`
    : `/me/drive/root/children?$top=999`;
  const items: DriveItem[] = [];
  let next: string | null = url;
  while (next) {
    const json: { value: DriveItem[]; "@odata.nextLink"?: string } =
      await graphJson(next);
    items.push(...json.value);
    next = json["@odata.nextLink"] ?? null;
  }
  return items;
}

/** Download nội dung file. Trả về Buffer. */
export async function downloadItem(itemId: string): Promise<Buffer> {
  const res = await graphFetch(`/me/drive/items/${itemId}/content`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Download thất bại (${res.status}): ${text}`);
  }
  const arrayBuf = await res.arrayBuffer();
  return Buffer.from(arrayBuf);
}

/**
 * Tạo share link "view" cho 1 item. Mặc định scope `organization` (chỉ user
 * trong cùng tenant truy cập được) — an toàn hơn `anonymous`.
 *
 * Trả về `webUrl` (link bấm vào sẽ mở OneDrive web viewer).
 */
export async function createShareLink(
  itemId: string,
  opts: { type?: "view" | "edit"; scope?: "anonymous" | "organization" } = {},
): Promise<string> {
  const json = await graphJson<{ link: { webUrl: string } }>(
    `/me/drive/items/${itemId}/createLink`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: opts.type ?? "view",
        scope: opts.scope ?? "organization",
      }),
    },
  );
  return json.link.webUrl;
}
