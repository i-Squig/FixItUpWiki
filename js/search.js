// public/js/calc.js
var fold = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// src/html.js
var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var Safe = class {
  constructor(s) {
    this.s = s;
  }
  toString() {
    return this.s;
  }
};
var raw = (s) => new Safe(s);
var put = (v) => v == null || v === false ? "" : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(put).join("") : esc(v);
var html = (t, ...v) => new Safe(t.reduce((a, s, i) => a + s + (i < v.length ? put(v[i]) : ""), ""));
var MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
var picture = (u) => /^\/img\/[\w./-]+$/.test(u || "") && !u.includes("..") ? u : "";

// public/js/schema.js
var STATUS = { junkyard: "Junkyard", auction: "Auctions", gold: "Gold", spin: "Lucky Spin", event: "Event", robux: "Robux", staff: "Staff only", offsale: "Offsale", unknown: "Not known yet" };
var T = (key, label, x) => ({ key, label, type: "text", ...x });
var N = (key, label, x) => ({ key, label, type: "num", ...x });
var slider = [["power", "Power limit"], ["boost", "Boost"], ["ignition", "Ignition"], ["fuel", "Fuel mix"], ["valve", "Valve timing"], ["speed", "Speed limit"]];
var SCHEMA = {
  car: { name: "car", sections: [
    { id: "stats", label: "Basics", fields: [T("real", "Real car"), { key: "image", label: "Picture", type: "image" }, { key: "status", label: "Where you get it", type: "select", options: STATUS }, T("price", "Price as shown", { hint: "For example \u20AC9,000-\u20AC20,000 or 120 Gold" }), N("priceMin", "Lowest price (\u20AC)"), N("priceMax", "Highest price (\u20AC)"), T("was", "Used to cost or come from"), N("spawnOdds", "Spawn chance: 1 in"), T("spawnWas", "Old spawn chance"), N("profit", "Profit multiplier", { hint: "For example 1.3" }), N("topKmh", "Top speed (km/h)"), N("topMph", "Top speed (mph)"), T("country", "Country"), T("body", "Body type"), { key: "isNew", label: "Show as new", type: "bool" }] },
    { id: "value", label: "Trade value", object: "value", fields: [N("amount", "Value (\u20AC)"), T("change", "Change", { hint: "For example +1.2M" }), { key: "trend", label: "Direction", type: "select", options: { "": "Not sure", rising: "Rising", equal: "Steady", falling: "Falling" } }] },
    { id: "tunes", label: "Tunes", fields: [{ key: "tunes", label: "Tunes", one: "tune", type: "list", fields: [T("engine", "Engine"), ...slider.map(([k, l]) => N(k, l)), N("hp", "Power (hp)"), N("torque", "Torque (lb-ft)"), T("author", "Tune by")] }] },
    { id: "fits", label: "Fitment", fields: [{ key: "fits", label: "Fitments", one: "fitment", type: "list", fields: [T("style", "Style", { hint: "OEM+ or Slammed" }), T("rim", "Rim"), { key: "image", label: "Picture", type: "image" }, N("fw", "Front width"), N("ft", "Front tire"), N("fd", "Front rim size"), N("rw", "Rear width"), N("rt", "Rear tire"), N("rd", "Rear rim size")] }] },
    { id: "mods", label: "Body mods", fields: [{ key: "mods", label: "Body mods", one: "body mod", type: "list", fields: [T("name", "Part"), N("price", "Price (\u20AC)")] }] },
    { id: "about", label: "About", fields: [{ key: "about", label: "Text", type: "long" }, { key: "gallery", label: "More pictures", one: "picture", type: "list", fields: [{ key: "image", label: "Picture", type: "image" }, T("caption", "Caption")] }] }
  ] },
  page: { name: "guide", fields: [T("group", "Group", { hint: "Shops, Money and storage, or a new one" }), { key: "image", label: "Main picture", type: "image" }, { key: "body", label: "Text", type: "long" }] },
  update: { name: "update", ownDate: true, fields: [T("date", "Release date", { input: "date" }), N("order", "Order on the same day", { hint: "Higher goes first" }), T("summary", "Summary"), { key: "body", label: "Patch notes", type: "long" }] },
  code: { name: "code", fields: [T("reward", "Reward"), { key: "active", label: "Still works", type: "bool" }] },
  rim: { name: "rim", fields: [N("factor", "Price factor")] },
  part: { name: "repair part", fields: [T("fix", "Fix it with"), { key: "how", label: "How", type: "long" }] },
  map: { name: "map", fields: [{ key: "image", label: "Map picture", type: "image", size: ["w", "h"] }, N("w", "Picture width"), N("h", "Picture height"), T("note", "Note"), N("order", "Order", { hint: "Lowest is shown first" }), { key: "archived", label: "Old map, kept for reference", type: "bool" }, { key: "markers", label: "Pins", one: "pin", type: "list", fields: [T("name", "Name"), T("cat", "Type"), T("text", "Description"), N("x", "Across %"), N("y", "Down %")] }] }
};

