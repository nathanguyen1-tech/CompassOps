"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { importJson } from "@/actions/data";

export function ImportJsonButton() {
  const router = useRouter();
  const [file, setFile] = React.useState<File | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function doImport() {
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const res = await importJson(payload);
      if (res.ok) {
        toast.success(`Đã khôi phục dữ liệu — ${res.data.services} dịch vụ.`);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    } catch {
      toast.error("File JSON không hợp lệ.");
    } finally {
      setBusy(false);
      setConfirmOpen(false);
      setFile(null);
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setFile(f);
            setConfirmOpen(true);
          }
          e.target.value = "";
        }}
      />
      <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
        <Upload className="size-3.5" /> Nhập từ JSON
      </Button>

      <AlertDialog open={confirmOpen} onOpenChange={(v) => !busy && setConfirmOpen(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Khôi phục từ file JSON?</AlertDialogTitle>
            <AlertDialogDescription>
              Toàn bộ dữ liệu hiện tại (dịch vụ, nhà cung cấp, thanh toán, nhắc nhở, cài đặt) sẽ bị
              <strong> thay thế </strong> bằng nội dung của <strong>{file?.name}</strong>. Không thể
              hoàn tác — hãy xuất bản sao lưu trước nếu cần.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setConfirmOpen(false);
                setFile(null);
              }}
            >
              Huỷ
            </Button>
            <Button variant="destructive" disabled={busy} onClick={doImport}>
              {busy ? "Đang nhập…" : "Thay thế dữ liệu"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
