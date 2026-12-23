// UK postcode areas (the letters at the start of a postcode) and the towns
// and regions people know them by, so drivers can type "Glasgow" or
// "Ayrshire" for alerts instead of having to know "G" or "KA".
// Safe to import from client and server.

export const POSTCODE_AREAS = {
  AB: "Aberdeen", AL: "St Albans", B: "Birmingham", BA: "Bath", BB: "Blackburn", BD: "Bradford",
  BH: "Bournemouth", BL: "Bolton", BN: "Brighton", BR: "Bromley", BS: "Bristol", BT: "Belfast",
  CA: "Carlisle", CB: "Cambridge", CF: "Cardiff", CH: "Chester", CM: "Chelmsford", CO: "Colchester",
  CR: "Croydon", CT: "Canterbury", CV: "Coventry", CW: "Crewe", DA: "Dartford", DD: "Dundee",
  DE: "Derby", DG: "Dumfries", DH: "Durham", DL: "Darlington", DN: "Doncaster", DT: "Dorchester",
  DY: "Dudley", E: "East London", EC: "Central London", EH: "Edinburgh", EN: "Enfield", EX: "Exeter",
  FK: "Falkirk", FY: "Blackpool", G: "Glasgow", GL: "Gloucester", GU: "Guildford", HA: "Harrow",
  HD: "Huddersfield", HG: "Harrogate", HP: "Hemel Hempstead", HR: "Hereford", HS: "Outer Hebrides",
  HU: "Hull", HX: "Halifax", IG: "Ilford", IP: "Ipswich", IV: "Inverness", KA: "Ayrshire",
  KT: "Kingston upon Thames", KW: "Kirkwall", KY: "Fife", L: "Liverpool", LA: "Lancaster",
  LD: "Llandrindod Wells", LE: "Leicester", LL: "Llandudno", LN: "Lincoln", LS: "Leeds", LU: "Luton",
  M: "Manchester", ME: "Medway", MK: "Milton Keynes", ML: "Lanarkshire", N: "North London",
  NE: "Newcastle", NG: "Nottingham", NN: "Northampton", NP: "Newport", NR: "Norwich",
  NW: "North West London", OL: "Oldham", OX: "Oxford", PA: "Paisley", PE: "Peterborough", PH: "Perth",
  PL: "Plymouth", PO: "Portsmouth", PR: "Preston", RG: "Reading", RH: "Redhill", RM: "Romford",
  S: "Sheffield", SA: "Swansea", SE: "South East London", SG: "Stevenage", SK: "Stockport", SL: "Slough",
  SM: "Sutton", SN: "Swindon", SO: "Southampton", SP: "Salisbury", SR: "Sunderland", SS: "Southend",
  ST: "Stoke-on-Trent", SW: "South West London", SY: "Shrewsbury", TA: "Taunton", TD: "Scottish Borders",
  TF: "Telford", TN: "Tonbridge", TQ: "Torquay", TR: "Truro", TS: "Middlesbrough", TW: "Twickenham",
  UB: "Southall", W: "West London", WA: "Warrington", WC: "Central London", WD: "Watford",
  WF: "Wakefield", WN: "Wigan", WR: "Worcester", WS: "Walsall", WV: "Wolverhampton", YO: "York",
  ZE: "Shetland",
};

// Other names people use for an area (lower case). A name can cover several areas.
const ALIASES = {
  london: ["E", "EC", "N", "NW", "SE", "SW", "W", "WC"],
  kilmarnock: ["KA"], irvine: ["KA"], ayr: ["KA"], ardrossan: ["KA"], troon: ["KA"], largs: ["KA"],
  motherwell: ["ML"], hamilton: ["ML"], wishaw: ["ML"], airdrie: ["ML"], coatbridge: ["ML"], lanark: ["ML"],
  "east kilbride": ["G"], clydebank: ["G"], rutherglen: ["G"],
  renfrewshire: ["PA"], greenock: ["PA"], johnstone: ["PA"], renfrew: ["PA"],
  stirling: ["FK"], kirkcaldy: ["KY"], dunfermline: ["KY"], livingston: ["EH"], "west lothian": ["EH"],
  borders: ["TD"], galashiels: ["TD"], highlands: ["IV"], dumfries: ["DG"],
  medway: ["ME"], rochester: ["ME"], chatham: ["ME"], cleveland: ["TS"], teesside: ["TS"],
  "newcastle upon tyne": ["NE"], stoke: ["ST"], kingston: ["KT"], hebrides: ["HS"], orkney: ["KW"],
  bradford: ["BD"], belfast: ["BT"], "northern ireland": ["BT"],
};

const NAME_INDEX = (() => {
  const idx = {};
  for (const [code, name] of Object.entries(POSTCODE_AREAS)) {
    (idx[name.toLowerCase()] ||= []).push(code);
  }
  for (const [name, codes] of Object.entries(ALIASES)) {
    idx[name] = [...new Set([...(idx[name] || []), ...codes])];
  }
  return idx;
})();

export const areaName = (code) => POSTCODE_AREAS[code] || code;

// "Glasgow, KA pa" -> { areas: ["G", "KA", "PA"], unknown: [] }
// "Glasgo"         -> { areas: [], unknown: ["Glasgo"] }
export function parseAlertAreas(text) {
  const areas = [];
  const unknown = [];
  const add = (codes) => codes.forEach((c) => areas.includes(c) || areas.push(c));
  for (const raw of String(text || "").split(/[,;/\n]+/)) {
    const piece = raw.trim().replace(/\s+/g, " ");
    if (!piece) continue;
    const named = NAME_INDEX[piece.toLowerCase()];
    if (named) {
      add(named);
      continue;
    }
    // Space-separated codes ("KA G PA"), or codes typed with a district ("KA11").
    const words = piece.toUpperCase().split(" ");
    const codes = words.map((w) => (w.match(/^([A-Z]{1,2})(\d[A-Z\d]*)?$/) || [])[1]).filter((c) => c && POSTCODE_AREAS[c]);
    if (codes.length === words.length) add(codes);
    else unknown.push(piece);
  }
  return { areas: areas.slice(0, 12), unknown };
}
