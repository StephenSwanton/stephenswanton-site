import { spark, system, card, json, myKeys, AGENT_ID, RENTAL_TYPES } from "../lib/spark.mjs";

const SELECT = [
  "ListingId", "UnparsedAddress", "SubdivisionName", "ListPrice", "MlsStatus", "PropertyType",
  "PropertyTypeLabel", "BedsTotal", "BathsTotal", "BuildingAreaTotal", "LotSizeAcres",
  "ListOfficeName", "ListAgentId", "CoListAgentId", "ListingUpdateTimestamp", "ModificationTimestamp",
  "PhotosCount",
].join(",");

const SORTS = { newest: "-OnMarketDate", "price-asc": "+ListPrice", "price-desc": "-ListPrice" };
const num = (v) => (v && /^\d+(\.\d+)?$/.test(v) ? Number(v) : null);

// St. Croix regions, built from the quarter code at the end of the MLS "Estate" (StreetName) field.
// EA/EB East End, NB Northside B, NA Northside A, WE West End, CO Company, QU Queen, KI King, PR Prince,
// CH Christiansted town, FR / F'STED Frederiksted town. Bare "Southgate" is East End A.
const SOUTH_SHORE = ["Cane Garden*", "Granard*", "Grange*", "Longford*"];
const any = (vals) => `(${vals.map((v) => `StreetName Eq '${v}'`).join(" Or ")})`;
const not = (vals) => vals.map((v) => `StreetName Ne '${v}'`);
// Company Quarter surrounds Christiansted on all sides, so it belongs with the Christiansted area
// (Golden Rock, Orange Grove, Hermon Hill, La Grande Princesse, Gallows Bay side). La Grande Princesse
// is split between Company and Queen in the MLS; both halves go with Christiansted.
const REGIONS = {
  "east-end": () => [any(["*EA", "*EB", "Southgate"])],
  "north-shore": () => [any(["*NB"])],
  "west-end": () => [any(["*WE", "*NA"])],
  christiansted: () => [any(["*CH", "*CO", "La Grande Princesse*"]), ...not(SOUTH_SHORE)],
  "mid-island": () => [any(["*QU", "*KI", "*PR"]), ...not(["La Grande Princesse*", ...SOUTH_SHORE])],
  "south-shore": () => [any(SOUTH_SHORE)],
  frederiksted: () => [any(["*FR", "*STED"])],
};

// Keyword: MLS number, or part of an address, estate or complex name.
function keyword(raw) {
  const q = String(raw || "").trim().slice(0, 40);
  if (!q) return null;
  if (/^\d{2}-\d{1,5}$/.test(q)) return `ListingId Eq '${q}'`;
  const safe = q.replace(/[’']/g, "*").replace(/[^A-Za-z0-9 .,#&*-]/g, "").replace(/\s+/g, " ").trim();
  if (safe.replace(/\*/g, "").length < 2) return null;
  return `(UnparsedAddress Eq '*${safe}*' Or SubdivisionName Eq '*${safe}*')`;
}

export default async (req) => {
  const u = new URL(req.url).searchParams;
  const mode = ["featured", "sale", "rent"].includes(u.get("mode")) ? u.get("mode") : "sale";
  const page = Math.min(Math.max(num(u.get("page")) || 1, 1), 50);
  const limit = mode === "featured" ? 25 : 24;

  const clauses = ["City Eq 'St. Croix'"];
  if (mode === "featured") {
    clauses.push("MlsStatus Eq 'Active'");
    clauses.push(`(ListAgentId Eq '${AGENT_ID}' Or CoListAgentId Eq '${AGENT_ID}')`);
    for (const t of RENTAL_TYPES) clauses.push(`PropertyType Ne '${t}'`);
  } else {
    clauses.push("(MlsStatus Eq 'Active' Or MlsStatus Eq 'Pending')");
    if (mode === "rent") clauses.push(`(${RENTAL_TYPES.map((t) => `PropertyType Eq '${t}'`).join(" Or ")})`);
    else {
      const type = u.get("type");
      if (type && /^[A-Z][0-9]?$/.test(type) && !RENTAL_TYPES.includes(type)) clauses.push(`PropertyType Eq '${type}'`);
      else for (const t of RENTAL_TYPES) clauses.push(`PropertyType Ne '${t}'`);
    }
    const min = num(u.get("min")), max = num(u.get("max")), beds = num(u.get("beds"));
    if (min) clauses.push(`ListPrice Ge ${min}`);
    if (max) clauses.push(`ListPrice Le ${max}`);
    if (beds) clauses.push(`BedsTotal Ge ${beds}`);
    const baths = num(u.get("baths"));
    if (baths) clauses.push(`BathsTotal Ge ${baths}`);
    const area = REGIONS[u.get("area")];
    if (area) clauses.push(...area());
    const kw = keyword(u.get("q"));
    if (kw) clauses.push(kw);
  }

  try {
    const d = await spark("/listings", {
      _filter: clauses.join(" And "),
      _select: SELECT,
      _expand: "PrimaryPhoto",
      _orderby: mode === "featured" ? "-ListPrice" : SORTS[u.get("sort")] || SORTS.newest,
      _limit: String(limit),
      _page: String(page),
      _pagination: "1",
    });
    const mine = mode === "featured" ? new Set((d.Results || []).map((r) => r.Id)) : await myKeys();
    let results = (d.Results || []).map((r) => card(r, mine));
    if (mode === "featured") {
      const seen = new Set();
      results = results.filter((r) => { const k = (r.address || "").toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    }
    const sys = await system();
    return json({
      results,
      total: d.Pagination?.TotalRows ?? results.length,
      page,
      pages: d.Pagination?.TotalPages ?? 1,
      disclaimer: sys.disclaimer,
      idxLogo: sys.logo,
    });
  } catch (e) {
    console.error(e);
    return json({ error: "Listings are temporarily unavailable." }, 502);
  }
};

export const config = { path: "/api/listings" };
