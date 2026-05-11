"use client";

import Papa from "papaparse";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PaymentsExportButton({
  rows,
}: {
  rows: Record<string, string | number>[];
}) {
  function download() {
    const csv = Papa.unparse(rows);
    const bom = "﻿"; // giúp Excel mở UTF-8 đúng
    const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `compassops-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  return (
    <Button size="sm" variant="outline" onClick={download} disabled={rows.length === 0}>
      <Download className="size-3.5" /> Xuất CSV
    </Button>
  );
}
