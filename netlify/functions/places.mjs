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
        _select: "StreetName,StreetAdditionalInfo,SubdivisionName,PropertyType",
        _limit: "100",
        _page: String(page),
        _pagination: "1",
      });
      rows.push(...(d.Results || []));
      if (page >= (d.Pagination?.TotalPages || 1)) break;
    }
    // Estates come from every listing. Complex names come only from condo listings: on homes and land the
    // same MLS fields hold subdivision or estate names ("Prospect Hill & Washington"), not condo complexes.
    const estates = new Map(), complexes = new Map();
    const add = (map, name) => {
      name = tidy(name);
      if (!name || name.length < 2 || JUNK.test(name)) return;
      const k = key(name);
      if (!k) return;
      const p = map.get(k) || { n: name, count: 0 };
      p.count++;
      map.set(k, p);
    };
    const towns = { Christiansted: 0, Frederiksted: 0 };
    for (const r of rows) {
      const f = clean(r.StandardFields);
      const street = tidy(f.StreetName).toUpperCase();
      if (/\s(CH|CO)$/.test(street) || street.startsWith("LA GRANDE PRINCESSE")) towns.Christiansted++;
      else if (/\s(FR|STED|F'STED)$/.test(street)) towns.Frederiksted++;
      add(estates, tidy(f.StreetName).replace(QUARTER, ""));
      if (f.PropertyType !== "B1") continue;
      for (const c of new Set([tidy(f.StreetAdditionalInfo), tidy(f.SubdivisionName)].filter(Boolean))) add(complexes, c);
    }
    // A name that is both an estate and a complex (Coakley Bay) gets three choices: the complex only,
    // the whole estate, or both together.
    const list = [];
    for (const [k, p] of complexes) list.push({ n: p.n, k: "c", count: p.count });
    for (const [k, p] of estates) {
      list.push({ n: p.n, k: "e", count: p.count });
      const c = complexes.get(k);
      if (c) list.push({ n: c.n, k: "ce", count: p.count + c.count });
    }
    // The towns, so typing "Christiansted" finds the in-town listings filed under street names.
    // An estate already named for the town ("Christiansted CH") becomes the town entry, since picking it now matches the whole town.
    for (const [n, count] of Object.entries(towns)) {
      if (!count) continue;
      const same = list.find((p) => p.k === "e" && key(p.n) === key(n));
      const t = n === "Christiansted" ? "Town and surrounding estates" : "Town";
      if (same) Object.assign(same, { n, t, count });
      else list.push({ n, k: "e", t, count });
    }
    list.sort((a, b) => a.n.localeCompare(b.n) || "c e ce".split(" ").indexOf(a.k) - "c e ce".split(" ").indexOf(b.k));
    return json({ places: list }, 200, 21600);
  } catch (e) {
    console.error(e);
    return json({ places: [] }, 502);
  }
};

export const config = { path: "/api/places" };
