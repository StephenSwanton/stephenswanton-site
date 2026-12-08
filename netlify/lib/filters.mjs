// Shared search rules: the listings search page and saved-search alerts build their MLS filters here,
// so an alert always matches exactly what the visitor saw on the site.
import { RENTAL_TYPES } from "./spark.mjs";

const num = (v) => (v != null && /^\d+(\.\d+)?$/.test(String(v)) ? Number(v) : null);

// St. Croix regions, built from the quarter code at the end of the MLS "Estate" (StreetName) field.
// EA/EB East End, NB Northside B, NA Northside A, WE West End, CO Company, QU Queen, KI King, PR Prince,
// CH Christiansted town, FR / F'STED Frederiksted town. Bare "Southgate" is East End A.
const any = (vals) => `(${vals.map((v) => `StreetName Eq '${v}'`).join(" Or ")})`;
const not = (vals) => vals.map((v) => `StreetName Ne '${v}'`);
// Company Quarter surrounds Christiansted on all sides, so it belongs with the Christiansted area
// (Golden Rock, Orange Grove, Hermon Hill, La Grande Princesse, Gallows Bay side). La Grande Princesse
// is split between Company and Queen in the MLS; both halves go with Christiansted.
export const REGIONS = {
  "east-end": { label: "East End", clauses: () => [any(["*EA", "*EB", "Southgate"])] },
  "north-shore": { label: "North Shore", clauses: () => [any(["*NB"])] },
  "mid-island": { label: "Mid Island", clauses: () => [any(["*QU", "*KI", "*PR"]), ...not(["La Grande Princesse*"])] },
  // Frederiksted is its own choice too, but most buyers think of it as West End, so West End includes the town.
  "west-end": { label: "West End", clauses: () => [any(["*WE", "*NA", "*FR", "*STED"])] },
  christiansted: { label: "Christiansted area", clauses: () => [any(["*CH", "*CO", "La Grande Princesse*"])] },
  frederiksted: { label: "Frederiksted", clauses: () => [any(["*FR", "*STED"])] },
  // Single quarters, for narrower searches (anniversary email links and the "By quarter" choices).
  "east-end-a": { label: "East End A", clauses: () => [any(["*EA", "Southgate"])] },
  "east-end-b": { label: "East End B", clauses: () => [any(["*EB"])] },
  "northside-a": { label: "Northside A", clauses: () => [any(["*NA"])] },
  "northside-b": { label: "Northside B", clauses: () => [any(["*NB"])] },
  queen: { label: "Queen Quarter", clauses: () => [any(["*QU"]), ...not(["La Grande Princesse*"])] },
  king: { label: "King Quarter", clauses: () => [any(["*KI"])] },
  prince: { label: "Prince Quarter", clauses: () => [any(["*PR"])] },
  company: { label: "Company Quarter", clauses: () => [any(["*CO"])] },
  "west-end-quarter": { label: "West End Quarter", clauses: () => [any(["*WE"])] },
  // No longer in the Area list (the keyword box covers it); kept so older links still work.
  "christiansted-town": { label: "Christiansted town", clauses: () => [any(["*CH"])] },
};
// The region a listing sits in, from its MLS "Estate" (StreetName) value, using the same rules as REGIONS.
export function regionOf(street) {
  const s = String(street || "").trim().toUpperCase();
  if (!s) return null;
  if (s.startsWith("LA GRANDE PRINCESSE")) return "christiansted";
  if (s === "SOUTHGATE" || /(EA|EB)$/.test(s)) return "east-end";
  if (/NB$/.test(s)) return "north-shore";
  if (/(QU|KI|PR)$/.test(s)) return "mid-island";
  if (/(WE|NA)$/.test(s)) return "west-end";
  if (/(CH|CO)$/.test(s)) return "christiansted";
  if (/(FR|STED)$/.test(s)) return "frederiksted";
  return null;
}
export const TYPES = { A1: "Homes", B1: "Condos", C1: "Land", D1: "Commercial", AC: "Homes and land" };
// Search types that cover more than one MLS property type.
const COMBO = { AC: ["A1", "C1"] };

