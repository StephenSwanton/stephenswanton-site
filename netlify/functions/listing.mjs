import { spark, system, card, json, photoUrl, myKeys, clean as cleanAll } from "../lib/spark.mjs";
import { regionOf } from "../lib/filters.mjs";

export default async (req) => {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^\d{10,32}$/.test(id)) return json({ error: "Not found" }, 404);
  try {
    // Custom fields carry the rental details (pets); if the feed refuses them, load the listing without.
    const d = await spark(`/listings/${id}`, { _expand: "Photos,VirtualTours,CustomFields" }).catch(() => spark(`/listings/${id}`, { _expand: "Photos,VirtualTours" }));
    const r = d.Results?.[0];
    const f = r ? cleanAll(r.StandardFields) : null;
    if (!f || f.City !== "St. Croix") return json({ error: "Not found" }, 404);
    const sys = await system();
    const clean = (v) => (typeof v === "string" && /^\*+$/.test(v) ? "" : v);
    return json({
      ...card(r, await myKeys()),
      area: regionOf(f.StreetName),
      remarks: clean(f.PublicRemarks) || "",
      yearBuilt: clean(f.YearBuilt) || null,
      daysOnMarket: f.DaysOnMarket ?? null,
      lat: f.Latitude ?? null,
      lng: f.Longitude ?? null,
      tours: (f.VirtualTours || []).map((t) => t.Uri).filter(Boolean),
      photos: (f.Photos || []).map((p) => ({ src: photoUrl(p, "large"), thumb: photoUrl(p, "card"), caption: p.Caption || "" })).filter((p) => p.src),
      disclaimer: sys.disclaimer,
      idxLogo: sys.logo,
    }, 200, 900);
  } catch (e) {
    console.error(e);
    return json({ error: "This listing is temporarily unavailable." }, 502);
  }
};

export const config = { path: "/api/listing" };
