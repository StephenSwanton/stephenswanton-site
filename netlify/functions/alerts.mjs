// Runs every 15 minutes in production. Sends saved-search alerts:
// "asap" as soon as a matching listing goes active, "daily" at 7 AM, "weekly" Fridays at 7 AM (St. Croix time).
import { getStore } from "@netlify/blobs";
import { spark } from "../lib/spark.mjs";
import { listAll, save } from "../lib/store.mjs";
import { recent, disclaimer } from "../lib/match.mjs";
import { render, subject } from "../lib/alertmail.mjs";
import { sendEmail, emailBlocked } from "../lib/hl.mjs";

const SEND_HOUR = 7;
const KEEP_SEEN_DAYS = 30;

// St. Croix is UTC-4 all year (no daylight saving).
function local(now = new Date()) {
  const t = new Date(now.getTime() - 4 * 3600 * 1000);
  return { day: t.toISOString().slice(0, 10), hour: t.getUTCHours(), weekday: t.getUTCDay() };
}

// Cheap island-wide check: has anything gone active since the last run?
async function anythingNew() {
  const state = getStore({ name: "alert-state", consistency: "strong" });
  const d = await spark("/listings", { _filter: "City Eq 'St. Croix' And MlsStatus Eq 'Active' And OnMarketDate Ge days(-2)", _select: "ListingId", _limit: "100" });
  const keys = (d.Results || []).map((r) => r.Id);
  const prev = new Set((await state.get("recent-keys", { type: "json" })) || []);
  return { fresh: keys.some((k) => !prev.has(k)), commit: () => state.setJSON("recent-keys", keys) };
}

function due(rec, t) {
  if (rec.active === false) return false;
  if (rec.freq === "asap") return true;
  if (t.hour < SEND_HOUR || rec.lastRun === t.day) return false;
  if (rec.freq === "daily") return true;
  return rec.freq === "weekly" && t.weekday === 5;
}

export default async () => {
  const t = local();
  const all = await listAll();
  if (!all.length) return;
  const check = await anythingNew().catch((e) => { console.error(e); return { fresh: true, commit: async () => {} }; });
  const fresh = check.fresh;
  let failed = false;
  const disc = await disclaimer();
  let sent = 0;

  for (const rec of all) {
    if (!due(rec, t)) continue;
    if (rec.freq === "asap" && !fresh) continue;
    try {
      const days = rec.freq === "weekly" ? 8 : rec.freq === "daily" ? 3 : 2;
      const seen = rec.seen || {};
      const found = (await recent(rec.criteria, days)).filter((l) => !seen[l.key]);
      if (rec.freq !== "asap") rec.lastRun = t.day;
      if (found.length) {
        if (await emailBlocked(rec.contactId)) {
          rec.active = false; // opted out of email in HighLevel
        } else {
          await sendEmail({ contactId: rec.contactId, emailTo: rec.email, subject: subject(rec, found.length), html: render({ rec, listings: found, disclaimer: disc }) });
          rec.lastSent = new Date().toISOString();
          sent++;
        }
        const now = new Date().toISOString();
        for (const l of found) seen[l.key] = now;
      }
      const cutoff = Date.now() - KEEP_SEEN_DAYS * 864e5;
      rec.seen = Object.fromEntries(Object.entries(seen).filter(([, d]) => Date.parse(d) > cutoff));
      await save(rec);
    } catch (e) {
      console.error(`alert ${rec.id}`, e);
      failed = true;
    }
  }
  if (!failed) await check.commit(); // on a failure, the next run tries again
  if (sent) console.log(`Sent ${sent} listing alert(s)`);
};

export const config = { schedule: "*/15 * * * *" };
