# Eph_app_download

Download page for Everyday in Lifex (Everyday-game) **and a library for any other software you want to host.**

## Add software (any .exe, .apk, .msi, .dmg, .zip, .deb, ...)

1. Put the file in [`downloads/`](downloads/) (GitHub → *Add file → Upload files*).
2. The `software-index` GitHub Action rebuilds `software.json` (name, version, size, SHA-256, date).
3. Render redeploys and it shows under **All software** on the site, with search and platform filters.

Edit an item in `software.json` to change its name, description, version or icon (your edits are kept). Set `"hidden": true` to hide it.

**Over 95 MB?** Git rejects files over 100 MB. Attach the file to a **GitHub Release** (up to 2 GB per file) of any repo listed in `software.json` → `sources`; every software file in its releases is listed automatically.

Locally: `node tools/software-index.mjs` rebuilds the list, `--check` verifies it.

| File | Purpose |
|---|---|
| `downloads/` | where software files go |
| `software.json` | the list (auto-built, hand-editable) |
| `software.js`, `software.css` | the library section of the page |
| `tools/software-index.mjs` | rebuilds `software.json` from `downloads/` |
| `.github/workflows/software-index.yml` | runs the tool automatically on every upload |
| `render.yaml` | serves `/downloads/*` as downloads, keeps the list uncached |

Only host software you own or are allowed to distribute.