// Words that describe every listing on the site, so they narrow nothing on their own ("St. Croix", "STX", ZIP codes).
const ISLAND = /\b(?:st\.?|saint)\s*croix\b|\bstx\b|\bu\.?s\.?v\.?i\.?\b|\bvirgin islands\b|\bvi\b|\b008[245]\d\b/gi;
const clean = (v) => String(v || "").replace(/[’']/g, "*").replace(/[^A-Za-z0-9 .,#&*()-]/g, "").replace(/\s+/g, " ").trim();

// Keyword: MLS number, a place picked from the suggestion list (exact estate and/or condo complex),
// or free text matched against the address, subdivision and condo name.
// Up to MAX_PLACES picked places per link (joined with "|"); free-text keywords stay at 60 characters.
export const MAX_PLACES = 10;
// The two towns have no estate name of their own: in-town listings use the street ("Strand Street CH",
// "King Street FR"). A search for the town name matches the same listings as that choice in the Area list:
// Christiansted with the estates around it (Company Quarter), Frederiksted the town itself.
const TOWNS = [
  { re: /\bchris?tian?sted\b/i, name: "CHRISTIANSTED", codes: ["*CH", "*CO", "La Grande Princesse*"] },
  { re: /\bfr?ed+e?ri(?:c?k)?sted\b|\bf\*?sted\b/i, name: "FREDERIKSTED", codes: ["*FR", "*STED"] },
];
const townCodes = (text) => TOWNS.filter((t) => t.re.test(text)).flatMap((t) => t.codes.map((v) => `StreetName Eq '${v}'`));
const qLimit = (kind) => (/^(c|e|ce)$/.test(kind || "") ? 61 * MAX_PLACES : 60);

function keyword(raw, kind) {
  const q = String(raw || "").trim().slice(0, qLimit(kind));
  if (!q) return null;
  if (/^\d{2}-\d{1,5}$/.test(q)) return `ListingId Eq '${q}'`;
  // Several picked places can be joined with "|" (e.g. "Shoys (The)|Anna's Hope") for links that cover neighboring estates.
  const names = q.split("|").map(clean).filter(Boolean).slice(0, MAX_PLACES);
  if (names.length && /^(c|e|ce)$/.test(kind || "")) {
    const or = [];
    for (const name of names) {
      if (kind.includes("c")) or.push(`StreetAdditionalInfo Eq '${name}'`, `SubdivisionName Eq '${name}'`);
      if (kind.includes("e")) or.push(`StreetName Eq '${name}'`, `StreetName Eq '${name} *'`, ...townCodes(name));
    }
    return `(${or.join(" Or ")})`;
  }
  const safe = clean(q.replace(ISLAND, " ")).replace(/^[\s.,-]+|[\s.,-]+$/g, "");
  if (safe.replace(/\*/g, "").length < 2) return null;
  const town = townCodes(safe);
  // "Christiansted" alone means the whole town; with more words ("Christiansted condo"), the rest is matched as usual.
  const rest = clean(TOWNS.reduce((t, x) => t.replace(new RegExp(x.re.source, "gi"), " "), safe)).replace(/^[\s.,-]+|[\s.,-]+$/g, "");
  if (town.length && rest.replace(/\*/g, "").length < 2) return `(${town.join(" Or ")})`;
  const text = town.length ? rest : safe;
  const match = `UnparsedAddress Eq '*${text}*' Or SubdivisionName Eq '*${text}*' Or StreetAdditionalInfo Eq '*${text}*'`;
  return town.length ? `(${town.join(" Or ")}) And (${match})` : `(${match})`;
}

// Keeps only recognized search fields, in a stable shape.
export function normalize(input = {}) {
  const get = (k) => (typeof input.get === "function" ? input.get(k) : input[k]);
  const c = { mode: get("mode") === "rent" ? "rent" : "sale" };
  const type = get("type");
  if (c.mode === "sale" && TYPES[type]) c.type = type;
  const area = get("area");
  if (REGIONS[area]) c.area = area;
  for (const k of ["min", "max", "beds", "baths"]) { const v = num(get(k)); if (v) c[k] = v; }
  const qk = get("qk");
  const q = String(get("q") || "").trim().slice(0, qLimit(qk));
  if (q) c.q = q;
  if (q && /^(c|e|ce)$/.test(qk || "")) c.qk = qk;
  return c;
}

// MLS filter clauses for a sale or rental search (Active and Pending, St. Croix only).
export function searchClauses(c, { activeOnly = false } = {}) {
  const clauses = ["City Eq 'St. Croix'"];
  clauses.push(activeOnly ? "MlsStatus Eq 'Active'" : "(MlsStatus Eq 'Active' Or MlsStatus Eq 'Pending')");
  if (c.mode === "rent") clauses.push(`(${RENTAL_TYPES.map((t) => `PropertyType Eq '${t}'`).join(" Or ")})`);
  else if (COMBO[c.type]) clauses.push(`(${COMBO[c.type].map((t) => `PropertyType Eq '${t}'`).join(" Or ")})`);
  else if (c.type) clauses.push(`PropertyType Eq '${c.type}'`);
  else for (const t of RENTAL_TYPES) clauses.push(`PropertyType Ne '${t}'`);
  if (c.min) clauses.push(`ListPrice Ge ${c.min}`);
  if (c.max) clauses.push(`ListPrice Le ${c.max}`);
  if (c.beds) clauses.push(`BedsTotal Ge ${c.beds}`);
  if (c.baths) clauses.push(`BathsTotal Ge ${c.baths}`);
  if (c.area) clauses.push(...REGIONS[c.area].clauses());
  const kw = keyword(c.q, c.qk);
  if (kw) clauses.push(kw);
  return clauses;
}

const short = (v) => (v >= 1000000 ? "$" + +(v / 1000000).toFixed(2) + "M" : v >= 10000 ? "$" + Math.round(v / 1000) + "K" : "$" + v.toLocaleString("en-US"));

// Plain-English summary, e.g. "East End · Homes · $750K to $1.5M · 3+ beds".
export function describe(c) {
  const parts = [c.area ? REGIONS[c.area].label : "All of St. Croix"];
  parts.push(c.mode === "rent" ? "Long-term rentals" : TYPES[c.type] || "All property types");
  const per = c.mode === "rent" ? "/mo" : "";
  if (c.min && c.max) parts.push(`${short(c.min)} to ${short(c.max)}${per}`);
  else if (c.min) parts.push(`${short(c.min)}${per} and up`);
  else if (c.max) parts.push(`Up to ${short(c.max)}${per}`);
  if (c.beds) parts.push(`${c.beds}+ beds`);
  if (c.baths) parts.push(`${c.baths}+ baths`);
  if (c.q) parts.push(c.qk ? c.q.split("|").filter((s) => s.trim()).slice(0, MAX_PLACES).join(" and ") : `"${c.q}"`);
  return parts.join(" · ");
}

// Site link that reopens the same search.
export function searchUrl(c, base = "https://stephenswanton.realtor") {
  const p = new URLSearchParams();
  for (const k of ["q", "qk", "area", "type", "min", "max", "beds", "baths"]) if (c[k]) p.set(k, c[k]);
  const qs = p.toString();
  return `${base}/listings${qs ? "?" + qs : ""}${c.mode === "rent" ? "#rentals" : ""}`;
}
