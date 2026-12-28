import { spark, system, card, json, photoUrl, myKeys, clean as cleanAll } from "../lib/spark.mjs";
import { regionOf } from "../lib/filters.mjs";

// Listing documents to keep off the site even though the listing agent marked them Public. Add the document's Id here.
const HIDDEN_DOCS = new Set([]);
// Ownership and Seller paperwork stays off the site; Buyers ask Stephen for it. Deed restrictions and deeded rights still show.
const HIDDEN_NAMES = /^\s*deed\b(?!\s*(restriction|right))|seller'?s?\s*disclosure|tax\s*clearance|title\s*(ins|policy|report|search)|\b(bill|invoice)\b/i;

// The MLS documents marked Public, linked where the MLS keeps them. Returns null if the feed could not be read.
async function documents(id) {
  try {
    const d = await spark(`/listings/${id}/documents`);
    const all = (d.Results || []).filter((x) => x.Privacy === "Public" && /^https?:\/\//i.test(x.Uri || ""));
    const shown = all.filter((x) => !HIDDEN_DOCS.has(x.Id) && !HIDDEN_NAMES.test(x.Name || ""));
    return { more: shown.length < all.length, list: shown.map((x) => ({ id: x.Id, name: (x.Name || "").trim() || "Document", url: x.Uri })) };
  } catch (e) {
    console.error("documents", id, e.message);
    return null;
  }
}

export default async (req) => {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^\d{10,32}$/.test(id)) return json({ error: "Not found" }, 404);
  try {
    // Custom fields carry the rental details (pets); if the feed refuses them, load the listing without.
    const docs = documents(id);
    const d = await spark(`/listings/${id}`, { _expand: "Photos,VirtualTours,CustomFields" }).catch(() => spark(`/listings/${id}`, { _expand: "Photos,VirtualTours" }));
    const r = d.Results?.[0];
    const f = r ? cleanAll(r.StandardFields) : null;
    if (!f) return json({ error: "Not found" }, 404);
    if (f.City !== "St. Croix") {
      // A withheld address hides the city too, so ask the MLS whether this one is on St. Croix.
      const onIsland = !f.City && f.ListingId && (await spark("/listings", { _filter: `City Eq 'St. Croix' And ListingId Eq '${f.ListingId}'`, _select: "ListingId", _limit: "1" })).Results?.[0]?.Id === id;
      if (!onIsland) return json({ error: "Not found" }, 404);
    }
    // Maps, surveys and coordinates would give a withheld address away.
    const hidden = !f.UnparsedAddress;
    const paper = await docs;
    const sys = await system();
    const clean = (v) => (typeof v === "string" && /^\*+$/.test(v) ? "" : v);
    return json({
      ...card(r, await myKeys()),
      area: regionOf(f.StreetName),
      remarks: clean(f.PublicRemarks) || "",
      yearBuilt: clean(f.YearBuilt) || null,
      daysOnMarket: f.DaysOnMarket ?? null,
      lat: hidden ? null : f.Latitude ?? null,
      lng: hidden ? null : f.Longitude ?? null,
      tours: (f.VirtualTours || []).map((t) => t.Uri).filter(Boolean),
      photos: (f.Photos || []).map((p) => ({ src: photoUrl(p, "large"), thumb: photoUrl(p, "card"), caption: p.Caption || "" })).filter((p) => p.src),
      documents: hidden && paper ? [] : paper?.list ?? null,
      documentsOnRequest: paper ? paper.more || (hidden && paper.list.length > 0) : false,
      disclaimer: sys.disclaimer,
      idxLogo: sys.logo,
    }, 200, 900);
  } catch (e) {
    console.error(e);
    return json({ error: "This listing is temporarily unavailable." }, 502);
  }
};

export const config = { path: "/api/listing" };
