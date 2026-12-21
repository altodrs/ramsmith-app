import { loadPdfLib, safe, wrap, COLORS, gbp } from "./common";

// Client proposal / quote PDF, built in the browser.
export async function buildQuotePdf(q) {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const c = (k) => rgb(...COLORS[k]);

  const doc = await PDFDocument.create();
  doc.setTitle(`Quote ${q.number} - ${q.jobTitle}`);
  doc.setCreator("Ramsforge (ramsforge.co.uk)");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const W = 595.28;
  const H = 841.89;
  const M = 44;
  let page = doc.addPage([W, H]);
  let y = H - M;
  const ensure = (needed) => {
    if (y - needed < M + 30) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };
  const text = (t, x, yy, size = 10, f = font, color = c("slate")) =>
    page.drawText(safe(t), { x, y: yy, size, font: f, color });
  const rightText = (t, xRight, yy, size = 10, f = font, color = c("slate")) =>
    text(t, xRight - f.widthOfTextAtSize(safe(t), size), yy, size, f, color);

  // Header: business on the left, QUOTE block on the right
  page.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: c("brand") });
  y = H - 52;
  text(q.businessName || "Your business", M, y, 18, bold);
  let by = y - 16;
  for (const line of [q.businessContact, q.businessAddress].filter(Boolean)) {
    for (const l of wrap(line, font, 9, 260)) {
      text(l, M, by, 9, font, c("muted"));
      by -= 12;
    }
  }
  rightText("QUOTE", W - M, y, 22, bold, c("brand"));
  rightText(`No. ${q.number}`, W - M, y - 18, 10, bold);
  rightText(`Date: ${q.date}`, W - M, y - 32, 9, font, c("muted"));
  if (q.validDays) rightText(`Valid for ${q.validDays} days`, W - M, y - 44, 9, font, c("muted"));
  y = Math.min(by, y - 52) - 14;

  // Client + job panel
  const panelH = 64;
  page.drawRectangle({ x: M, y: y - panelH, width: W - M * 2, height: panelH, color: c("panel") });
  text("FOR", M + 14, y - 18, 7.5, bold, c("muted"));
  text(q.clientName || "-", M + 14, y - 32, 11, bold);
  wrap(q.siteAddress || "", font, 9, 220)
    .slice(0, 2)
    .forEach((l, i) => text(l, M + 14, y - 45 - i * 11, 9, font, c("muted")));
  text("JOB", M + 270, y - 18, 7.5, bold, c("muted"));
  wrap(q.jobTitle || "-", bold, 11, W - M * 2 - 284)
    .slice(0, 3)
    .forEach((l, i) => text(l, M + 270, y - 32 - i * 13, 11, bold));
  y -= panelH + 26;

  // Line items table
  const colQty = W - M - 170;
  const colUnit = W - M - 90;
  const descW = colQty - M - 50;
  text("DESCRIPTION", M, y, 7.5, bold, c("muted"));
  rightText("QTY", colQty, y, 7.5, bold, c("muted"));
  rightText("UNIT", colUnit, y, 7.5, bold, c("muted"));
  rightText("AMOUNT", W - M, y, 7.5, bold, c("muted"));
  y -= 7;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: c("slate") });
  y -= 16;
  for (const item of q.items) {
    const lines = wrap(item.description || "-", font, 10, descW);
    ensure(lines.length * 13 + 10);
    lines.forEach((l, i) => text(l, M, y - i * 13, 10));
    rightText(String(item.qty), colQty, y, 10);
    rightText(gbp(item.unit), colUnit, y, 10);
    rightText(gbp(item.qty * item.unit), W - M, y, 10, bold);
    y -= lines.length * 13 + 6;
    page.drawLine({ start: { x: M, y: y + 2 }, end: { x: W - M, y: y + 2 }, thickness: 0.5, color: c("line") });
    y -= 10;
  }

  // Totals
  ensure(80);
  const totals = [["Subtotal", gbp(q.subtotal)]];
  if (q.vatRate > 0) totals.push([`VAT (${q.vatRate}%)`, gbp(q.vat)]);
  for (const [label, value] of totals) {
    rightText(label, colUnit, y, 10, font, c("muted"));
    rightText(value, W - M, y, 10);
    y -= 15;
  }
  y -= 12;
  page.drawRectangle({ x: colUnit - 120, y: y - 10, width: W - M - (colUnit - 120), height: 26, color: c("slate") });
  text("TOTAL", colUnit - 110, y, 11, bold, rgb(1, 1, 1));
  rightText(gbp(q.total), W - M - 10, y, 12, bold, rgb(1, 1, 1));
  if (q.vatRate === 0) {
    text("No VAT charged.", M, y, 8.5, font, c("muted"));
  }
  y -= 40;

  const block = (title, body) => {
    if (!body || !body.trim()) return;
    const lines = wrap(body, font, 9.5, W - M * 2);
    ensure(30 + lines.length * 12.5);
    text(title.toUpperCase(), M, y, 8.5, bold, c("brand"));
    y -= 15;
    lines.forEach((l) => {
      text(l, M, y, 9.5);
      y -= 12.5;
    });
    y -= 12;
  };
  block("Not included", q.exclusions);
  block("Payment terms", q.paymentTerms);
  block("Notes", q.notes);

  for (const p of doc.getPages()) {
    p.drawText(safe("Quote made free with Ramsforge - ramsforge.co.uk"), {
      x: M,
      y: 26,
      size: 7.5,
      font,
      color: c("muted"),
    });
  }

  return doc.save();
}
