// HighLevel (LeadConnector) API client for website leads and alert emails.
// The Private Integration token lives only in the Netlify environment variable HL_API_KEY.
const BASE = "https://services.leadconnectorhq.com";
export const LOCATION_ID = process.env.HL_LOCATION_ID || "2selqSBpjLxM9XBh7u0e";
export const FROM = "Stephen Swanton <stephen@stephenswanton.realtor>";

async function hl(method, path, body, version = "2021-07-28") {
  const key = process.env.HL_API_KEY;
  if (!key) throw new Error("HL_API_KEY is not set");
  const res = await fetch(BASE + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, Version: version, Accept: "application/json", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`HighLevel ${res.status} ${path}: ${data?.message || res.statusText}`);
  return data;
}

// Finds or creates the contact by email (and phone), then adds tags without removing existing ones.
export async function upsertContact({ firstName, lastName, email, phone, tags = [], newTags = [] }) {
  const body = { locationId: LOCATION_ID, firstName, lastName, email, source: "Website saved search" };
  if (phone) body.phone = phone;
  let d;
  try { d = await hl("POST", "/contacts/upsert", body); }
  catch (e) {
    // A phone already on another contact blocks the upsert; retry by email only.
    if (!phone) throw e;
    delete body.phone;
    d = await hl("POST", "/contacts/upsert", body);
  }
  const id = d.contact?.id;
  const add = d.new ? [...tags, ...newTags] : tags;
  if (id && add.length) await hl("POST", `/contacts/${id}/tags`, { tags: add });
  return { id, isNew: !!d.new };
}

export const addNote = (contactId, text) => hl("POST", `/contacts/${contactId}/notes`, { body: text });
// A follow-up task for Stephen on the contact, due at 9 AM St. Croix time on the next business day.
export function addTask(contactId, title, body) {
  const d = new Date(Date.now() - 4 * 3600e3);
  d.setUTCDate(d.getUTCDate() + 1);
  while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  const due = d.toISOString().slice(0, 10) + "T13:00:00Z";
  return hl("POST", `/contacts/${contactId}/tasks`, { title, body, dueDate: due, completed: false });
}
export const addTags = (contactId, tags) => hl("POST", `/contacts/${contactId}/tags`, { tags });

// True when the contact has opted out of email in HighLevel (DND), so alerts must stop.
export async function emailBlocked(contactId) {
  const d = await hl("GET", `/contacts/${contactId}`);
  const c = d.contact || {};
  return !!(c.dnd || c.dndSettings?.Email?.status === "active");
}

export function sendEmail({ contactId, subject, html }) {
  return hl("POST", "/conversations/messages", { type: "Email", contactId, subject, html, emailFrom: FROM }, "2021-04-15");
}
