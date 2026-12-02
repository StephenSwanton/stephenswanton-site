// Saved searches: create one from the listings page, and list, change or stop them from the
// "manage" link in every alert email.
import { normalize, describe, searchUrl } from "../lib/filters.mjs";
import { upsertContact, addNote, addTask, notifyStephen, sendEmail } from "../lib/hl.mjs";
import { listFor, save, remove, newId, validToken, normEmail, manageUrl, MAX_PER_PERSON } from "../lib/store.mjs";
import { recent, newest, disclaimer } from "../lib/match.mjs";
import { render } from "../lib/alertmail.mjs";

const FREQS = ["asap", "daily", "weekly"];
const FREQ_LABEL = { asap: "As soon as listed", daily: "Daily", weekly: "Weekly (Fridays)" };
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;

const reply = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const clip = (v, n) => String(v ?? "").trim().slice(0, n);
const publicView = (r) => ({ id: r.id, freq: r.freq, summary: describe(r.criteria), link: searchUrl(r.criteria, ""), created: r.created });
const sameCriteria = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function create(b) {
  if (b.website) return reply({ ok: true }); // honeypot: bots fill every field
  if (Number(b.elapsed) > 0 && Number(b.elapsed) < 2500) return reply({ ok: true }); // submitted faster than a person can
  const email = normEmail(b.email);
  const firstName = clip(b.firstName, 40), lastName = clip(b.lastName, 60);
  const phone = clip(b.phone, 24).replace(/[^\d+()\-. ]/g, "");
  if (!firstName) return reply({ error: "Please add your first name." }, 400);
  if (!EMAIL_RE.test(email)) return reply({ error: "Please check your email address." }, 400);
  if (!b.consent) return reply({ error: "Please check the box so I can email you listing alerts." }, 400);
  const freq = FREQS.includes(b.freq) ? b.freq : "asap";
  const criteria = normalize(b.criteria || {});

  const existing = await listFor(email);
  const dup = existing.find((r) => sameCriteria(r.criteria, criteria));
  if (!dup && existing.length >= MAX_PER_PERSON)
    return reply({ error: `You already have ${MAX_PER_PERSON} saved searches. Use the link in any alert email to remove one, or call or text Stephen at (340) 277-4771.`, manage: true }, 409);

  const { id: contactId, isNew } = await upsertContact({
    firstName, lastName, email, phone,
    tags: ["saved search", "source: website", "new saved search"], // "new saved search" fires the HighLevel alert workflow, which then removes it
    newTags: ["type: lead"],
  });

  // Listings already on the market today count as seen, so the first alert is only truly new ones.
  const already = await recent(criteria, 3).catch(() => []);
  const now = new Date().toISOString();
  const rec = dup
    ? { ...dup, freq, firstName, contactId, active: true, updated: now }
    : { id: newId(), email, firstName, lastName, contactId, criteria, freq, created: now, active: true, lastRun: null, seen: Object.fromEntries(already.map((l) => [l.key, now])) };
  await save(rec);

  await addNote(contactId, [
    `Saved a listing search on stephenswanton.realtor${dup ? " (updated an existing search)" : ""}${isNew ? ". New contact." : "."}`,
    `Search: ${describe(criteria)}`,
    `Alerts: ${FREQ_LABEL[freq]}`,
    `Link: ${searchUrl(criteria)}`,
    phone ? `Phone given: ${phone}` : "",
  ].filter(Boolean).join("\n")).catch((e) => console.error(e));

  if (!dup) await addTask(contactId, `Saved search: follow up with ${firstName}`, `${describe(criteria)} (${FREQ_LABEL[freq]}). Personal note or text while the search is fresh.`).catch((e) => console.error(e));

  await notifyStephen(contactId, `${dup ? "Updated" : "New"} saved search on the website: ${describe(criteria)} (${FREQ_LABEL[freq]}).${isNew ? " New contact." : ""}`).catch((e) => console.error(e));

  // Welcome email with the newest current matches.
  try {
    const { list, total } = await newest(criteria, 4);
    const html = render({ rec, listings: list, total, kind: "welcome", disclaimer: await disclaimer() });
    await sendEmail({ contactId, subject: "Your St. Croix search is saved", html, emailTo: email });
  } catch (e) { console.error("welcome email", e); }

  return reply({ ok: true, updated: !!dup, count: dup ? existing.length : existing.length + 1 });
}

async function manage(b) {
  const email = normEmail(b.e);
  if (!validToken(email, b.t)) return reply({ error: "That link has expired or is not valid. Use the link in your latest alert email, or call or text Stephen at (340) 277-4771." }, 403);
  let list = await listFor(email);
  const rec = list.find((r) => r.id === b.id);
  if (b.action === "update" && rec && FREQS.includes(b.freq)) { rec.freq = b.freq; rec.active = true; await save(rec); }
  if (b.action === "delete" && rec) await remove(rec);
  if (b.action === "delete-all") for (const r of list) await remove(r);
  if (b.action !== "list") list = await listFor(email);
  return reply({ ok: true, email, searches: list.filter((r) => r.active !== false).map(publicView), max: MAX_PER_PERSON, manage: manageUrl(email, "", "") });
}

export default async (req) => {
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  let b;
  try { b = await req.json(); } catch { return reply({ error: "Bad request" }, 400); }
  try {
    if (b.action === "create") return await create(b);
    if (["list", "update", "delete", "delete-all"].includes(b.action)) return await manage(b);
    return reply({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return reply({ error: "Something went wrong saving your search. Please try again, or call or text Stephen at (340) 277-4771." }, 500);
  }
};

export const config = { path: "/api/saved-search" };
