// Estate and condo complex names for the keyword suggestions on the search page, built from the
// St. Croix listings currently on the market (sale and rental, active and pending). Cached at the CDN.
import { spark, json, clean } from "../lib/spark.mjs";

const QUARTER = /\s+(EA|EB|NA|NB|WE|CO|QU|KI|PR|CH|FR|STED|F'STED|RH)$/i;
const JUNK = /^(none|n\/?a|na|other|no|unknown|not applicable|-+|\.+|0)$/i;
const key = (s) => s.toLowerCase().replace(/[’']/g, "").replace(/\bsaint\b/g, "st").replace(/[^a-z0-9]+/g, " ").trim();
const tidy = (s) => String(s || "").replace(/\s+/g, " ").trim();

export default async () => {
  try {
    const rows = [];
    for (let page = 1; page <= 20; page++) {
      const d = await spark("/listings", {
        _filter: "City Eq 'St. Croix' And (MlsStatus Eq 'Active' Or MlsStatus Eq 'Pending')",
        _select: "StreetName,StreetAdditionalInfo,SubdivisionName",
        _limit: "100",
        _page: String(page),
        _pagination: "1",
      });
      rows.push(...(d.Results || []));
      if (page >= (d.Pagination?.TotalPages || 1)) break;
    }
    const places = new Map();
    const add = (name, kind) => {
      name = tidy(name);
      if (!name || name.length < 2 || JUNK.test(name)) return;
      const k = key(name);
      if (!k) return;
      const p = places.get(k) || { n: name, c: false, e: false, count: 0 };
      p[kind] = true; p.count++;
      if (kind === "c") p.n = name; // complex spelling wins for shared names
      places.set(k, p);
    };
    for (const r of rows) {
      const f = clean(r.StandardFields);
      const estate = tidy(f.StreetName).replace(QUARTER, "");
      if (estate) add(estate, "e");
      const complexes = new Set([tidy(f.StreetAdditionalInfo), tidy(f.SubdivisionName)].filter(Boolean));
      for (const c of complexes) if (key(c) !== key(estate)) add(c, "c"); else if (estate) places.get(key(estate)).c = true;
    }
    const list = [...places.values()]
      .map((p) => ({ n: p.n, k: (p.c ? "c" : "") + (p.e ? "e" : ""), count: p.count }))
      .sort((a, b) => a.n.localeCompare(b.n));
    return json({ places: list }, 200, 21600);
  } catch (e) {
    console.error(e);
    return json({ places: [] }, 502);
  }
};

export const config = { path: "/api/places" };
