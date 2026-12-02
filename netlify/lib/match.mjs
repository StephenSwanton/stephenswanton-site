// Finds newly listed properties for a saved search.
import { spark, card, myKeys, system } from "./spark.mjs";
import { searchClauses } from "./filters.mjs";

const SELECT = [
  "ListingId", "UnparsedAddress", "SubdivisionName", "ListPrice", "MlsStatus", "PropertyType", "PropertyTypeLabel",
  "BedsTotal", "BathsTotal", "BuildingAreaTotal", "LotSizeAcres", "ListOfficeName", "ListAgentId", "CoListAgentId",
  "OnMarketDate", "PhotosCount",
].join(",");

// Active listings for these criteria that went on the market in the last `days` days, newest first.
export async function recent(criteria, days, limit = 25) {
  const clauses = [...searchClauses(criteria, { activeOnly: true }), `OnMarketDate Ge days(-${Math.max(1, Math.ceil(days))})`];
  const d = await spark("/listings", {
    _filter: clauses.join(" And "),
    _select: SELECT,
    _expand: "PrimaryPhoto",
    _orderby: "-OnMarketDate",
    _limit: String(limit),
  });
  const mine = await myKeys();
  return (d.Results || []).map((r) => ({ ...card(r, mine), onMarket: r.StandardFields?.OnMarketDate }));
}

// Newest active listings for a brand new search (the welcome email), regardless of list date.
export async function newest(criteria, limit = 4) {
  const d = await spark("/listings", {
    _filter: searchClauses(criteria, { activeOnly: true }).join(" And "),
    _select: SELECT,
    _expand: "PrimaryPhoto",
    _orderby: "-OnMarketDate",
    _limit: String(limit),
    _pagination: "1",
  });
  const mine = await myKeys();
  return { list: (d.Results || []).map((r) => card(r, mine)), total: d.Pagination?.TotalRows ?? 0 };
}

export const disclaimer = async () => (await system()).disclaimer;
