// HighLevel (LeadConnector) API client for website leads and alert emails.
// The Private Integration token lives only in the Netlify environment variable HL_API_KEY.
const BASE = "https://services.leadconnectorhq.com";
export const LOCATION_ID = process.env.HL_LOCATION_ID || "2selqSBpjLxM9XBh7u0e";
export const STEPHEN_USER_ID = process.env.HL_USER_ID || "WvyjdK9gO4Tv5wSMuYxd"; // assigning the task sends Stephen HighLevel notifications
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

// Finds the contact by email, or creates it. An existing contact's name, source and type are never
// changed; it only gains tags. A new contact gets the extra newTags (e.g. "type: lead").
export async function upsertContact({ firstName, lastName, email, phone, tags = [], newTags = [] }) {
  const q = new URLSearchParams({ locationId: LOCATION_ID, email });
  const found = (await hl("GET", `/contacts/search/duplicate?${q}`)).contact;
  if (found?.id) {
    if (tags.length) await hl("POST", `/contacts/${found.id}/tags`, { tags });
    return { id: found.id, isNew: false };
  }
  const body = { locationId: LOCATION_ID, firstName, lastName, email, source: "Website saved search", tags: [...tags, ...newTags] };
  if (phone) body.phone = phone;
  let d;
  try { d = await hl("POST", "/contacts/", body); }
  catch (e) {
    // A phone already on another contact blocks creation; create by email only.
    if (!phone) throw e;
    delete body.phone;
    d = await hl("POST", "/contacts/", body);
  }
  return { id: d.contact?.id, isNew: true };
}

export const addNote = (contactId, text) => hl("POST", `/contacts/${contactId}/notes`, { body: text });
// A follow-up task for Stephen on the contact, due at 9 AM St. Croix time on the next business day.
export function addTask(contactId, title, body) {
  const d = new Date(Date.now() - 4 * 3600e3);
  d.setUTCDate(d.getUTCDate() + 1);
  while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  const due = d.toISOString().slice(0, 10) + "T13:00:00Z";
  return hl("POST", `/contacts/${contactId}/tasks`, { title, body, dueDate: due, completed: false, assignedTo: STEPHEN_USER_ID });
}
// Internal comment on the contact that @mentions Stephen, which pushes to the LeadConnector app and the HighLevel bell.
export function notifyStephen(contactId, text) {
  return hl("POST", "/conversations/messages", {
    type: "InternalComment", contactId,
    message: `@Stephen Swanton<userId>${STEPHEN_USER_ID}</userId> ${text}`,
    mentions: [STEPHEN_USER_ID],
  }, "2021-04-15");
}
export const addTags = (contactId, tags) => hl("POST", `/contacts/${contactId}/tags`, { tags });

// True when the contact has opted out of email in HighLevel (DND), so alerts must stop.
export async function emailBlocked(contactId) {
  const d = await hl("GET", `/contacts/${contactId}`);
  const c = d.contact || {};
  return !!(c.dnd || c.dndSettings?.Email?.status === "active");
}

// emailTo: the address the visitor typed, which may be one of the contact's additional emails.
export function sendEmail({ contactId, subject, html, emailTo }) {
  const body = { type: "Email", contactId, subject, html, emailFrom: FROM };
  if (emailTo) body.emailTo = emailTo;
  return hl("POST", "/conversations/messages", body, "2021-04-15");
}
export const getContact = async (contactId) => (await hl("GET", `/contacts/${contactId}`)).contact || {};
export const removeTags = (contactId, tags) => hl("DELETE", `/contacts/${contactId}/tags`, { tags });
