"use client";

// The browser's own print dialog, where "Save as PDF" lives. The print stylesheet in
// globals.css turns the page into a clean document.
import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" className="btn" onClick={() => window.print()}>
      <Printer size={18} strokeWidth={1.5} aria-hidden="true" />
      Print or save as PDF
    </button>
  );
}
