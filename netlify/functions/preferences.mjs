// Email preferences: the "Choose what you hear from me" link in Stephen's email footer opens
// /preferences?c={{contact.id}}. A reader can stay on everything or pick the kinds of email they want.
// Choices are stored as HighLevel tags; campaigns send to contacts without "pref: limited",
// plus those with the matching "pref: ..." tag. Leaving the list entirely stays with HighLevel's own
// unsubscribe link, so this page never removes anyone.
import { getContact, addTags, removeTags, addNote } from "../lib/hl.mjs";

export const PREFS = {
  market: { tag: "pref: market reports", label: "Market reports for St. Croix and my area" },
  listings: { tag: "pref: new listings", label: "New listings and price changes" },
  owner: { tag: "pref: owner updates", label: "Owner updates and my home's value" },
  personal: { tag: "pref: personal notes", label: "Personal notes and community events, a few times a year" },
};
const LIMITED = "pref: limited";
const ALL_TAGS = [LIMITED, ...Object.values(PREFS).map((p) => p.tag)];
const ID_RE = /^[A-Za-z0-9]{15,40}$/;

const reply = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const BAD_LINK = "That link is not valid. Use the link at the bottom of any of my emails, or call or text me at (340) 277-4771.";
const mask = (e) => { const [u, d] = String(e || "").split("@"); return d ? `${u.slice(0, 1)}***@${d}` : ""; };

async function load(id) {
  let c;
  try { c = await getContact(id); } catch { return reply({ error: BAD_LINK }, 404); }
  if (!c.id) return reply({ error: BAD_LINK }, 404);
  const tags = (c.tags || []).map((t) => String(t).toLowerCase());
  const limited = tags.includes(LIMITED);
  return reply({
    ok: true,
    firstName: c.firstName || "",
    email: mask(c.email),
    mode: limited ? "some" : "all",
    prefs: limited ? Object.keys(PREFS).filter((k) => tags.includes(PREFS[k].tag)) : [],
    blocked: !!(c.dnd || c.dndSettings?.Email?.status === "active"),
  });
}

async function update(id, b) {
  const mode = b.mode === "some" ? "some" : "all";
  const picked = mode === "some" ? [...new Set((b.prefs || []).filter((k) => PREFS[k]))] : [];
  if (mode === "some" && !picked.length) return reply({ error: "Please pick at least one kind of email." }, 400);
  let c;
  try { c = await getContact(id); } catch { return reply({ error: BAD_LINK }, 404); }
  if (!c.id) return reply({ error: BAD_LINK }, 404);
  await removeTags(id, ALL_TAGS);
  if (mode === "some") await addTags(id, [LIMITED, ...picked.map((k) => PREFS[k].tag)]);
  const summary = mode === "all" ? "Everything" : picked.map((k) => PREFS[k].label).join("; ");
  await addNote(id, `Email preferences updated on stephenswanton.realtor: ${summary}`).catch((e) => console.error(e));
  return reply({ ok: true, mode, prefs: picked });
}

export default async (req) => {
  try {
    if (req.method === "GET") {
      const id = new URL(req.url).searchParams.get("c") || "";
      return ID_RE.test(id) ? await load(id) : reply({ error: BAD_LINK }, 400);
    }
    if (req.method === "POST") {
      let b;
      try { b = await req.json(); } catch { return reply({ error: "Bad request" }, 400); }
      return ID_RE.test(b.c || "") ? await update(b.c, b) : reply({ error: BAD_LINK }, 400);
    }
    return reply({ error: "Method not allowed" }, 405);
  } catch (e) {
    console.error(e);
    return reply({ error: "Something went wrong saving your choices. Please try again, or call or text me at (340) 277-4771." }, 500);
  }
};

export const config = { path: "/api/preferences" };
