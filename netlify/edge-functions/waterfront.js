// Fills /waterfront with current MLS listings before the page is sent, so the addresses are in the
// page text for search engines and AI tools. If the feed is down, the page keeps its search links.
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function card(l) {
  const f = [];
  if (l.beds) f.push(`${l.beds} bd`);
  if (l.baths) f.push(`${+l.baths} ba`);
  if (l.sqft) f.push(`${Number(l.sqft).toLocaleString("en-US")} sq ft`);
  if (l.acres && (!l.beds || l.type === "C1")) f.push(`${+l.acres} acres`);
  if (l.typeLabel) f.push(l.typeLabel);
  return `<a class="card" href="/listing?id=${encodeURIComponent(l.key)}"><div class="ph">${l.photo ? `<img src="${esc(l.photo)}" alt="${esc(l.address)}" loading="lazy">` : ""}${/pending/i.test(l.status || "") ? `<span class="badge pending">Pending</span>` : ""}${l.mine ? `<span class="badge mine">Stephen's listing</span>` : ""}</div><div class="body"><div class="price">${l.price ? "$" + Number(l.price).toLocaleString("en-US", { maximumFractionDigits: 0 }) : ""}</div><div class="lfacts">${esc(f.join(" · "))}</div><div class="addr">${esc(l.address)}</div><div class="courtesy">Listing courtesy of ${esc(l.office || "the listing brokerage")} · <span style="white-space:nowrap">MLS ${esc(l.mls)}</span></div></div></a>`;
}

export default async (req, context) => {
  const res = await context.next();
  if (!res.ok || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  let html = await res.text();
  const reply = () => {
    const headers = new Headers(res.headers);
    for (const h of ["content-length", "etag"]) headers.delete(h);
    return new Response(html, { status: res.status, headers });
  };
  const load = (t) => fetch(new URL(`/api/listings?mode=sale&waterfront=1&type=${t}`, req.url))
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const types = ["A1", "B1", "C1"];
  const data = await Promise.all(types.map(load));
  let updated = "", info = null;
  types.forEach((t, i) => {
    const d = data[i];
    if (!d?.results?.length) return;
    info = info || d;
    const shown = d.results.slice(0, 9);
    for (const l of shown) if (l.updated && l.updated > updated) updated = l.updated;
    html = html.replace(new RegExp(`(<div class="lgrid" data-wf="${t}">)[\\s\\S]*?</div>`), (_, open) => open + shown.map(card).join("") + "</div>")
      .replace(new RegExp(`(type=${t}#search">See all )(waterfront)`), (_, a, b) => `${a}${d.total} ${b}`);
  });
  if (info) {
    const asOf = info.asOf || updated;
    const when = asOf ? new Date(asOf).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/St_Thomas" }) : "";
    html = html.replace(/(<div class="disclaimer" data-wf-disclaimer>)[\s\S]*?<\/div>/, (_, open) =>
      `${open}${info.idxLogo ? `<img src="${esc(info.idxLogo)}" alt="MLS IDX logo">` : ""}<p>${info.disclaimer ? esc(info.disclaimer) + " " : ""}IDX information is provided exclusively for consumers' personal, non-commercial use and may not be used for any purpose other than to identify prospective properties consumers may be interested in purchasing. Information is deemed reliable but is not guaranteed. Listing data provided by the St. Croix Board of REALTORS® Multiple Listing Service.</p>${when ? `<p>Listing information last updated ${when}.</p>` : ""}</div>`);
  }
  return reply();
};

export const config = { path: ["/waterfront", "/waterfront.html"] };
