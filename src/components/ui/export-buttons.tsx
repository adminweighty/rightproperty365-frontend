"use client";

import { FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { fileSlug, toCsv, type CsvRow } from "@/lib/csv";

/**
 * "Export PDF" and "Export CSV" for a report.
 *
 * Both export exactly what is on the page, so a person can only ever export
 * what their role lets them see: nothing more is asked of the API.
 *
 * PDF: the browser's own print dialog, where "Save as PDF" is a destination
 * on every phone and computer. The print styles (globals.css) leave out the
 * header, the side navigation, the tabs and every control marked
 * `print:hidden`, so the file is the report alone, charts included. The
 * page's title is set to `name` while it prints, which is the file name the
 * browser proposes.
 *
 * CSV: built here from the figures the page already has (`csv`). A report
 * whose spreadsheet is made by the API keeps its own download button and
 * passes no `csv`.
 */
export function ExportButtons({ name, csv, className }: { /** What the file is called, without an extension: "listing-analytics-2026-11-02-to-2026-12-01". */ name: string; csv?: () => CsvRow[]; className?: string }) {
  const [done, setDone] = useState<string | null>(null);
  const file = fileSlug(name);

  function exportPdf() {
    const title = document.title;
    document.title = file;
    // Put the title back once the dialog closes (or at once, where the event is not sent).
    const restore = () => {
      document.title = title;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    setDone("Choose “Save as PDF” as the printer to keep the file.");
  }

  function exportCsv() {
    if (!csv) return;
    // The byte-order mark makes Excel read the file as UTF-8.
    const blob = new Blob(["﻿", toCsv(csv())], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${file}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setDone(`Downloaded ${file}.csv.`);
  }

  return (
    <div className={cn("print:hidden", className)}>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={exportPdf}>
          <FileText className="size-4" aria-hidden="true" />
          Export PDF
        </Button>
        {csv && (
          <Button variant="secondary" onClick={exportCsv}>
            <FileSpreadsheet className="size-4" aria-hidden="true" />
            Export CSV
          </Button>
        )}
      </div>
      <p aria-live="polite" className="mt-1 min-h-5 text-xs text-muted">
        {done}
      </p>
    </div>
  );
}
