"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { toast } from "sonner";
import { Upload, Download, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { importServicesCsv } from "@/actions/data";

export function ImportCsvButton({
  size = "sm",
  variant = "outline",
}: {
  size?: "sm" | "default";
  variant?: "outline" | "secondary" | "default";
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [report, setReport] = React.useState<string[] | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  function handleFile(file: File) {
    setBusy(true);
    setReport(null);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: async (result) => {
        const rows = (result.data ?? []).filter((r) =>
          Object.values(r).some((v) => String(v ?? "").trim() !== ""),
        );
        if (rows.length === 0) {
          toast.error("File CSV không có dòng dữ liệu nào.");
          setBusy(false);
          return;
        }
        const res = await importServicesCsv(rows);
        setBusy(false);
        if (res.ok) {
          const { imported, skipped, errors } = res.data;
          toast.success(`Đã nhập ${imported} dịch vụ${skipped ? `, bỏ qua ${skipped}` : ""}.`);
          setReport(errors.length ? errors : []);
          router.refresh();
          if (errors.length === 0) setOpen(false);
        } else {
          toast.error(res.error);
        }
      },
      error: () => {
        toast.error("Không đọc được file CSV.");
        setBusy(false);
      },
    });
  }

  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)}>
        <Upload className="size-3.5" /> Nhập CSV
      </Button>
      <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nhập dịch vụ từ CSV</DialogTitle>
            <DialogDescription>
              Nhà cung cấp / danh mục sẽ tự tạo nếu chưa có (khớp theo tên).
            </DialogDescription>
          </DialogHeader>

          <a
            href="/compassops-import-template.csv"
            download
            className="text-primary inline-flex items-center gap-1.5 text-sm hover:underline"
          >
            <Download className="size-3.5" /> Tải file mẫu (.csv)
          </a>

          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = "";
            }}
          />
          <Button variant="secondary" disabled={busy} onClick={() => inputRef.current?.click()}>
            <FileUp className="size-4" /> {busy ? "Đang nhập…" : "Chọn file CSV"}
          </Button>

          {report && report.length > 0 && (
            <div className="bg-muted/50 max-h-40 overflow-y-auto rounded-md border p-2 text-xs">
              <p className="mb-1 font-medium">Cảnh báo:</p>
              <ul className="list-inside list-disc space-y-0.5">
                {report.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
