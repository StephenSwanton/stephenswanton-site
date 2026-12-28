(function () {
  const FALLBACK_DISCLAIMER = "IDX information is provided exclusively for consumers' personal, non-commercial use and may not be used for any purpose other than to identify prospective properties consumers may be interested in purchasing. Information is deemed reliable but is not guaranteed. Listing data provided by the St. Croix Board of REALTORS® Multiple Listing Service.";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n, rental) => n == null ? "" : "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 }) + (rental ? "/mo" : "");
  const facts = (l) => {
    const out = [];
    if (l.beds) out.push(l.beds + " bd");
    if (l.baths) out.push(+l.baths + " ba");
    if (l.sqft) out.push(Number(l.sqft).toLocaleString() + " sq ft");
    if (l.acres && (!l.beds || l.type === "C1")) out.push(+l.acres + " acres");
    if (!out.length && l.typeLabel) out.push(l.typeLabel);
    return out.join(" · ");
  };
  const fmtDate = (d) => d ? new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/St_Thomas" }) : "";

  function cardHTML(l) {
    const pending = /pending/i.test(l.status || "");
    return `<a class="card" href="/listing?id=${encodeURIComponent(l.key)}">
      <div class="ph">${l.photo ? `<img src="${esc(l.photo)}" alt="${esc(l.address)}" loading="lazy">` : ""}
        ${pending ? `<span class="badge pending">Pending</span>` : ""}
        ${l.mine ? `<span class="badge mine">Stephen's listing</span>` : ""}${l.rental && l.pets ? `<span class="badge pets">Pets considered</span>` : ""}</div>
      <div class="body">
        <div class="price">${money(l.price, l.rental)}</div>
        <div class="lfacts">${esc(facts(l))}${l.typeLabel && facts(l) !== l.typeLabel ? " · " + esc(l.typeLabel) : ""}</div>
        <div class="addr">${esc(l.address)}</div>
        <div class="courtesy">Listing courtesy of ${esc(l.office || "the listing brokerage")} · <span style="white-space:nowrap">MLS ${esc(l.mls)}</span></div>
      </div></a>`;
  }
  const skeletons = (n) => Array.from({ length: n }, () => `<div class="card skeleton"><div class="ph"></div><div class="body"><div class="price">&nbsp;</div></div></div>`).join("");

  function disclaimerHTML(data, updated) {
    return `${data.idxLogo ? `<img src="${esc(data.idxLogo)}" alt="MLS IDX logo">` : ""}
      <p>${data.disclaimer ? esc(data.disclaimer) + " " : ""}${esc(FALLBACK_DISCLAIMER)}</p>
      ${updated ? `<p>Listing information last updated ${esc(fmtDate(updated))}.</p>` : ""}`;
  }
  async function get(url) {
    const r = await fetch(url);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || "Listings are temporarily unavailable.");
    return j;
  }
  // Price steps sized to the St. Croix market: $25K steps to $300K, $50K steps to $1M, then larger jumps.
  const saleSteps = [];
  for (let v = 50000; v <= 300000; v += 25000) saleSteps.push(v);
  for (let v = 350000; v <= 1000000; v += 50000) saleSteps.push(v);
  saleSteps.push(1250000, 1500000, 2000000, 3000000, 5000000);
  const rentSteps = [1000, 1250, 1500, 1750, 2000, 2250, 2500, 3000, 3500, 4000, 5000, 6000, 8000];
  const AREA_LABEL = { "east-end": "East End", "north-shore": "North Shore", "mid-island": "Mid Island", "west-end": "West End", christiansted: "Christiansted area", frederiksted: "Frederiksted" };
  const TYPE_LABEL = { A1: "homes", B1: "condos", C1: "land", D1: "commercial property" };

  // A search for listings like this one: same area and type, a price band around it, and one bedroom fewer.
  // Opens the search page with those filters and the "Get new listings like this" form ready to fill in.
  function likeThis(l) {
    const p = new URLSearchParams();
    if (l.area) p.set("area", l.area);
    if (!l.rental && TYPE_LABEL[l.type]) p.set("type", l.type);
    const steps = l.rental ? rentSteps : saleSteps;
    if (l.price) {
      const lo = steps.filter((v) => v <= l.price * 0.75).pop(), hi = steps.find((v) => v >= l.price * 1.25);
      if (lo) p.set("min", lo);
      if (hi) p.set("max", hi);
    }
    if (l.beds >= 2 && ["A1", "B1"].includes(l.type) || l.rental && l.beds >= 2) p.set("beds", Math.min(5, l.beds - 1));
    p.set("like", l.addressHidden ? "" : l.address || "");
    const what = l.rental ? "long-term rentals" : TYPE_LABEL[l.type] || "listings";
    return { url: "/listings?" + p + (l.rental ? "#rentals" : ""), text: `New ${what}${l.area ? " in the " + AREA_LABEL[l.area] : " on St. Croix"} in a similar price range, emailed to you when they come on the market.` };
  }
  const latest = (list) => list.reduce((m, l) => (l.updated && (!m || l.updated > m) ? l.updated : m), null);

  // Featured strip (homepage and search page)
  async function featured(el, limit) {
    el.innerHTML = skeletons(Math.min(limit, 3));
    try {
      const d = await get("/api/listings?mode=featured");
      const list = d.results.slice(0, limit);
      // The first featured photo is usually the largest thing on screen, so it loads right away instead of lazily.
      el.innerHTML = list.length ? list.map(cardHTML).join("").replace('loading="lazy"', 'loading="eager" fetchpriority="high"') : `<div class="empty">New listings coming soon.</div>`;
      if (el.classList.contains("lrow")) scroller(el);
      const disc = document.querySelector("[data-featured-disclaimer]");
      if (disc) disc.innerHTML = disclaimerHTML(d, d.asOf || latest(list));
    } catch (e) { el.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }

  // Arrow buttons for a horizontal row of cards; they hide at either end.
  function scroller(row) {
    const wrap = row.parentElement;
    wrap.querySelectorAll(".lrow-nav").forEach((b) => b.remove());
    const mk = (cls, label, dir) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "lrow-nav " + cls; b.setAttribute("aria-label", label); b.innerHTML = dir < 0 ? "&#8249;" : "&#8250;";
      b.onclick = () => row.scrollBy({ left: dir * row.clientWidth * 0.9, behavior: "smooth" });
      wrap.appendChild(b); return b;
    };
    const prev = mk("prev", "Previous listings", -1), next = mk("next", "More listings", 1);
    const update = () => { prev.disabled = row.scrollLeft < 8; next.disabled = row.scrollLeft + row.clientWidth >= row.scrollWidth - 8; };
    row.addEventListener("scroll", update, { passive: true }); window.addEventListener("resize", update); update();
  }

  // Keyword suggestions: estates and condo complexes with listings on the market right now.
  let placesP;
  const places = () => (placesP ||= fetch("/api/places").then((r) => r.json()).then((j) => (j.places || []).map((p) => ({ ...p, key: norm(p.n), flat: norm(p.n).replace(/ /g, "") }))).catch(() => { placesP = null; return []; }));
  const norm = (s) => String(s || "").toLowerCase().replace(/[’']/g, "").replace(/\bsaint\b/g, "st").replace(/^estate\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();
  const KIND = { c: "Condo complex", e: "Estate", ce: "Estate and complex, all listings" };
  const ORDER = { c: 0, e: 1, ce: 2 };
  function lev(a, b) {
    const m = a.length, n = b.length; if (!m || !n) return m || n;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  // Closeness of a typed word to the start of a name or any word in it, allowing a typo or two.
  function fuzzy(q, p) {
    if (q.length < 3) return 0;
    let best = 0;
    for (const w of [p.key, ...p.key.split(" ").map((_, i, a) => a.slice(i).join(" "))]) {
      for (let L = q.length - 1; L <= q.length + 1; L++) {
        const r = 1 - lev(q, w.slice(0, L)) / q.length;
        if (r > best) best = r;
      }
    }
    const allow = q.length >= 7 ? 0.7 : q.length >= 4 ? 0.74 : 0.99;
    return best >= allow ? best : 0;
  }
  function rank(list, raw) {
    const q = norm(raw), flat = q.replace(/ /g, "");
    if (!q || /^\d{2}-\d/.test(raw.trim())) return [];
    const scored = [];
    for (const p of list) {
      let s = 0;
      if (p.key === q) s = 100;
      else if (p.key.startsWith(q)) s = 90;
      else if ((" " + p.key).includes(" " + q)) s = 80;
      else if (q.length >= 3 && p.key.includes(q)) s = 70;
      else if (flat.length >= 3 && p.flat.includes(flat)) s = 65;
      else { const f = fuzzy(q, p); if (f) s = 40 + f * 20; }
      if (s) scored.push([s, p]);
    }
    return scored.sort((a, b) => b[0] - a[0] || (a[1].key === b[1].key ? ORDER[a[1].k] - ORDER[b[1].k] : b[1].count - a[1].count || a[1].n.length - b[1].n.length)).map((x) => x[1]);
  }
  function closest(list, raw) {
    const q = norm(raw);
    if (q.length < 3) return [];
    return list.map((p) => [Math.max(fuzzy(q, p), 1 - lev(q, p.key) / Math.max(q.length, p.key.length)), p])
      .filter((x) => x[0] >= 0.6).sort((a, b) => b[0] - a[0] || ORDER[b[1].k] - ORDER[a[1].k])
      .filter((x, i, a) => a.findIndex((y) => y[1].key === x[1].key) === i).slice(0, 3).map((x) => x[1]);
  }
  function suggest(input, kind, pick, skip) {
    const ul = document.getElementById("kw-list");
    if (!ul) return;
    let items = [], active = -1;
    const hl = (name, q) => {
      const i = name.toLowerCase().indexOf(q.toLowerCase());
      return i < 0 || !q ? esc(name) : esc(name.slice(0, i)) + "<mark>" + esc(name.slice(i, i + q.length)) + "</mark>" + esc(name.slice(i + q.length));
    };
    const close = () => { ul.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1; };
    const show = () => {
      ul.innerHTML = items.map((p, i) => `<li role="option" id="kw-${i}" aria-selected="${i === active}" data-i="${i}"><span>${hl(p.n, input.value.trim())}</span><small>${p.t ? esc(String(p.t === 1 ? "Town" : p.t)) : KIND[p.k] || ""}</small></li>`).join("");
      ul.hidden = !items.length; input.setAttribute("aria-expanded", String(!!items.length));
      if (active >= 0) { input.setAttribute("aria-activedescendant", "kw-" + active); ul.children[active]?.scrollIntoView({ block: "nearest" }); }
    };
    const choose = (i) => { const p = items[i]; if (!p) return; close(); pick(p); };
    let n = 0;
    const update = async () => {
      const mine = ++n, v = input.value;
      const list = await places();
      if (mine !== n) return;
      const same = list.filter((p) => p.key === norm(v)), exact = same.find((p) => p.k === "ce") || same[0];
      kind.value = exact ? exact.k : "";
      items = rank(list, v).filter((p) => !(skip && skip(p))).slice(0, 8); active = -1;
      if (document.activeElement === input) show();
    };
    input.addEventListener("input", update);
    input.addEventListener("focus", () => { places(); if (input.value.trim() && !kind.value) update(); });
    input.addEventListener("keydown", (e) => {
      if (ul.hidden) { if (e.key === "ArrowDown" && input.value.trim()) update(); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); active = (active + 1) % items.length; show(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); active = active <= 0 ? items.length - 1 : active - 1; show(); }
      else if (e.key === "Enter") { if (active >= 0) { e.preventDefault(); choose(active); } else close(); }
      else if (e.key === "Escape") { e.preventDefault(); close(); }
    });
    ul.addEventListener("mousedown", (e) => { const li = e.target.closest("li"); if (li) { e.preventDefault(); choose(+li.dataset.i); } });
    input.addEventListener("blur", () => setTimeout(close, 120));
  }

  // Search page
  function search() {
    const grid = document.getElementById("results"), count = document.getElementById("count"), more = document.getElementById("more");
    const form = document.getElementById("filters"), disc = document.getElementById("disclaimer");
    const tabs = document.querySelectorAll(".tabs button");
    let mode = location.hash === "#rentals" ? "rent" : "sale", page = 1, all = [];
    const params = () => {
      const p = new URLSearchParams({ mode, page });
      for (const [k, v] of new FormData(form)) if (v && !(mode === "rent" && k === "type") && !(mode === "sale" && k === "pets")) p.set(k, v);
      return p;
    };
    const fmt = (v) => v >= 1000000 ? "$" + (v / 1000000).toLocaleString("en-US", { maximumFractionDigits: 2 }) + "M" : "$" + (v >= 10000 ? v / 1000 + "K" : v.toLocaleString("en-US"));
    const fillPrices = () => {
      const steps = mode === "rent" ? rentSteps : saleSteps;
      for (const [name, blank] of [["min", "No min"], ["max", "No max"]]) {
        const sel = form.querySelector(`[name=${name}]`), keep = sel.value;
        sel.innerHTML = `<option value="">${blank}</option>` + steps.map((v) => `<option value="${v}">${fmt(v)}${mode === "rent" ? "/mo" : ""}</option>`).join("");
        sel.value = steps.includes(+keep) ? keep : "";
      }
    };
    // Restore filters from the page address so a search can be shared or bookmarked.
    const restore = () => {
      const q = new URLSearchParams(location.search);
      for (const el of form.elements) if (el.name && q.has(el.name)) { if (el.type === "checkbox") el.checked = q.get(el.name) === el.value; else el.value = q.get(el.name); }
    };
    const remember = () => {
      const p = new URLSearchParams();
      for (const [k, v] of new FormData(form)) if (v && !(k === "sort" && v === "newest") && !(mode === "rent" && k === "type") && !(mode === "sale" && k === "pets")) p.set(k, v);
      const qs = p.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (mode === "rent" ? "#rentals" : ""));
    };
    const syncUI = () => {
      fillPrices();
      tabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === mode)));
      typeAdd.closest("label").hidden = mode === "rent";
      form.querySelector(".pets").hidden = mode !== "rent";
      form.querySelector("[name=beds]").closest("label").hidden = false;
      document.getElementById("featured-block").hidden = mode === "rent";
    };
    let seq = 0;
    async function load(reset) {
      const mine = ++seq;
      if (reset) { page = 1; all = []; grid.innerHTML = skeletons(6); more.hidden = true; }
      try {
        const d = await get("/api/listings?" + params());
        if (mine !== seq) return;
        all = all.concat(d.results);
        grid.innerHTML = all.length ? all.map(cardHTML).join("") : await emptyHTML();
        count.textContent = d.total ? `${d.total.toLocaleString()} ${mode === "rent" ? "rentals" : "properties"} on St. Croix` : "";
        more.hidden = page >= d.pages;
        disc.innerHTML = disclaimerHTML(d, d.asOf || latest(all));
      } catch (e) { grid.innerHTML = `<div class="empty">${esc(e.message)}</div>`; count.textContent = ""; }
    }
    tabs.forEach((b) => b.addEventListener("click", () => { mode = b.dataset.mode; syncUI(); sync(); remember(); load(true); }));
    // Keyword box: free text, or up to MAX_PLACES estates and complexes picked from the suggestions.
    // Picked places show as removable chips and travel in the hidden q field joined with "|".
    const text = document.getElementById("kw-text"), chipsEl = document.getElementById("kw-chips");
    const kw = form.querySelector("[name=q]"), qk = form.querySelector("[name=qk]");
    const MAX_PLACES = 10, textKind = { value: "" };
    let chips = [], typing;
    // Areas and property types: each pick from the two lists becomes a chip in the search box and travels
    // in the hidden area/type fields, comma separated. Picks of the same kind combine as either/or.
    const areaAdd = document.getElementById("area-add"), typeAdd = document.getElementById("type-add");
    const areaIn = form.querySelector("[name=area]"), typeIn = form.querySelector("[name=type]");
    const LABELS = { area: {}, type: { AC: "Homes and land" } };
    for (const o of areaAdd.options) if (o.value) LABELS.area[o.value] = o.text;
    for (const o of typeAdd.options) if (o.value) LABELS.type[o.value] = o.text;
    let picks = []; // [{ kind: "area" | "type", v }]
    const pickList = (kind) => picks.filter((x) => x.kind === kind).map((x) => x.v);
    const addPick = (kind, v) => {
      if (!v || !LABELS[kind][v] || picks.some((x) => x.kind === kind && x.v === v)) return;
      if (kind === "area" && pickList("area").length >= 6) return;
      picks.push({ kind, v });
    };
    const union = (ks) => { const all = ks.join(""); return (all.includes("c") ? "c" : "") + (all.includes("e") ? "e" : ""); };
    const sync = () => {
      if (chips.length) { kw.value = chips.map((c) => c.n).join("|"); qk.value = union(chips.map((c) => c.k)); }
      else { kw.value = text.value.trim(); qk.value = textKind.value; }
      areaIn.value = pickList("area").join(",");
      typeIn.value = pickList("type").join(",");
      // Property types do not apply to rentals, so their chips step aside on the rentals tab (and come back on For sale).
      const shown = picks.map((x, i) => ({ ...x, i })).filter((x) => !(mode === "rent" && x.kind === "type"));
      chipsEl.innerHTML = shown.map((x) => `<span class="kw-chip" data-kind="${x.kind}">${esc(LABELS[x.kind][x.v])}<button type="button" data-p="${x.i}" aria-label="Remove ${x.kind === "area" ? "area" : "property type"} ${esc(LABELS[x.kind][x.v])}">&times;</button></span>`).join("")
        + chips.map((c, i) => `<span class="kw-chip">${esc(c.n)}<button type="button" data-i="${i}" aria-label="Remove ${esc(c.n)}">&times;</button></span>`).join("");
      for (const [sel, kind] of [[areaAdd, "area"], [typeAdd, "type"]]) for (const o of sel.options) if (o.value) o.disabled = pickList(kind).includes(o.value);
      text.disabled = chips.length >= MAX_PLACES;
      text.placeholder = !chips.length && !shown.length ? "Address, estate, complex or MLS #" : text.disabled ? "Up to 10 places" : chips.length ? "Add another place" : "Add an address, estate or complex";
    };
    const refresh = () => { clearTimeout(typing); sync(); remember(); load(true); };
    form.addEventListener("change", (e) => {
      if (e.target === text) return;
      if (e.target === areaAdd || e.target === typeAdd) {
        addPick(e.target === areaAdd ? "area" : "type", e.target.value);
        e.target.value = "";
        refresh(); return;
      }
      remember(); load(true);
    });
    text.addEventListener("input", () => {
      if (chips.length) return; // with places picked, typing only looks for another place to add
      clearTimeout(typing); typing = setTimeout(refresh, 450);
    });
    text.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !text.value) {
        if (chips.length) { chips.pop(); refresh(); }
        else { const last = picks.map((x, i) => i).filter((i) => !(mode === "rent" && picks[i].kind === "type")).pop(); if (last != null) { picks.splice(last, 1); refresh(); } }
      }
    });
    text.addEventListener("blur", () => setTimeout(() => { if (chips.length && document.activeElement !== text) text.value = ""; }, 150));
    chipsEl.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-i], button[data-p]");
      if (!b) return;
      if (b.dataset.p != null) picks.splice(+b.dataset.p, 1); else chips.splice(+b.dataset.i, 1);
      refresh(); text.focus();
    });
    const pick = (p) => {
      if (chips.length >= MAX_PLACES) return;
      if (!chips.some((c) => c.n === p.n)) chips.push({ n: p.n, k: p.k });
      text.value = ""; textKind.value = ""; refresh(); text.focus();
    };
    suggest(text, textKind, pick, (p) => chips.some((c) => c.n === p.n));
    // No matches: offer the closest estate or complex names instead of a dead end.
    let nearby = [];
    grid.addEventListener("click", (e) => { const b = e.target.closest(".dym button"); if (b && nearby[+b.dataset.i]) pick(nearby[+b.dataset.i]); });
    async function emptyHTML() {
      const q = kw.value.trim();
      const base = `No St. Croix listings match that search. Try a shorter keyword, a different area or a wider price range, or call Stephen at <a href="tel:+13402774771">(340) 277-4771</a>.`;
      if (!q || qk.value) return `<div class="empty">${base}</div>`;
      const near = closest(await places(), q);
      if (!near.length) return `<div class="empty">${base}</div>`;
      nearby = near;
      return `<div class="empty">Nothing on the market matches "${esc(q)}" right now.<div class="dym">Did you mean ${near.map((p, i) => `<button type="button" data-i="${i}">${esc(p.n)}</button>`).join("")}</div><p style="margin-top:14px">Or call Stephen at <a href="tel:+13402774771">(340) 277-4771</a>.</p></div>`;
    }
    more.querySelector("button").addEventListener("click", () => { page++; load(false); });
    window.addEventListener("hashchange", () => { mode = location.hash === "#rentals" ? "rent" : "sale"; syncUI(); sync(); load(true); });
    syncUI(); restore();
    for (const v of areaIn.value.split(",")) addPick("area", v.trim());
    for (const v of typeIn.value.split(",")) addPick("type", v.trim());
    if (kw.value && qk.value) chips = kw.value.split("|").map((n) => n.trim()).filter(Boolean).slice(0, MAX_PLACES).map((n) => ({ n, k: qk.value }));
    else { text.value = kw.value; textKind.value = ""; }
    sync(); load(true);
    saveDialog(() => ({ mode, form }));
    // Arriving from a listing's "Get listings like this" link: the filters are already set to match it and
    // the alert form opens. The note behind it explains how to adjust the search after "Change search".
    const q = new URLSearchParams(location.search);
    if (q.has("like")) {
      const name = q.get("like").trim().slice(0, 80);
      remember();
      form.insertAdjacentHTML("beforebegin", `<div class="like-note" role="status"><strong>Here is a search for listings like ${name ? esc(name) : "the one you were viewing"}.</strong> Change any filter below, then click <em>Get new listings like this</em> to start your email alerts.</div>`);
      document.getElementById("save-open")?.click();
    }
  }

  // "Get new listings like this": saves the current search and emails new matches.
  const FREQ_TEXT = { asap: "as soon as a new listing matches", daily: "each morning when there is something new", weekly: "every Friday morning when there is something new" };
  function summary(mode, form) {
    const pick = (n) => { const el = form.querySelector(`[name=${n}]`); return el && el.value ? el.options[el.selectedIndex].text : ""; };
    const labels = (sel, v) => String(v || "").split(",").filter(Boolean).map((x) => [...sel.options].find((o) => o.value === x)?.text || (x === "AC" ? "Homes and land" : "")).filter(Boolean).join(" or ");
    const area = labels(document.getElementById("area-add"), form.querySelector("[name=area]").value);
    const type = labels(document.getElementById("type-add"), form.querySelector("[name=type]").value);
    const pets = mode === "rent" && form.querySelector("[name=pets]")?.checked;
    const parts = [area || "All of St. Croix", mode === "rent" ? (pets ? "Long-term rentals, pets considered" : "Long-term rentals") : type || "All property types"];
    if (form.querySelector("[name=waterfront]")?.checked) parts.push("Waterfront");
    const min = pick("min"), max = pick("max");
    if (min && max) parts.push(`${min} to ${max}`); else if (min) parts.push(`${min} and up`); else if (max) parts.push(`Up to ${max}`);
    if (pick("beds")) parts.push(`${pick("beds")} beds`);
    if (pick("baths")) parts.push(`${pick("baths")} baths`);
    const q = form.querySelector("[name=q]").value.trim(), qk = form.querySelector("[name=qk]").value;
    if (q) parts.push(qk ? q.split("|").filter(Boolean).join(" and ") : `"${q}"`);
    return parts.join(" · ");
  }
  function saveDialog(current) {
    const dlg = document.getElementById("save-dlg"), open = document.getElementById("save-open");
    if (!dlg || !open) return;
    const f = document.getElementById("save-form"), err = document.getElementById("save-err");
    const stepForm = f.querySelector(".step-form"), stepDone = f.querySelector(".step-done"), submit = f.querySelector("[type=submit]");
    let opened = 0;
    const store = { get() { try { return JSON.parse(localStorage.getItem("ss-contact") || "{}"); } catch { return {}; } }, set(v) { try { localStorage.setItem("ss-contact", JSON.stringify(v)); } catch {} } };
    open.addEventListener("click", () => {
      const { mode, form } = current();
      document.getElementById("save-crit").textContent = summary(mode, form);
      const saved = store.get();
      for (const k of ["firstName", "lastName", "email", "phone"]) if (saved[k] && !f.elements[k].value) f.elements[k].value = saved[k];
      stepForm.hidden = false; stepDone.hidden = true; err.hidden = true; opened = Date.now();
      open.classList.remove("pulse");
      dlg.showModal();
    });
    dlg.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => dlg.close()));
    document.getElementById("save-edit")?.addEventListener("click", () => {
      dlg.close();
      const flt = document.getElementById("filters"), note = document.querySelector(".like-note");
      (note || flt).scrollIntoView({ block: "start", behavior: "smooth" });
      flt.querySelector("select")?.focus({ preventScroll: true });
      open.classList.add("pulse");
    });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const { mode, form } = current();
      const v = Object.fromEntries(new FormData(f));
      const fail = (m) => { err.textContent = m; err.hidden = false; };
      if (!v.firstName?.trim()) return fail("Please add your first name.");
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.email || "")) return fail("Please check your email address.");
      if (!v.consent) return fail("Please check the box so Stephen can email you listing alerts.");
      const criteria = { mode };
      for (const [k, val] of new FormData(form)) if (val && k !== "sort") criteria[k] = val;
      submit.disabled = true; submit.textContent = "Saving…"; err.hidden = true;
      try {
        const r = await fetch("/api/saved-search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", ...v, consent: !!v.consent, criteria, elapsed: Date.now() - opened }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.error) throw new Error(j.error || "Something went wrong. Please try again.");
        store.set({ firstName: v.firstName, lastName: v.lastName, email: v.email, phone: v.phone });
        document.getElementById("save-when").textContent = FREQ_TEXT[v.freq] || FREQ_TEXT.asap;
        stepForm.hidden = true; stepDone.hidden = false;
        window.gtag?.("event", "generate_lead", { lead_type: "saved_search" });
      } catch (ex) { fail(ex.message); }
      finally { submit.disabled = false; submit.textContent = "Save search"; }
    });
  }

  // Manage page (/alerts?e=...&t=...), linked from every alert email.
  async function manage() {
    const root = document.getElementById("alerts");
    const q = new URLSearchParams(window.SS_ALERT_QS || location.search);
    const e = q.get("e"), t = q.get("t");
    const LABEL = { asap: "As soon as listed", daily: "Daily", weekly: "Weekly (Fridays)" };
    if (!e || !t) { root.innerHTML = `<div class="empty">Open this page from the "Manage your searches" link in any listing alert email. Need help? Call or text Stephen at <a href="tel:+13402774771">(340) 277-4771</a>.</div>`; return; }
    const call = async (body) => {
      const r = await fetch("/api/saved-search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ e, t, ...body }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(j.error || "Something went wrong. Please try again.");
      return j;
    };
    let notice = "";
    const draw = (d) => {
      const focus = q.get("stop") || q.get("freq");
      root.innerHTML = `${notice ? `<div class="notice" role="status">${esc(notice)}</div>` : ""}
        <p class="sub">Alerts for <b>${esc(d.email)}</b></p>
        ${d.searches.length ? d.searches.map((s) => `<div class="alert-card${s.id === focus ? " focus" : ""}" data-id="${esc(s.id)}">
          <div class="what"><div class="crit">${esc(s.summary)}</div><a href="${esc(s.link)}">See matching listings</a></div>
          <label>How often<select data-act="freq">${Object.entries(LABEL).map(([k, v]) => `<option value="${k}"${k === s.freq ? " selected" : ""}>${v}</option>`).join("")}</select></label>
          <button class="btn btn-outline" type="button" data-act="stop">${s.id === q.get("stop") ? "Stop this alert" : "Stop"}</button>
        </div>`).join("") : `<div class="empty">You have no active listing alerts. <a href="/listings">Start a new search</a> and tap "Get new listings like this" to set one up.</div>`}
        ${d.searches.length > 1 ? `<p style="margin-top:18px"><button class="linkish" type="button" data-act="all">Stop all listing alerts</button></p>` : ""}
        <p class="sub" style="margin-top:28px">Want a search changed in a way you can't do here? Call or text Stephen at <a href="tel:+13402774771">(340) 277-4771</a>.</p>`;
      root.querySelectorAll("[data-act=freq]").forEach((sel) => sel.addEventListener("change", async () => {
        const id = sel.closest(".alert-card").dataset.id;
        try { notice = `Updated. You'll get this alert ${LABEL[sel.value].toLowerCase()}.`; draw(await call({ action: "update", id, freq: sel.value })); } catch (ex) { alertErr(ex); }
      }));
      root.querySelectorAll("[data-act=stop]").forEach((b) => b.addEventListener("click", async () => {
        const id = b.closest(".alert-card").dataset.id;
        try { notice = "That alert is stopped. You won't get emails for it anymore."; draw(await call({ action: "delete", id })); } catch (ex) { alertErr(ex); }
      }));
      const all = root.querySelector("[data-act=all]");
      if (all) all.addEventListener("click", async () => { try { notice = "All listing alerts are stopped."; draw(await call({ action: "delete-all" })); } catch (ex) { alertErr(ex); } });
      const f = root.querySelector(".alert-card.focus");
      if (f) f.scrollIntoView({ block: "center" });
    };
    const alertErr = (ex) => { notice = ex.message; root.querySelector(".notice")?.remove(); root.insertAdjacentHTML("afterbegin", `<div class="notice err" role="alert">${esc(ex.message)}</div>`); };
    try { draw(await call({ action: "list" })); }
    catch (ex) { root.innerHTML = `<div class="empty">${esc(ex.message)}</div>`; }
  }

  // Detail page
  // Plain-English notes, only for file names that leave no doubt about what the file is.
  const DOC_NOTES = [[/\btopo/i, "Shows the land's elevation"], [/map\s*geo/i, "Parcel map"], [/\bflood\b/i, "Shows the flood zone"], [/\bccr\b|\bccr'?s\b|\bc\s*&\s*r'?s\b/i, "Covenants and restrictions"], [/as[\s-]?built/i, "Shows what was built and where it sits on the lot"]];
  function documentsHTML(l) {
    if (!Array.isArray(l.documents)) return "";
    const ask = `mailto:Stephen@ColdwellBankerVI.com?subject=${encodeURIComponent(l.addressHidden ? `Documents: MLS ${l.mls}` : `Documents: ${l.address} (MLS ${l.mls})`)}`;
    if (!l.documents.length) {
      if (l.rental) return "";
      const want = { B1: "the condo bylaws or rules", C1: "a survey or the covenants" }[l.type] || "a survey or floor plan";
      return `<section class="docs none"><h2>Documents</h2><p>${l.documentsOnRequest ? `Documents are available by request. <a href="${esc(ask)}">Ask Stephen</a>.` : `None are posted for this listing. Looking for ${want}? <a href="${esc(ask)}">Ask Stephen</a> and he'll find out what's available.`}</p></section>`;
    }
    return `<section class="docs"><h2>Documents</h2>
      <ul>${l.documents.map((d) => { const note = (DOC_NOTES.find(([re]) => re.test(d.name)) || [])[1]; return `<li><a href="${esc(d.url)}" target="_blank" rel="noopener" data-doc="${esc(d.name)}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2.5h6.5L15.5 6.5v11H5zM11.5 2.5v4h4M7.5 10.5h5.5M7.5 13.5h5.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/></svg><span><b>${esc(d.name)}</b>${note ? `<small>${note}</small>` : ""}</span><span class="vh">(opens in a new tab)</span></a></li>`; }).join("")}</ul>
      <p>${l.documentsOnRequest ? "More are available by request. " : ""}Not sure what these mean for you? <a href="${esc(ask)}">Ask Stephen</a>.</p>
      <p class="fine">Provided by the listing office. Confirm that surveys, flood zones and rules are current before relying on them.</p></section>`;
  }

  async function detail() {
    const root = document.getElementById("listing");
    const id = new URLSearchParams(location.search).get("id");
    try {
      const l = await get("/api/listing?id=" + encodeURIComponent(id || ""));
      document.title = `${l.addressHidden ? "MLS " + l.mls : l.address} | Stephen Swanton, St. Croix Real Estate`;
      const pending = /pending/i.test(l.status || "");
      const spec = [
        ["Price", money(l.price, l.rental)], ["Bedrooms", l.beds], ["Bathrooms", l.baths && +l.baths],
        ["Living area", l.sqft && Number(l.sqft).toLocaleString() + " sq ft"], ["Lot", l.acres && +l.acres + " acres"],
        ["Type", l.typeLabel], ["Pets considered", l.rental && l.pets != null && (l.pets ? "Yes" + (l.petTypes ? ` (${l.petTypes})` : "") : "No")],
        ["Year built", l.yearBuilt], ["Status", l.status], ["MLS #", l.mls],
      ].filter(([, v]) => v);
      const subject = encodeURIComponent(l.addressHidden ? `Inquiry: MLS ${l.mls}` : `Inquiry: ${l.address} (MLS ${l.mls})`);
      const like = likeThis(l);
      // Stephen's own listings play their YouTube video in the gallery. Other brokers' listings keep the plain link.
      const ytId = (u) => (/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/.exec(u) || [])[1];
      const video = l.mine ? l.tours.map(ytId).find(Boolean) : "";
      const tour = video ? l.tours.find((u) => !ytId(u)) : l.tours[0];
      root.innerHTML = `
        <div class="gallery">
          <div class="main">${l.photos[0] ? `<img id="gimg" src="${esc(l.photos[0].src)}" alt="${esc(l.address)}">` : ""}
            ${l.photos.length > 1 ? `<button class="nav prev" aria-label="Previous photo">&#8249;</button><button class="nav next" aria-label="Next photo">&#8250;</button><span class="pos" id="gpos">1 / ${l.photos.length}</span>` : ""}
            ${pending ? `<span class="badge pending">Pending</span>` : ""}${l.mine ? `<span class="badge mine">Stephen's listing</span>` : ""}
            ${video ? `<button class="play" id="gplay" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>Watch the video</button>` : ""}</div>
          ${l.photos.length > 1 ? `<div class="thumbs">${l.photos.map((p, i) => `<button data-i="${i}" ${i ? "" : 'aria-current="true"'} aria-label="Photo ${i + 1}"><img src="${esc(p.thumb || p.src)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
        </div>
        <div class="detail">
          <div>
            <div class="eyebrow">${esc(l.typeLabel || "")}${l.subdivision ? " · " + esc(l.subdivision) : ""}</div>
            <h1>${esc(l.address)}</h1>${l.addressHidden ? `<p>The listing agent keeps this address off public websites. <a href="mailto:Stephen@ColdwellBankerVI.com?subject=${subject}">Ask Stephen</a>.</p>` : ""}
            <div class="price">${money(l.price, l.rental)}</div>
            <div class="spec">${spec.map(([k, v]) => `<div>${esc(k)}<strong>${esc(v)}</strong></div>`).join("")}</div>
            ${l.remarks ? `<h2 style="font-size:1.3rem;color:var(--cb-blue);margin-bottom:8px">About this property</h2><p class="remarks">${esc(l.remarks)}</p>` : ""}
            ${tour ? `<p style="margin-top:16px"><a href="${esc(tour)}" target="_blank" rel="noopener">View virtual tour</a></p>` : ""}
            ${documentsHTML(l)}
            <p class="courtesy" style="margin-top:22px;font-size:.85rem">Listing courtesy of ${esc(l.office || "the listing brokerage")}.</p>
          </div>
          <aside><div class="ask">
            <h3>${l.mine ? "Ask Stephen about his listing" : "Interested in this property?"}</h3>
            <p>Stephen can answer questions, pull the full disclosure package and set up a showing.</p>
            <a class="btn btn-primary" href="tel:+13402774771">Call or text (340) 277-4771</a>
            <a class="btn btn-outline" href="mailto:Stephen@ColdwellBankerVI.com?subject=${subject}">Email Stephen</a>
            <a class="btn btn-outline" href="/buy">Start a buyer inquiry</a>
            <div class="like">
              <h3>Get listings like this</h3>
              <p>${esc(like.text)}</p>
              <a class="btn btn-primary" href="${esc(like.url)}">Get new listings like this</a>
            </div>
          </div></aside>
        </div>
        <div class="disclaimer">${disclaimerHTML(l, l.updated)}</div>`;
      root.querySelectorAll("[data-doc]").forEach((a) => a.addEventListener("click", () => window.gtag?.("event", "document_open", { document_name: a.dataset.doc, mls: l.mls })));
      const main = root.querySelector(".gallery .main");
      const stopVideo = () => { main.querySelector("iframe")?.remove(); main.classList.remove("playing"); };
      const play = document.getElementById("gplay");
      if (play) play.onclick = () => {
        const f = document.createElement("iframe");
        f.src = `https://www.youtube-nocookie.com/embed/${video}?autoplay=1&rel=0&playsinline=1`;
        f.title = `Video of ${l.address}`;
        f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        f.allowFullscreen = true;
        f.referrerPolicy = "strict-origin-when-cross-origin";
        main.append(f);
        main.classList.add("playing");
        f.focus();
      };
      if (l.photos.length > 1) {
        let i = 0;
        const img = document.getElementById("gimg"), pos = document.getElementById("gpos"), thumbs = root.querySelectorAll(".thumbs button");
        const show = (n) => { stopVideo(); i = (n + l.photos.length) % l.photos.length; img.src = l.photos[i].src; pos.textContent = `${i + 1} / ${l.photos.length}`; thumbs.forEach((t, k) => t.setAttribute("aria-current", String(k === i))); thumbs[i].scrollIntoView({ block: "nearest", inline: "nearest" }); if (play) play.hidden = i !== 0; };
        root.querySelector(".prev").onclick = () => show(i - 1);
        root.querySelector(".next").onclick = () => show(i + 1);
        thumbs.forEach((t) => (t.onclick = () => show(+t.dataset.i)));
        document.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(i - 1); if (e.key === "ArrowRight") show(i + 1); });
      }
    } catch (e) {
      root.innerHTML = `<div class="empty">This listing is no longer available. <a href="/listings">Search current St. Croix listings</a>.</div>`;
    }
  }

  window.SSListings = { featured, search, detail, manage };
})();
