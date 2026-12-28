import { spark, system, card, json, myKeys, AGENT_ID, RENTAL_TYPES } from "../lib/spark.mjs";
import { normalize, searchClauses } from "../lib/filters.mjs";

const SELECT = [
  "ListingId", "UnparsedAddress", "SubdivisionName", "ListPrice", "MlsStatus", "PropertyType",
  "PropertyTypeLabel", "BedsTotal", "BathsTotal", "BuildingAreaTotal", "LotSizeAcres",
  "ListOfficeName", "ListAgentId", "CoListAgentId", "ListingUpdateTimestamp", "ModificationTimestamp",
  "PhotosCount",
].join(",");

const SORTS = { newest: "-OnMarketDate", "price-asc": "+ListPrice", "price-desc": "-ListPrice" };
// Stephen's own row: his top home, top condo and top land first, then commercial, then the same rotation down in price.
const ROW = ["A1", "B1", "C1"];
function mixed(list) {
  const groups = [...ROW, null].map((t) => list.filter((l) => (t ? l.type === t : !ROW.includes(l.type))).sort((a, b) => (b.price || 0) - (a.price || 0)));
  const out = [];
  while (groups.some((g) => g.length)) for (const g of groups) if (g.length) out.push(g.shift());
  return out;
}
const num = (v) => (v && /^\d+(\.\d+)?$/.test(v) ? Number(v) : null);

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
    clauses.splice(0, 1, ...searchClauses(normalize({ ...Object.fromEntries(u), mode })));
  }

  try {
    const query = (select) => spark("/listings", {
      _filter: clauses.join(" And "),
      _select: select,
      _expand: "PrimaryPhoto",
      _orderby: mode === "featured" ? "-ListPrice" : SORTS[u.get("sort")] || SORTS.newest,
      _limit: String(limit),
      _page: String(page),
      _pagination: "1",
    });
    // Rentals also ask for the MLS "Rental Info" fields (pets); if the feed refuses them, search without.
    const d = mode === "rent" ? await query(SELECT + ',"Rental Info"').catch(() => query(SELECT)) : await query(SELECT);
    const mine = mode === "featured" ? new Set((d.Results || []).map((r) => r.Id)) : await myKeys();
    let results = (d.Results || []).map((r) => card(r, mine));
    if (mode === "featured") {
      const seen = new Set();
      results = results.filter((r) => { const k = r.addressHidden ? r.key : r.address.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
      results = mixed(results);
    }
    const sys = await system();
    return json({
      results,
      total: d.Pagination?.TotalRows ?? results.length,
      asOf: new Date().toISOString(), // when this was read from the MLS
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
