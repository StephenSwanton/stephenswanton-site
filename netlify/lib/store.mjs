// Saved searches, kept in Netlify Blobs. One record per search, keyed "<email hash>/<id>",
// so one person's searches can be listed together.
import { getStore } from "@netlify/blobs";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const MAX_PER_PERSON = 5;
const store = () => getStore({ name: "saved-searches", consistency: "strong" });
const secret = () => process.env.ALERTS_SECRET || process.env.HL_API_KEY || "";

export const normEmail = (e) => String(e || "").trim().toLowerCase();
const hash = (email) => createHmac("sha256", "ss-key").update(normEmail(email)).digest("hex").slice(0, 24);

// Token in each email's "manage" link. Proves the link came from an alert sent to that address.
export function tokenFor(email) {
  return createHmac("sha256", secret()).update("manage:" + normEmail(email)).digest("base64url").slice(0, 32);
}
export function validToken(email, token) {
  const a = Buffer.from(tokenFor(email)), b = Buffer.from(String(token || ""));
  return a.length === b.length && timingSafeEqual(a, b);
}
export function manageUrl(email, extra = "", base = "https://stephenswanton.realtor") {
  return `${base}/alerts?e=${encodeURIComponent(normEmail(email))}&t=${tokenFor(email)}${extra}`;
}

export const newId = () => randomBytes(6).toString("base64url");

export async function listFor(email) {
  const s = store();
  const { blobs } = await s.list({ prefix: hash(email) + "/" });
  const out = await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })));
  return out.filter(Boolean).sort((a, b) => a.created.localeCompare(b.created));
}

export async function listAll() {
  const s = store();
  const out = [];
  for await (const page of s.list({ paginate: true })) {
    for (const b of page.blobs) { const r = await s.get(b.key, { type: "json" }); if (r) out.push(r); }
  }
  return out;
}

export const save = (rec) => store().setJSON(`${hash(rec.email)}/${rec.id}`, rec);
export const remove = (rec) => store().delete(`${hash(rec.email)}/${rec.id}`);
