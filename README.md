# Eph_app_download

Download page for **Everyday in Lifex** (Android APK + Windows EXE).

The page asks this site for the latest build. Download buttons stay on this site. Nothing on the page links to a Git account.

## How the Windows download is picked

| Visitor | Build |
|---|---|
| Windows 7 / 8 / 8.1 | `Legacy-Win7-8` (64-bit or 32-bit) |
| Windows 10 / 11, low-end (<= 4 GB RAM, <= 2 CPU cores, or no WebGL2) | `Lite` (64-bit) |
| Windows 10 / 11, 32-bit | `Lite` 32-bit |
| Windows 10 / 11, normal PC (and Windows on ARM) | `Win10-11` Standard 64-bit |
| Not on Windows | no pick; the full list is shown |
| Windows Vista / XP | "too old for the desktop app" notice |

Visitors can always choose another version from **Not the right one? Choose your Windows version**.
Older releases that only have the single `Everyday-game-<v>-x64.exe` / `-Portable.exe` files are still understood (treated as Standard).

Test links: `/?win=legacy&arch=ia32` (or `lite` / `standard`, `x64` / `ia32`) forces a build.

Expected release file names:
`Everyday-game-<v>-{Win10-11|Lite|Legacy-Win7-8}[-Portable]-{x64|ia32}.exe`
