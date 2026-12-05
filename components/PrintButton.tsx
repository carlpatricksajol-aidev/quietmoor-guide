"use client";

// The browser's own print dialog, where "Save as PDF" lives. The print stylesheet in
// globals.css turns the page into a clean document.
export function PrintButton() {
  return (
    <button type="button" className="btn" onClick={() => window.print()}>
      Print or save as PDF
    </button>
  );
}
