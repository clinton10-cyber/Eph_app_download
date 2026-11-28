/* All-software library.
   Shows (1) every file listed in software.json (files in /downloads) and (2) every software file attached to the
   GitHub Releases of the repos in software.json -> "sources". Search + platform filter, SHA-256 copy. */
(function () {
  "use strict";
  var root = document.getElementById("software-app");
  if (!root) return;

  var EXT = {
    windows: [".exe", ".msi", ".msix", ".appx", ".msixbundle", ".appxbundle"],
    android: [".apk", ".aab", ".xapk", ".apks"],
    macos: [".dmg", ".pkg"],
    linux: [".deb", ".rpm", ".appimage", ".snap", ".flatpak"],
    ios: [".ipa"], java: [".jar"], script: [".bat", ".cmd", ".ps1", ".sh"],
    archive: [".zip", ".7z", ".rar", ".tar.gz", ".tgz", ".tar.xz", ".iso"]
  };
  var LABEL = { windows: "Windows", android: "Android", macos: "macOS", linux: "Linux", ios: "iOS", java: "Java", script: "Script", archive: "Archive", other: "Other" };
  var ICON = { windows: "i-win", android: "i-android", linux: "i-git" };
  var state = { items: [], q: "", plat: "all" };

  function platformOf(name) {
    var n = String(name).toLowerCase();
    for (var p in EXT) for (var i = 0; i < EXT[p].length; i++) if (n.slice(-EXT[p][i].length) === EXT[p][i]) return p;
    return "other";
  }
  function isSoftware(name) { return platformOf(name) !== "other" && !/\.(sha256|sha512|sig|asc|blockmap|txt|yml|yaml|json)$/i.test(name); }
  function pretty(f) { return String(f).replace(/\.[a-z0-9]+$/i, "").replace(/[-_.]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  function mb(n) { if (!n) return ""; return n >= 1073741824 ? (n / 1073741824).toFixed(2) + " GB" : n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function safeUrl(u) { return /^(https?:\/\/|downloads\/|\.\/|\/)/i.test(u || "") ? u : ""; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(id) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("class", "i");
    var u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", "#" + id); s.appendChild(u); return s;
  }

  /* ── data ── */
  function localItems(m) {
    return (m.items || []).filter(function (i) { return !i.hidden; }).map(function (i) {
      var url = i.url || (i.file ? "downloads/" + encodeURIComponent(i.file) : "");
      return { name: i.name || pretty(i.file || i.url || "Software"), desc: i.description || "", version: i.version || "", platform: i.platform || platformOf(i.file || i.url || ""),
        size: i.size || 0, date: i.date || "", url: safeUrl(url), sha: i.sha256 || "", icon: /^[\w./-]+\.(png|svg|jpe?g|webp)$/i.test(i.icon || "") ? i.icon : "", page: safeUrl(i.page || "") };
    }).filter(function (i) { return i.url; });
  }
  function fetchJSON(url, opts) { return fetch(url, opts).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function releases(repo) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return Promise.resolve([]);
    var key = "sw-rel-" + repo, now = Date.now();
    try { var c = JSON.parse(sessionStorage.getItem(key) || "null"); if (c && now - c.t < 600000) return Promise.resolve(c.d); } catch (e) {}
    return fetchJSON("https://api.github.com/repos/" + repo + "/releases?per_page=6").then(function (d) {
      try { sessionStorage.setItem(key, JSON.stringify({ t: now, d: d })); } catch (e) {}
      return d;
    }).catch(function () { return []; });
  }
  function githubItems(repos) {
    return Promise.all((repos || []).map(function (r) {
      return releases(r).then(function (rels) {
        var best = {};                                           /* newest build of each product per platform */
        (rels || []).forEach(function (rel) {
          if (rel.draft) return;
          (rel.assets || []).forEach(function (a) {
            if (!isSoftware(a.name)) return;
            var p = platformOf(a.name), stem = r + "|" + p + "|" + a.name.toLowerCase().replace(/[\d.]+|\bv\b|[-_ ]/g, "");
            var date = (a.updated_at || rel.published_at || "").slice(0, 10);
            if (best[stem] && best[stem].date >= date) return;
            best[stem] = { name: pretty(a.name), desc: "From " + r + " releases", version: rel.tag_name || "", platform: p, size: a.size || 0, date: date,
              url: safeUrl(a.browser_download_url), sha: "", icon: "", page: safeUrl(rel.html_url) };
          });
        });
        return Object.keys(best).map(function (k) { return best[k]; });
      });
    })).then(function (lists) { return [].concat.apply([], lists); });
  }

  /* ── ui ── */
  function matches(i) {
    if (state.plat !== "all" && i.platform !== state.plat) return false;
    if (!state.q) return true;
    var hay = (i.name + " " + i.desc + " " + i.version + " " + (LABEL[i.platform] || "")).toLowerCase();
    return state.q.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function card(i) {
    var c = el("article", "sw-card"); c.setAttribute("data-p", i.platform);
    var top = el("div", "sw-top"), ico = el("div", "sw-ico");
    if (i.icon) { var im = el("img"); im.src = i.icon; im.alt = ""; im.loading = "lazy"; ico.appendChild(im); } else ico.appendChild(svg(ICON[i.platform] || "i-down"));
    var txt = el("div"); txt.appendChild(el("h3", "", i.name)); if (i.desc) txt.appendChild(el("p", "", i.desc));
    top.appendChild(ico); top.appendChild(txt); c.appendChild(top);
    var meta = el("div", "sw-meta");
    if (i.version) meta.appendChild(el("span", "tag", i.version));
    meta.appendChild(el("span", "tag", LABEL[i.platform] || "Other"));
    if (i.size) meta.appendChild(el("span", "tag", mb(i.size)));
    if (i.date) meta.appendChild(el("span", "tag", i.date));
    c.appendChild(meta);
    var act = el("div", "sw-act");
    var dl = el("a", "btn " + (i.platform === "android" ? "primary" : i.platform === "windows" ? "amber" : "ghost")); dl.href = i.url; dl.setAttribute("download", ""); dl.rel = "noopener";
    dl.appendChild(svg("i-down")); dl.appendChild(document.createTextNode("Download")); act.appendChild(dl);
    if (i.page) { var pg = el("a", "btn ghost", "Release page"); pg.href = i.page; pg.target = "_blank"; pg.rel = "noopener"; act.appendChild(pg); }
    if (i.sha) {
      var b = el("button", "sw-hash", "Copy SHA-256"); b.type = "button"; b.title = i.sha;
      b.addEventListener("click", function () {
        var done = function () { b.textContent = "Copied ✓"; setTimeout(function () { b.textContent = "Copy SHA-256"; }, 1600); };
        if (navigator.clipboard) navigator.clipboard.writeText(i.sha).then(done, function () { b.textContent = i.sha.slice(0, 16) + "…"; }); else b.textContent = i.sha.slice(0, 16) + "…";
      });
      act.appendChild(b);
    }
    c.appendChild(act); return c;
  }
  function empty(has) {
    var e = el("div", "sw-empty");
    if (has) { e.appendChild(el("h3", "", "Nothing matches")); e.appendChild(el("div", "", "Try a different search or pick All.")); return e; }
    e.appendChild(el("h3", "", "No software here yet"));
    var d = el("div"); d.innerHTML = "Drop any <code>.exe</code> / <code>.apk</code> / <code>.msi</code> / <code>.zip</code> into the <code>downloads/</code> folder of the repo and it appears here automatically.";
    e.appendChild(d); return e;
  }
  var ui = {};
  function build() {
    root.textContent = "";
    var bar = el("div", "sw-bar"), sw = el("label", "sw-search");
    sw.appendChild(svg("i-down")); sw.firstChild.style.transform = "rotate(-90deg)";
    var inp = el("input"); inp.type = "search"; inp.placeholder = "Search software…"; inp.setAttribute("aria-label", "Search software"); inp.autocomplete = "off";
    inp.addEventListener("input", function () { state.q = inp.value.trim(); draw(); });
    sw.appendChild(inp); bar.appendChild(sw);
    ui.chips = el("div", "sw-chips"); ui.chips.setAttribute("role", "group"); ui.chips.setAttribute("aria-label", "Filter by platform"); bar.appendChild(ui.chips);
    ui.count = el("p", "sw-count"); ui.grid = el("div", "sw-grid");
    root.appendChild(bar); root.appendChild(ui.count); root.appendChild(ui.grid);
    for (var k = 0; k < 3; k++) ui.grid.appendChild(el("div", "sw-skel"));
  }
  function draw() {
    var counts = { all: state.items.length };
    state.items.forEach(function (i) { counts[i.platform] = (counts[i.platform] || 0) + 1; });
    ui.chips.textContent = "";
    ["all"].concat(Object.keys(LABEL).filter(function (p) { return counts[p]; })).forEach(function (p) {
      var b = el("button", "sw-chip"); b.type = "button"; b.setAttribute("aria-pressed", String(state.plat === p));
      b.appendChild(document.createTextNode(p === "all" ? "All" : LABEL[p] + " ")); b.appendChild(el("b", "", String(counts[p])));
      b.addEventListener("click", function () { state.plat = p; draw(); }); ui.chips.appendChild(b);
    });
    var list = state.items.filter(matches).sort(function (a, b) { return (b.date || "").localeCompare(a.date || "") || a.name.localeCompare(b.name); });
    ui.count.textContent = list.length + (list.length === 1 ? " item" : " items");
    ui.grid.textContent = "";
    if (!list.length) ui.grid.appendChild(empty(state.items.length > 0)); else list.forEach(function (i) { ui.grid.appendChild(card(i)); });
  }

  build();
  fetchJSON("software.json", { cache: "no-cache" }).catch(function () { return { items: [], sources: [] }; }).then(function (m) {
    state.items = localItems(m); draw();
    return githubItems(m.sources).then(function (gh) { state.items = state.items.concat(gh); draw(); });
  }).catch(function () { draw(); });
})();
