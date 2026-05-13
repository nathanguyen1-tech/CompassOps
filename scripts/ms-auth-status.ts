/**
 * ms-auth-status.ts — In trạng thái auth Microsoft Graph hiện tại.
 *
 * Dùng:
 *   npx tsx scripts/ms-auth-status.ts
 *
 * Output (text, không JSON — dành cho con người):
 *   - Có file .ms-auth.json không
 *   - Account đang login
 *   - Access token còn hạn bao lâu
 *   - Test gọi /me để xác nhận token hoạt động
 *
 * Exit code:
 *   0 — login OK, token hợp lệ
 *   1 — chưa login hoặc lỗi
 */
import "./_load-env";
import { getAuthFilePath, graphJson, loadAuth } from "../src/lib/ms-graph";

async function main() {
  const state = await loadAuth();
  if (!state) {
    console.log("❌ Chưa đăng nhập Microsoft Graph.");
    console.log(`   Auth file (${getAuthFilePath()}) không tồn tại.`);
    console.log("   Chạy: npx tsx scripts/ms-auth-login.ts");
    process.exit(1);
  }

  console.log("✅ Đã đăng nhập:");
  console.log(
    `   Tài khoản:  ${state.account?.name ?? "(không rõ)"} <${state.account?.username ?? "(không rõ)"}>`,
  );
  console.log(`   Tenant ID:  ${state.tenantId}`);
  console.log(`   Client ID:  ${state.clientId}`);

  const now = Date.now();
  const ms = state.expiresAt - now;
  if (ms <= 0) {
    console.log("   ⚠️  Access token đã hết hạn — sẽ tự refresh khi gọi API kế tiếp.");
  } else {
    const minutes = Math.floor(ms / 60_000);
    console.log(
      `   Access token còn: ${minutes} phút (hết hạn ${new Date(state.expiresAt).toLocaleString("vi-VN")})`,
    );
  }

  // Test gọi /me để verify token còn dùng được
  try {
    const me = await graphJson<{ displayName: string; userPrincipalName: string; mail?: string }>(
      "/me",
    );
    console.log("");
    console.log("🔬 Test Graph API /me:");
    console.log(`   displayName:        ${me.displayName}`);
    console.log(`   userPrincipalName:  ${me.userPrincipalName}`);
    if (me.mail) console.log(`   mail:               ${me.mail}`);
    console.log("");
    console.log("✅ Token hoạt động bình thường.");
  } catch (e) {
    console.log("");
    console.log("❌ Test API thất bại:", (e as Error).message);
    console.log("   Có thể cần re-login: npx tsx scripts/ms-auth-login.ts");
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("Lỗi:", e);
  process.exit(1);
});