// src/auth.js
var enc = new TextEncoder();

// src/views/public.js
var pic = (u, alt = "", cls = "", lazy = true) => picture(u) ? html`<img src="${u}" alt="${alt}" class="${cls}"${lazy ? raw(' loading="lazy"') : ""}>` : html`<span class="nopic ${cls}">No picture yet</span>`;
var URLS = { car: (e) => "/cars/" + e.slug, page: (e) => e.slug === "repair" ? "/repair" : "/guides/" + e.slug, update: (e) => "/updates#v" + e.slug, code: () => "/codes", rim: () => "/rims", part: () => "/repair", map: (e) => "/map/" + e.slug };
var KIND = { car: "Car", page: "Guide", update: "Update", code: "Code", part: "Repair", map: "Map", rim: "Rim" };
var searchPage = ({ q: q2, hits }) => html`<section class="band head"><div class="in"><h1>${q2 ? `Results for \u201C${q2}\u201D` : "Search"}</h1><p>${q2 ? hits.length ? `${hits.length} found` : "Nothing found. Try a shorter word, or the real car's name." : "Type a car, part, shop or update in the search box."}</p></div></section><section class="band"><div class="in"><ul class="hits">${hits.map((h) => html`<li><a href="${URLS[h.kind](h)}">${h.kind === "car" && pic(h.data.image)}<span><b>${h.title}</b><small>${KIND[h.kind]}${h.kind === "car" && h.data.real ? ", " + h.data.real : ""}</small></span></a></li>`)}</ul></div></section>`;
var notFound = html`<section class="band head"><div class="in"><h1>That page doesn't exist</h1><p>It may have been renamed. Try the search box, or see <a href="/cars">all cars</a>.</p></div></section>`;

// tools/preview/links.js
var link = (u, base2) => {
  const [, path, rest] = /^([^?#]*)(.*)$/.exec(u);
  return base2 + (path === "/" || /^\/(img|css|js|fonts)\//.test(path) ? path : path.replace(/\/?$/, "/")) + rest;
};
var relink = (html2, base2) => html2.replace(/ (href|src|action)="(\/(?!\/)[^"]*)"/g, (_, a, u) => ` ${a}="${link(u, base2)}"`);

// tools/preview/search.js
var base = document.body.dataset.base;
var q = (new URLSearchParams(location.search).get("q") || "").slice(0, 80);
var words = fold(q).split(/\s+/).filter(Boolean);
document.querySelector(".top input").value = q;
if (words.length) {
  const all = await (await fetch(base + "/search.json")).json();
  document.getElementById("main").innerHTML = relink(String(searchPage({ q, hits: all.filter((e) => words.every((w) => e.text.includes(w))).slice(0, 80) })), base);
}
