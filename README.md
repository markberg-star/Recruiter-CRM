# Recruiter HQ

Personal recruiting CRM — an iPhone-first PWA. Static files only (no build
step), all data in IndexedDB on-device, fully offline after first load.

## Deploying to GitHub Pages

1. Push this folder to a repo and enable Pages (deploy from branch, root).
2. **Every time you change any file, bump `CACHE_VERSION` in `sw.js`**
   (`v1` → `v2` → …). That is the entire update mechanism: the service
   worker is cache-first, so without a bump installed phones keep the old
   version forever.

## Installing on iPhone

Open the Pages URL in Safari → Share → **Add to Home Screen**. It runs
standalone (no Safari chrome) and works with airplane mode on.

## Development

Serve locally (any static server, e.g. `python3 -m http.server 4173`) and
open `http://localhost:4173`. The service worker is intentionally **not
registered on localhost** so edits show up on plain reload.

- First launch seeds 3 sample firms/people/applications — remove via
  Settings → Clear sample data.
- Settings → Download backup exports every store as one JSON file.

## Code map

| File | Owns |
|---|---|
| `js/db.js` | promise-based IndexedDB wrapper (6 stores) |
| `js/derive.js` | every derived value (lastContact, cold, overdue, referral) |
| `js/match.js` | keyword match rating + ~65-term accounting JD dictionary |
| `js/ui.js` | sheet, toast, chips, icons, score ring, swipe-to-complete |
| `js/seed.js` | default resume profile + sample data |
| `js/app.js` | hash router, tab bar, FAB, SW registration |
| `js/<screen>.js` | one module per screen |
