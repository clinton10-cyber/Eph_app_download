#!/usr/bin/env node
/* Rebuilds software.json from the files in /downloads.
   - every file in downloads/ (except README / dotfiles) becomes an item
   - existing items keep any fields you edited (name, description, version, category, icon, hidden...)
   - file size, SHA-256 and date are refreshed from the real file
   - items whose file was deleted are removed (items that point at an external "url" are never touched)
   Usage:  node tools/software-index.mjs            (update software.json)
           node tools/software-index.mjs --check    (exit 1 if software.json is out of date)  */
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import { join, extname, basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "downloads");
const MANIFEST = join(ROOT, "software.json");
const GIT_LIMIT = 95 * 1024 * 1024;                       /* GitHub rejects > 100 MB; warn a bit earlier */

const PLATFORMS = {
  windows: [".exe", ".msi", ".msix", ".appx", ".msixbundle", ".appxbundle"],
  android: [".apk", ".aab", ".xapk", ".apks"],
  macos:   [".dmg", ".pkg"],
  linux:   [".deb", ".rpm", ".appimage", ".snap", ".flatpak"],
  ios:     [".ipa"],
  java:    [".jar"],
  script:  [".bat", ".cmd", ".ps1", ".sh", ".py"],
  archive: [".zip", ".7z", ".rar", ".tar", ".tgz", ".gz", ".xz", ".iso", ".img"],
};
function platformOf(file) {
  const n = file.toLowerCase();
  if (n.endsWith(".tar.gz") || n.endsWith(".tar.xz")) return "archive";
  const e = extname(n);
  for (const [p, list] of Object.entries(PLATFORMS)) if (list.includes(e)) return p;
  return "other";
}
const VER = /(?:^|[-_ ])v?(\d+(?:\.\d+){1,3})(?=$|[-_ ])/;      /* "Setup-1.2.0.exe" -> version 1.2.0 */
const stem = (f) => (f.toLowerCase().endsWith(".tar.gz") ? f.slice(0, -7) : basename(f, extname(f)));
const versionOf = (f) => { const m = stem(f).match(VER); return m ? m[1] : ""; };
const prettyName = (f) => { const b = stem(f), m = b.match(VER); return (m ? b.replace(m[0], " ") : b).replace(/[-_.]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase()); };
function sha256(path) {
  return new Promise((res, rej) => {
    const h = createHash("sha256"); const s = createReadStream(path);
    s.on("data", (d) => h.update(d)); s.on("end", () => res(h.digest("hex"))); s.on("error", rej);
  });
}

const manifest = JSON.parse(await readFile(MANIFEST, "utf8").catch(() => "{}"));
manifest.title ??= "All software";
manifest.sources ??= [];
manifest.items ??= [];

let names = [];
try { names = (await readdir(DIR)).filter((f) => !f.startsWith(".") && !/^readme(\.md)?$/i.test(f)); } catch { /* no folder yet */ }
const present = new Set(names);
const next = [];
const warnings = [];

/* external items (url, no file) are kept exactly as written */
for (const it of manifest.items) if (!it.file) next.push(it);

for (const f of names.sort()) {
  const path = join(DIR, f), st = await stat(path);
  if (!st.isFile()) continue;
  const old = manifest.items.find((i) => i.file === f) || {};
  if (st.size > GIT_LIMIT) warnings.push(`${f} is ${(st.size / 1048576).toFixed(0)} MB - too big for git (limit 100 MB). Attach it to a GitHub Release instead.`);
  next.push({
    ...old,
    id: old.id || f.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name: old.name || prettyName(f),
    version: old.version || versionOf(f) || undefined,
    file: f,
    platform: old.platform || platformOf(f),
    size: st.size,
    sha256: await sha256(path),
    date: old.date || st.mtime.toISOString().slice(0, 10),
  });
}
const removed = manifest.items.filter((i) => i.file && !present.has(i.file)).map((i) => i.file);
manifest.items = next;
const out = JSON.stringify(manifest, null, 2) + "\n";
const cur = await readFile(MANIFEST, "utf8").catch(() => "");

if (process.argv.includes("--check")) {
  if (cur !== out) { console.error("software.json is out of date - run: node tools/software-index.mjs"); process.exit(1); }
  console.log("software.json is up to date"); process.exit(0);
}
if (cur !== out) await writeFile(MANIFEST, out);
console.log(`${next.length} item(s) in software.json` + (removed.length ? `; removed missing: ${removed.join(", ")}` : "") + (cur === out ? " (no change)" : " (updated)"));
for (const w of warnings) console.warn("WARNING: " + w);
