/**
 * _load-env.ts — load env cho tsx scripts giống Next.js làm sẵn.
 *
 * Thứ tự ưu tiên (sau ghi đè trước):
 *   1. process.env (sẵn có khi chạy)
 *   2. .env.local       ← override secrets / config máy local
 *   3. .env             ← default committed
 *
 * Dùng:
 *   import "./_load-env";   // ĐẶT Ở DÒNG ĐẦU TIÊN trong script
 */
import dotenv from "dotenv";

dotenv.config();
dotenv.config({ path: ".env.local", override: true });
