// Common non-hazardous European Waste Catalogue (List of Wastes) codes for
// trade jobs, with plain-English labels. Hazardous entries (marked * in the
// catalogue, e.g. asbestos 17 06 05*) are left out on purpose: they need a
// consignment note, not a transfer note.
export const EWC_CODES = [
  { code: "17 09 04", label: "Mixed construction & demolition waste" },
  { code: "20 03 01", label: "Mixed municipal / household clearance waste" },
  { code: "17 01 07", label: "Mixed concrete, bricks, tiles & ceramics" },
  { code: "17 02 01", label: "Wood & untreated timber" },
  { code: "17 08 02", label: "Gypsum / plasterboard (non-hazardous)" },
  { code: "17 05 04", label: "Clean soil & stones" },
  { code: "17 04 07", label: "Mixed scrap metals" },
  { code: "17 04 05", label: "Iron & steel" },
  { code: "17 02 03", label: "Construction plastics & uPVC" },
  { code: "17 02 02", label: "Glass" },
  { code: "17 06 04", label: "Non-hazardous insulation materials" },
  { code: "20 02 01", label: "Garden & green waste" },
  { code: "15 01 06", label: "Mixed commercial packaging" },
  { code: "20 01 01", label: "Clean paper & cardboard" },
  { code: "20 01 36", label: "Non-hazardous electrical waste (WEEE)" },
];

// SIC 2007 codes trades most often need for the transferor.
export const SIC_PRESETS = [
  { code: "41202", label: "Construction of domestic buildings" },
  { code: "41201", label: "Construction of commercial buildings" },
  { code: "43110", label: "Demolition" },
  { code: "43210", label: "Electrical installation" },
  { code: "43220", label: "Plumbing, heat and air-conditioning installation" },
  { code: "43310", label: "Plastering" },
  { code: "43320", label: "Joinery installation" },
  { code: "43341", label: "Painting" },
  { code: "43390", label: "Other building completion and finishing" },
  { code: "43910", label: "Roofing activities" },
  { code: "43999", label: "Other specialised construction activities" },
  { code: "81300", label: "Landscape service activities" },
  { code: "68320", label: "Management of real estate (letting agents)" },
];

export const CONTAINMENT = ["Loose in van", "Rubble bags", "Bulk bags", "Skip", "Trailer", "Other"];

// Soft check only: we flag a number that doesn't look right, we never block.
// England (EA) and Wales (NRW) numbers start CBDU (upper tier) or CBDL
// (lower tier); Scotland (SEPA) uses WCR/R/ followed by digits.
export function carrierRegLooksValid(value) {
  const v = (value || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!v) return true;
  return /^CBD[UL]\d{2,7}$/.test(v) || /^WCR\/R\/\d{5,8}$/.test(v) || /^(ROC|NIEA)[A-Z]*\d+/.test(v);
}
