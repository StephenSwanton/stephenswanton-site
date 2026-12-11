// HTML for listing-alert emails. Table-based with inline styles so it renders the same in
// Apple Mail, Gmail and Outlook. Matches the design Stephen approved.
import { describe, searchUrl, REGIONS, areaList, typeList } from "./filters.mjs";
import { manageUrl } from "./store.mjs";

const SITE = "https://stephenswanton.realtor";
const FALLBACK_DISCLAIMER = "IDX information is provided exclusively for consumers' personal, non-commercial use and may not be used for any purpose other than to identify prospective properties consumers may be interested in purchasing. Information is deemed reliable but is not guaranteed. Listing data provided by the St. Croix Board of REALTORS® Multiple Listing Service.";
const MAX_IN_EMAIL = 12;
const FREQ = { asap: "as soon as listed", daily: "once a day", weekly: "once a week, on Fridays" };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n, rental) => (n == null ? "" : "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 }) + (rental ? "/mo" : ""));
const facts = (l) => {
  const out = [];
  if (l.beds) out.push(l.beds + " bd");
  if (l.baths) out.push(+l.baths + " ba");
  if (l.sqft) out.push(Number(l.sqft).toLocaleString("en-US") + " sq ft");
  if (l.acres && (!l.beds || l.type === "C1")) out.push(+l.acres + " acres");
  if (!out.length && l.typeLabel) out.push(l.typeLabel);
  return out.join(" &nbsp;·&nbsp; ");
};
// "418 Mon Bijou KI, St. Croix 00850" -> "418 Mon Bijou"
const street = (a) => String(a || "").split(",")[0].replace(/\s+(EA|EB|NA|NB|WE|CO|QU|KI|PR|CH|FR|F'STED)$/i, "").trim();

// What to call the listings in a subject line: "East End homes", "condos", "rentals".
function noun(c, n) {
  const one = n === 1;
  // One picked type or area names the listings ("East End homes"); with several, the subject stays general.
  const types = typeList(c.type), areas = areaList(c.area);
  const kind = c.mode === "rent" ? (one ? "rental" : "rentals") : types.length === 1 ? { A1: one ? "home" : "homes", B1: one ? "condo" : "condos", C1: one ? "land listing" : "land listings", D1: one ? "commercial listing" : "commercial listings", AC: one ? "home or land listing" : "homes and land listings" }[types[0]] : one ? "listing" : "listings";
  return areas.length === 1 ? `${REGIONS[areas[0]].label} ${kind}` : kind;
}

export function subject(rec, n) {
  if (rec.freq === "daily") return `Your daily St. Croix listings: ${n} new ${n === 1 ? "match" : "matches"}`;
  if (rec.freq === "weekly") return `This week on St. Croix: ${n} new ${noun(rec.criteria, n)} for your search`;
  return `Just listed: ${n === 1 ? "a new" : n + " new"} ${noun(rec.criteria, n)} ${n === 1 ? "matches" : "match"} your search`;
}

function listingBlock(l, first, badge) {
  const url = `${SITE}/listing?id=${encodeURIComponent(l.key)}`;
  const photo = l.photo
    ? `<img src="${esc(l.photo)}" width="536" alt="${esc(street(l.address))}" style="width:100%;max-width:536px;height:auto;border-radius:4px;display:block;border:0;">`
    : `<div style="width:100%;height:240px;border-radius:4px;background:#1B3C55;"></div>`;
  const where = [street(l.address), l.subdivision].filter(Boolean).join(", ");
  return `${first ? "" : `<tr><td style="padding:22px 32px 0;" class="px"><div style="border-top:1px solid #DAE1E8;"></div></td></tr>`}
  <tr><td style="padding:${first ? 28 : 22}px 32px 6px;" class="px">
    <a href="${url}" style="text-decoration:none;color:#0A1730;">${photo}</a>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;"><tr><td valign="top">
      ${badge ? `<div style="display:inline-block;background:#1F69FF;color:#FFFFFF;font-size:10px;letter-spacing:1.5px;text-transform:uppercase;font-weight:700;padding:3px 8px;border-radius:2px;margin-bottom:8px;">${badge}</div>` : ""}
      <div class="price" style="font-size:28px;font-weight:500;color:#012169;line-height:1.1;">${money(l.price, l.rental)}</div>
      <div style="font-size:15px;color:#3A4656;margin-top:6px;">${facts(l)}</div>
      <div style="font-size:15px;color:#0A1730;margin-top:2px;font-weight:500;">${esc(where)}</div>
    </td></tr></table>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;"><tr>
      <td style="background:#1F69FF;border-radius:2px;"><a href="${url}" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:500;color:#FFFFFF;text-decoration:none;">See all photos and details</a></td>
    </tr></table>
    <div style="font-size:11px;color:#58718D;margin-top:12px;">Listing courtesy of ${esc(l.office || "the listing brokerage")} &nbsp;·&nbsp; MLS ${esc(l.mls)}</div>
  </td></tr>`;
}

// kind: "alert" (new listings) or "welcome" (search just saved; shows the newest current matches).
export function render({ rec, listings, total = listings.length, kind = "alert", disclaimer }) {
  const c = rec.criteria;
  const first = esc(rec.firstName || "there");
  const shown = listings.slice(0, MAX_IN_EMAIL);
  const more = total - shown.length;
  const n = listings.length;
  const headline = kind === "welcome"
    ? "Your St. Croix search is saved"
    : `${n} new ${n === 1 ? "listing" : "listings"} just hit the market for your search`;
  const lead = kind === "welcome"
    ? `I'll email you ${FREQ[rec.freq]} when a new listing matches. ${total ? `Here ${total === 1 ? "is the newest match" : "are the newest of the " + total.toLocaleString("en-US") + " current matches"}.` : "Nothing matches right now, so you'll hear from me as soon as something does."}`
    : "";
  const preheader = kind === "welcome" ? "You'll hear from me when new listings match." : shown.slice(0, 3).map((l) => street(l.address)).join(", ") + (n > 1 ? ", all new on the market." : ", new on the market.");
  const manage = manageUrl(rec.email);
  const label = kind === "welcome" ? "Saved search" : "Listing alert";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(headline)}</title>
<style>@media (max-width:620px){.px{padding-left:18px!important;padding-right:18px!important}.price{font-size:24px!important}}</style></head>
<body style="margin:0;padding:0;background:#F0F5FB;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F0F5FB;"><tr><td align="center" style="padding:0;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#FFFFFF;font-family:Roboto,Helvetica,Arial,sans-serif;color:#0A1730;">
  <tr><td style="display:none;font-size:1px;line-height:1px;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</td></tr>
  <tr><td style="background:#0A1730;padding:22px 32px;" class="px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="middle"><img src="${SITE}/cb-logo-white.png" alt="Coldwell Banker St. Croix Realty" height="34" style="height:34px;width:auto;border:0;display:block;"></td>
      <td valign="middle" align="right" style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#B8CFEA;font-weight:500;">${label}</td>
    </tr></table>
  </td></tr>
  <tr><td style="background-color:#012169;background:linear-gradient(165deg,#0A1730,#012169);padding:30px 32px 34px;" class="px">
    <div style="font-size:15px;color:#DAE1E8;font-weight:300;margin:0 0 6px;">Hi ${first},</div>
    <div style="font-size:28px;line-height:1.2;color:#FFFFFF;font-weight:300;margin:0 0 16px;">${esc(headline)}</div>
    ${lead ? `<div style="font-size:15px;line-height:1.55;color:#DAE1E8;font-weight:300;margin:0 0 16px;">${esc(lead)}</div>` : ""}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="background-color:#1B3C55;border-radius:3px;padding:7px 12px;font-size:13px;color:#FFFFFF;">${esc(describe(c)).replace(/ · /g, " &nbsp;·&nbsp; ")}</td>
    </tr></table>
  </td></tr>
  ${shown.map((l, i) => listingBlock(l, i === 0, kind === "alert" ? "New" : "")).join("")}
  ${more > 0 ? `<tr><td align="center" style="padding:24px 32px 0;" class="px"><a href="${esc(searchUrl(c))}" style="font-size:15px;color:#1F69FF;font-weight:500;">See ${more} more ${more === 1 ? "match" : "matches"} on the site</a></td></tr>` : ""}
  <tr><td style="padding:30px 32px 8px;" class="px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F0F5FB;border-radius:4px;"><tr>
      <td width="96" valign="top" style="padding:22px 0 22px 22px;"><img src="${SITE}/headshot.png" width="74" height="74" alt="Stephen Swanton" style="width:74px;height:74px;border-radius:50%;object-fit:cover;border:0;display:block;"></td>
      <td valign="top" style="padding:22px 22px 22px 16px;">
        <div style="font-size:15px;line-height:1.55;color:#0A1730;">${kind === "welcome" ? "Questions about an area, a property or the buying process? Reply to this email or text me anytime." : "Want to see one in person? Reply to this email or text me, and I'll set up a showing."}</div>
        <div style="font-size:15px;font-weight:500;color:#012169;margin-top:10px;">Stephen Swanton</div>
        <div style="font-size:13px;color:#3A4656;">REALTOR® &nbsp;·&nbsp; Coldwell Banker St. Croix Realty</div>
        <div style="font-size:13px;margin-top:6px;"><a href="tel:+13402774771" style="color:#1F69FF;text-decoration:none;">(340) 277-4771</a> &nbsp;·&nbsp; <a href="${SITE}" style="color:#1F69FF;text-decoration:none;">stephenswanton.realtor</a></div>
      </td>
    </tr></table>
  </td></tr>
  <tr><td align="center" style="padding:18px 32px 30px;" class="px">
    <a href="${esc(searchUrl(c))}" style="font-size:14px;color:#012169;font-weight:500;">See every listing that matches your search</a>
  </td></tr>
  <tr><td style="background:#0A1730;padding:24px 32px 28px;" class="px">
    <div style="font-size:12px;line-height:1.6;color:#BECAD7;">
      You're getting this because you saved a search on stephenswanton.realtor. Alerts: ${FREQ[rec.freq]}.<br>
      <a href="${esc(manage)}" style="color:#FFFFFF;">Manage your searches</a> &nbsp;·&nbsp; <a href="${esc(manage + "&freq=" + rec.id)}" style="color:#FFFFFF;">Change how often</a> &nbsp;·&nbsp; <a href="${esc(manage + "&stop=" + rec.id)}" style="color:#FFFFFF;">Unsubscribe</a>
    </div>
    <div style="font-size:11px;line-height:1.55;color:#8798AC;margin-top:16px;">${esc(String(disclaimer || FALLBACK_DISCLAIMER).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())}</div>
    <div style="font-size:11px;line-height:1.55;color:#8798AC;margin-top:12px;">
      Stephen Swanton, REALTOR® &nbsp;·&nbsp; Coldwell Banker St. Croix Realty &nbsp;·&nbsp; 5030 Anchor Way STE 12, Christiansted, VI 00820<br>
      Each office is independently owned and operated. Equal Housing Opportunity.
    </div>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}
