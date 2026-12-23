// Fair price guide for Ramsforge Runs. The poster sets their own fixed
// price; this only suggests a range so runs don't sit unclaimed.
export const VEHICLES = [
  { id: "small", label: "Car / Small van", base: 20, perMile: 1.25 },
  { id: "swb", label: "SWB / MWB Transit van", base: 25, perMile: 1.5 },
  { id: "lwb", label: "LWB / XLWB van", base: 30, perMile: 1.8 },
  { id: "luton", label: "Luton / Trailer / Flatbed", base: 40, perMile: 2.25 },
];

export const EXTRA_HEAVY = 10; // 2-person / heavy lift
export const EXTRA_URGENT = 10; // same-day / urgent
export const LOW_OFFER_RATIO = 0.75;

export function vehicleById(id) {
  return VEHICLES.find((v) => v.id === id) || VEHICLES[1];
}

// Suggested range: the formula price is the bottom of the range, top is
// 20% above it, both rounded to the nearest £5.
export function guidePrice({ vehicleId, miles, heavy = false, urgent = false }) {
  const v = vehicleById(vehicleId);
  const m = Math.max(0, Number(miles) || 0);
  const raw = v.base + v.perMile * m + (heavy ? EXTRA_HEAVY : 0) + (urgent ? EXTRA_URGENT : 0);
  const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  return { min: round5(raw), max: round5(raw * 1.2), raw };
}

export function isLowOffer(offer, guide) {
  const o = Number(offer);
  return Number.isFinite(o) && o > 0 && o < guide.min * LOW_OFFER_RATIO;
}

// Approximate road miles between two postcode districts using their
// centre points from postcodes.io (free, no key, open data). Straight-line
// distance x 1.25 is a rough road allowance; the poster can always
// overwrite the miles.
// Loose check used by the Post a run form: a full postcode, or just the
// district (e.g. "G52"). Town names like "Glasgow" don't count.
export function looksLikePostcode(pc) {
  const p = String(pc || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z]{1,2}\d[A-Z\d]?(\d[A-Z]{2})?$/.test(p);
}

export async function estimateMiles(fromPostcode, toPostcode) {
  const outcode = (pc) => {
    const p = String(pc || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const m = p.match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})?$/);
    return m ? m[1] : "";
  };
  const a = outcode(fromPostcode);
  const b = outcode(toPostcode);
  if (!a || !b) return null;
  const get = async (oc) => {
    const r = await fetch(`https://api.postcodes.io/outcodes/${encodeURIComponent(oc)}`);
    if (!r.ok) return null;
    const j = await r.json();
    return j?.result ? { lat: j.result.latitude, lon: j.result.longitude, town: j.result.admin_district?.[0] || "" } : null;
  };
  const [p, q] = await Promise.all([get(a), get(b)]);
  if (!p || !q) return null;
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(q.lat - p.lat);
  const dLon = toRad(q.lon - p.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(p.lat)) * Math.cos(toRad(q.lat)) * Math.sin(dLon / 2) ** 2;
  const straight = 2 * R * Math.asin(Math.sqrt(h));
  return { miles: Math.max(1, Math.round(straight * 1.25)), fromTown: p.town, toTown: q.town };
}
