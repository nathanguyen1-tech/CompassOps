import { buildExportPayload } from "@/lib/export-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = await buildExportPayload();
  const json = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(json, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="compassops-export-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
