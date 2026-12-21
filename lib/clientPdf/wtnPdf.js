import { loadPdfLib, safe, wrap, COLORS } from "./common";

// Builds the Waste Transfer Note PDF in the browser. One A4 page; a second
// page is added automatically if a long description pushes it over.
export async function buildWtnPdf(note) {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const c = (k) => rgb(...COLORS[k]);

  const doc = await PDFDocument.create();
  doc.setTitle(`Waste Transfer Note ${note.reference}`);
  doc.setCreator("Ramsforge (ramsforge.co.uk)");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const W = 595.28;
  const H = 841.89;
  const M = 40;
  let page = doc.addPage([W, H]);
  let y = H - M;

  const ensure = (needed) => {
    if (y - needed < M + 40) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };

  // Header bar
  page.drawRectangle({ x: 0, y: H - 86, width: W, height: 86, color: c("slate") });
  page.drawRectangle({ x: 0, y: H - 90, width: W, height: 4, color: c("brand") });
  page.drawText("WASTE TRANSFER NOTE", { x: M, y: H - 46, size: 22, font: bold, color: rgb(1, 1, 1) });
  page.drawText(safe("Duty of Care - Environmental Protection Act 1990, section 34"), {
    x: M,
    y: H - 66,
    size: 9.5,
    font,
    color: rgb(0.85, 0.85, 0.85),
  });
  const refText = safe(note.reference);
  const refW = bold.widthOfTextAtSize(refText, 12);
  page.drawText("REFERENCE", { x: W - M - Math.max(refW, 60), y: H - 40, size: 8, font: bold, color: c("brand") });
  page.drawText(refText, { x: W - M - Math.max(refW, 60), y: H - 56, size: 12, font: bold, color: rgb(1, 1, 1) });
  y = H - 116;

  const section = (title) => {
    y -= 6;
    ensure(40);
    page.drawText(safe(title).toUpperCase(), { x: M, y, size: 9, font: bold, color: c("brand") });
    y -= 6;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: c("line") });
    y -= 14;
  };

  // Rows of [label, value] pairs laid out in two columns.
  const colW = (W - M * 2 - 20) / 2;
  const grid = (pairs) => {
    for (let i = 0; i < pairs.length; i += 2) {
      const row = pairs.slice(i, i + 2);
      const heights = row.map(([l, v]) => (l ? wrap(v || "-", font, 10, colW).length : 0));
      const rowH = 12 + Math.max(...heights) * 13;
      ensure(rowH);
      row.forEach(([label, value], j) => {
        if (!label) return;
        const x = M + j * (colW + 20);
        page.drawText(safe(label), { x, y, size: 7.5, font: bold, color: c("muted") });
        wrap(value || "-", font, 10, colW).forEach((line, k) => {
          page.drawText(line, { x, y: y - 12 - k * 13, size: 10, font, color: c("slate") });
        });
      });
      y -= rowH + 6;
    }
  };

  section("Transfer");
  grid([
    ["DATE OF TRANSFER", note.date],
    ["TIME", note.time],
  ]);

  section("Transferor (waste producer / customer)");
  grid([
    ["NAME / COMPANY", note.transferorName],
    ["ROLE", note.transferorRole],
    ["SITE ADDRESS", note.siteAddress],
    ["POSTCODE", note.sitePostcode],
    ["SIC CODE", note.sic],
    ["WASTE HIERARCHY", note.hierarchy ? "Confirmed: the waste hierarchy has been applied" : "Not confirmed"],
  ]);

  section("Transferee (waste carrier)");
  grid([
    ["CARRIER NAME / COMPANY", note.carrierName],
    ["WASTE CARRIER REGISTRATION NO.", note.carrierReg],
    ["VEHICLE REGISTRATION", note.vehicleReg],
    ["", ""],
  ]);

  section("Waste");
  grid([
    ["EWC CODE", note.ewcCode],
    ["EWC DESCRIPTION", note.ewcLabel],
    ["DESCRIPTION OF THE WASTE", note.description],
    ["CONTAINMENT", note.containment],
    ["QUANTITY / WEIGHT (ESTIMATE)", note.quantity],
    ["", ""],
  ]);

  section("Destination");
  grid([
    ["TRANSFER STATION / TIP", note.destinationName],
    ["PERMIT NUMBER", note.destinationPermit],
  ]);

  // Signatures
  section("Signatures");
  ensure(110);
  const sigBoxH = 70;
  const sigs = [
    ["TRANSFEROR", note.transferorSignName, note.transferorSig],
    ["CARRIER", note.carrierSignName, note.carrierSig],
  ];
  for (let j = 0; j < sigs.length; j++) {
    const [label, name, dataUrl] = sigs[j];
    const x = M + j * (colW + 20);
    page.drawRectangle({
      x,
      y: y - sigBoxH,
      width: colW,
      height: sigBoxH,
      color: c("panel"),
      borderColor: c("line"),
      borderWidth: 0.8,
    });
    if (dataUrl) {
      const png = await doc.embedPng(dataUrl);
      const scale = Math.min((colW - 16) / png.width, (sigBoxH - 12) / png.height);
      page.drawImage(png, {
        x: x + 8,
        y: y - sigBoxH + 6,
        width: png.width * scale,
        height: png.height * scale,
      });
    }
    page.drawText(`${label} SIGNATURE`, { x, y: y - sigBoxH - 12, size: 7.5, font: bold, color: c("muted") });
    page.drawText(safe(name || "-"), { x, y: y - sigBoxH - 25, size: 10, font, color: c("slate") });
  }
  y -= sigBoxH + 40;

  // Footer on every page
  const footer =
    "Both parties should keep a copy of this note for at least 2 years. Check the details are right before signing. " +
    "Hazardous waste (e.g. asbestos 17 06 05*) needs a Hazardous Waste Consignment Note (Special Waste Consignment Note in Scotland), not this form. " +
    "Made free with Ramsforge - ramsforge.co.uk";
  for (const p of doc.getPages()) {
    wrap(footer, font, 7.5, W - M * 2).forEach((line, k) => {
      p.drawText(line, { x: M, y: M - k * 10 + 10, size: 7.5, font, color: c("muted") });
    });
  }

  return doc.save();
}
