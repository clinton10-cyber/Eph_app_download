/* Serves the download page and the game files.
   The browser only ever talks to this site. The GitHub account stays on the server. */
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const OWNER = process.env.GH_OWNER || "clinton10-cyber";
const REPO = process.env.GH_REPO || "Everyday-game";
const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
};

const PUBLIC = new Set(["index.html", "404.html", "robots.txt", "sitemap.xml"]);

let cache = { at: 0, body: null };

function ghGet(urlPath, headers, cb) {
  const req = https.request({
    hostname: "api.github.com",
    path: urlPath,
    headers: Object.assign({
      "User-Agent": "eph-app-download",
      Accept: "application/vnd.github+json",
    }, headers || {}),
  }, (res) => cb(null, res));
  req.on("error", (err) => cb(err));
  req.end();
}

function readBody(res, cb) {
  const chunks = [];
  res.on("data", (c) => chunks.push(c));
  res.on("end", () => cb(Buffer.concat(chunks)));
}

function loadReleases(cb) {
  if (cache.body && Date.now() - cache.at < 120000) return cb(null, cache.body);
  ghGet("/repos/" + OWNER + "/" + REPO + "/releases?per_page=100", null, (err, res) => {
    if (err) return cb(err);
    readBody(res, (buf) => {
      if (res.statusCode !== 200) return cb(new Error("releases " + res.statusCode));
      let rels;
      try { rels = JSON.parse(buf.toString("utf8")); } catch (e) { return cb(e); }
      const slim = (rels || []).map((r) => ({
        tag_name: r.tag_name,
        draft: !!r.draft,
        assets: (r.assets || []).map((a) => ({
          name: a.name,
          size: a.size,
          download_count: a.download_count || 0,
          browser_download_url: "/dl/" + a.id + "/" + encodeURIComponent(a.name),
        })),
      }));
      cache = { at: Date.now(), body: slim };
      cb(null, slim);
    });
  });
}

function sendFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end("Not found"); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=604800",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(buf);
  });
}

function proxyAsset(id, filename, res) {
  ghGet("/repos/" + OWNER + "/" + REPO + "/releases/assets/" + id, {
    Accept: "application/octet-stream",
  }, (err, up) => {
    if (err) { res.writeHead(502); res.end(); return; }
    const loc = up.headers.location;
    if (up.statusCode >= 300 && up.statusCode < 400 && loc) {
      up.resume();
      let target;
      try { target = new URL(loc); } catch (e) { res.writeHead(502); res.end(); return; }
      const lib = target.protocol === "http:" ? http : https;
      const fileReq = lib.get(target, { headers: { "User-Agent": "eph-app-download" } }, (file) => {
        if (file.statusCode !== 200) { res.writeHead(file.statusCode || 502); res.end(); file.resume(); return; }
        const headers = {
          "Content-Type": file.headers["content-type"] || "application/octet-stream",
          "Content-Disposition": "attachment; filename=\"" + String(filename).replace(/["\r\n]/g, "") + "\"",
          "Cache-Control": "public, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        };
        if (file.headers["content-length"]) headers["Content-Length"] = file.headers["content-length"];
        res.writeHead(200, headers);
        file.pipe(res);
      });
      fileReq.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
      return;
    }
    res.writeHead(up.statusCode || 502);
    up.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://localhost");
  if (u.pathname === "/api/releases") {
    loadReleases((err, body) => {
      if (err) { res.writeHead(502, { "Content-Type": "application/json" }); res.end("[]"); return; }
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" });
      res.end(JSON.stringify(body));
    });
    return;
  }
  const dl = u.pathname.match(/^\/dl\/(\d+)\/([^/]+)$/);
  if (dl) {
    let name = dl[2];
    try { name = decodeURIComponent(name); } catch (e) {}
    if (!/^[\w.\- ]+$/.test(name)) { res.writeHead(400); res.end(); return; }
    proxyAsset(dl[1], name, res);
    return;
  }
  let rel = decodeURIComponent(u.pathname);
  if (rel === "/") rel = "/index.html";
  if (rel.includes("..") || rel.includes("\\")) { res.writeHead(400); res.end(); return; }
  const base = path.basename(rel);
  const ok = PUBLIC.has(base) || rel.startsWith("/assets/");
  if (!ok) { sendFile(res, path.join(ROOT, "404.html")); return; }
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(400); res.end(); return; }
  sendFile(res, file);
});

server.listen(PORT, () => console.log("eph-app-download listening on " + PORT));
