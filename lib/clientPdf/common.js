// Small helpers shared by the browser-side PDF builders (waste transfer
// note, quote). pdf-lib is loaded with a dynamic import() so it's only
// downloaded when someone actually presses "Download PDF".

export async function loadPdfLib() {
  return import("pdf-lib");
}

// The built-in PDF fonts only cover the WinAnsi character set. Swap the
// usual smart punctuation for plain versions and drop anything else
// (emoji etc.) so a pasted character can never break the export.
export function safe(text) {
  return String(text ?? "")
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2192\u2794\u27A1]/g, "->")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u20AC]/g, "");
}

// Word-wraps text to a max width; keeps explicit line breaks.
export function wrap(text, font, size, maxWidth) {
  const lines = [];
  for (const para of safe(text).split(/\r?\n/)) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) <= maxWidth) {
        line = test;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

export function downloadPdf(bytes, filename) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export const COLORS = {
  slate: [0.102, 0.102, 0.102],
  brand: [0.871, 0.357, 0.153],
  muted: [0.42, 0.42, 0.42],
  line: [0.86, 0.86, 0.86],
  panel: [0.98, 0.969, 0.945],
};

export function gbp(n) {
  const v = Number.isFinite(n) ? n : 0;
  return `£${v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
