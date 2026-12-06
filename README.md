# Dilan Web (`dilan_web`)

Static bilingual (Indonesia & English) landing page and release update manifest for **Dilan v1.1.0** (Dynamic Island for Windows 10 & 11).

## Structure

- `index.html` - Single-page landing page with interactive 6-chapter Dynamic Island preview, bento feature grid, all-free overview, privacy summary, and download section.
- `assets/site.css` - OLED dark design tokens (`#050608` canvas, `#101116` cards, `#3B82F6` Dilan cobalt accent, `#93DEFF` sky highlight).
- `assets/site.js` - Interactive stage switcher, bilingual `ID | EN` toggle, `update/latest.json` loader, SHA-256 copy helper, scroll reveal, and reduced-motion-safe mascot eye tracking.
- `assets/i18n.js` - Complete Indonesian & English text dictionary.
- `assets/wallpaper.jpg` - Custom bright desktop stage wallpaper.
- `assets/screenshots/` - Factual 2x HiDPI UI captures rendered directly from `dilan_desktop` v1.1.0.
- `update/latest.json` - Release metadata & SHA-256 checksums used both by this page and Dilan's in-app update checker.

## Local Preview

```powershell
npx -y serve . -l 4173
```

Then open `http://localhost:4173/`.

## Deployment (GitHub Pages / Cloudflare Pages)

- **GitHub Pages:** Push this folder as a public repo (or publish under GitHub Pages for `Khairul2991/Dilan`), enable **Settings -> Pages -> Deploy from branch (`main`, root `/`)**.
- **Cloudflare Pages:** Connect the repo with build command empty and output directory `/`.

## Updating for a New Release

1. Upload the new Windows build to GitHub Releases.
2. Update `version`, `publishedAt`, `downloadUrl`, `sha256`, and `releaseNotes` in `update/latest.json`.
3. Update the fallback `v1.1.0` strings in `index.html` and `assets/i18n.js` if needed.
