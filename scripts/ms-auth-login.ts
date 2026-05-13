/**
 * ms-auth-login.ts — Login Microsoft Graph qua Device Code Flow.
 *
 * Dùng:
 *   npx tsx scripts/ms-auth-login.ts
 *
 * Quy trình:
 *   1. POST /devicecode → nhận user_code + verification_uri + device_code
 *   2. In hướng dẫn cho user (URL + code)
 *   3. Poll /token cho tới khi user xác thực xong (~5 phút timeout)
 *   4. Decode `id_token` (nếu có) để lấy account info (preferred_username, name)
 *   5. Lưu vào .ms-auth.json
 *
 * Token sẽ tự refresh khi script khác gọi `getAccessToken()`.
 */
import "./_load-env";
import {
  GRAPH_SCOPES,
  getAuthFilePath,
  getClientId,
  getTenantId,
  saveAuth,
  type AuthState,
} from "../src/lib/ms-graph";

type DeviceCodeResponse = {
  device_code: string;
  user_code: string;
  verification_uri: string;
  expires_in: number;
  interval: number;
  message: string;
};

type TokenResponse =
  | {
      token_type: "Bearer";
      access_token: string;
      refresh_token: string;
      expires_in: number;
      scope: string;
      id_token?: string;
    }
  | {
      error: string;
      error_description: string;
    };

function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  try {
    const parts = jwt.split(".");
    if (parts.length < 2) return null;
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload + "=".repeat((4 - (payload.length % 4)) % 4);
    return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
  } catch {
    return null;
  }
}

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const tenantId = getTenantId();
  const clientId = getClientId();

  // 1. Request device code
  const deviceCodeRes = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/devicecode`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        scope: GRAPH_SCOPES.join(" "),
      }),
    },
  );
  if (!deviceCodeRes.ok) {
    const text = await deviceCodeRes.text();
    throw new Error(`Lấy device code thất bại (${deviceCodeRes.status}): ${text}`);
  }
  const dc = (await deviceCodeRes.json()) as DeviceCodeResponse;

  console.log("");
  console.log("  ┌─────────────────────────────────────────────────────");
  console.log("  │  📱 Microsoft Login — Device Code Flow");
  console.log("  │");
  console.log(`  │  1. Mở: ${dc.verification_uri}`);
  console.log(`  │  2. Nhập mã: ${dc.user_code}`);
  console.log("  │  3. Login với tài khoản M365 + Grant permissions");
  console.log("  │");
  console.log(`  │  Đang chờ… (timeout sau ${Math.floor(dc.expires_in / 60)} phút)`);
  console.log("  └─────────────────────────────────────────────────────");
  console.log("");

  // 2. Poll for token
  const startedAt = Date.now();
  const deadline = startedAt + dc.expires_in * 1000;
  let intervalSec = dc.interval || 5;

  while (Date.now() < deadline) {
    await sleep(intervalSec * 1000);
    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
          client_id: clientId,
          device_code: dc.device_code,
        }),
      },
    );
    const tokenJson = (await tokenRes.json()) as TokenResponse;

    if ("error" in tokenJson) {
      if (tokenJson.error === "authorization_pending") {
        process.stdout.write("."); // visual progress
        continue;
      }
      if (tokenJson.error === "slow_down") {
        intervalSec += 5;
        continue;
      }
      if (tokenJson.error === "authorization_declined") {
        console.error("\nUser từ chối cấp quyền.");
        process.exit(1);
      }
      if (tokenJson.error === "expired_token") {
        console.error("\nMã đã hết hạn. Chạy lại script.");
        process.exit(1);
      }
      console.error(`\nLỗi: ${tokenJson.error}: ${tokenJson.error_description}`);
      process.exit(1);
    }

    // 3. Success — decode id_token để lấy account info
    const idPayload = tokenJson.id_token ? decodeJwtPayload(tokenJson.id_token) : null;
    const state: AuthState = {
      accessToken: tokenJson.access_token,
      refreshToken: tokenJson.refresh_token,
      expiresAt: Date.now() + (tokenJson.expires_in - 60) * 1000,
      tenantId,
      clientId,
      account: {
        username: (idPayload?.preferred_username as string) ?? undefined,
        name: (idPayload?.name as string) ?? undefined,
      },
    };
    await saveAuth(state);

    console.log("\n");
    console.log("  ✅ Login thành công!");
    if (state.account?.username) {
      console.log(`     Tài khoản: ${state.account.name ?? ""} <${state.account.username}>`);
    }
    console.log(`     Token đã lưu: ${getAuthFilePath()}`);
    console.log(`     Hết hạn lúc: ${new Date(state.expiresAt).toLocaleString("vi-VN")}`);
    console.log(`     Auto-refresh: có (offline_access scope đã grant)`);
    console.log("");
    return;
  }

  console.error("\nQuá thời gian chờ. Chạy lại script.");
  process.exit(1);
}

main().catch((e) => {
  console.error("Lỗi:", e);
  process.exit(1);
});
