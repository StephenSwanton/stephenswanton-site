// Gives each shared listing link its own preview (photo, address, price)
// so texts, DMs and Facebook posts show the property instead of a generic image.
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const money = (n) => (n ? "$" + Number(n).toLocaleString("en-US") : "");

function summary(l) {
  const bits = [];
  if (l.price) bits.push(money(l.price) + (l.rental ? "/mo" : ""));
  if (l.beds) bits.push(`${l.beds} bed`);
  if (l.baths) bits.push(`${l.baths} bath`);
  if (l.sqft) bits.push(`${Number(l.sqft).toLocaleString("en-US")} sq ft`);
  if (l.acres) bits.push(`${l.acres} acres`);
  let s = bits.join(", ");
  if (l.typeLabel) s += (s ? ". " : "") + l.typeLabel;
  if (l.status && l.status !== "Active") s += ` (${l.status})`;
  if (l.office) s += `. Listed by ${l.office}.`;
  return s;
}

function setMeta(html, attr, name, value) {
  const re = new RegExp(`<meta ${attr}="${name}" content="[^"]*">`);
  const tag = `<meta ${attr}="${name}" content="${esc(value)}">`;
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", tag + "\n</head>");
}

export default async (req, context) => {
  const res = await context.next();
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^\d{10,32}$/.test(id)) return res;
  try {
    const api = await fetch(new URL(`/api/listing?id=${id}`, req.url));
    if (!api.ok) return res;
    const l = await api.json();
    const title = l.address ? l.address.replace(/,? St\. Croix \d{5}$/, "") + ", St. Croix" : "St. Croix Listing";
    const desc = summary(l);
    const img = l.photos?.[0]?.src || l.photo;
    const url = `https://stephenswanton.realtor/listing?id=${id}`;
    let html = await res.text();
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)} | Stephen Swanton</title>`);
    html = setMeta(html, "property", "og:title", title);
    html = setMeta(html, "property", "og:description", desc);
    html = setMeta(html, "property", "og:url", url);
    html = setMeta(html, "name", "description", desc);
    if (img) {
      html = setMeta(html, "property", "og:image", img);
      html = html.replace(/<meta property="og:image:(width|height)" content="[^"]*">\n?/g, "");
    }
    const headers = new Headers(res.headers);
    headers.delete("content-length");
    return new Response(html, { status: res.status, headers });
  } catch (e) {
    return res;
  }
};

export const config = { path: ["/listing", "/listing.html"] };
