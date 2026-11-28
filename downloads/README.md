# downloads/

Put **any** software file in this folder and it shows up on the website's **All software** list.

Windows `.exe` `.msi` `.msix` · Android `.apk` `.aab` `.xapk` · macOS `.dmg` `.pkg` · Linux `.deb` `.rpm` `.AppImage` `.snap`
· iOS `.ipa` · archives `.zip` `.7z` `.rar` `.tar.gz` `.iso` · Java `.jar` · scripts `.bat` `.ps1` `.sh` · or anything else.

## How to add a file

1. Upload it here (GitHub → *Add file → Upload files*, or `git add` + push).
2. A GitHub Action (`software-index`) rebuilds `software.json` by itself (name, size, date, SHA-256).
3. Render redeploys the site and the file is live. Nothing else to do.

To set a nicer name, description, version or category, edit that item in `software.json` (your edits are kept).

## Files bigger than 95 MB

Git/GitHub reject single files over 100 MB, so use a **GitHub Release** instead (up to 2 GB per file):

1. Repo → *Releases → Draft a new release*, attach the file(s), publish.
2. Make sure that repo is listed in `software.json` → `"sources"`. Every file in its releases is listed automatically.

## Please only host software you own or are allowed to distribute.
