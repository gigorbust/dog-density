# Dog Density

A one-screen list of nearby dog parks with dog and kid counts, sorted by what you want at the park.

Live: https://gigorbust.github.io/dog-density/

Place data © OpenStreetMap contributors (ODbL). Counts are estimates. We count bodies, not faces.

## Develop

```bash
npm install
python3 scripts/export-catalog.py
python3 scripts/export-static-data.py
npm run dev
```

The app is a static export with `basePath` `/dog-density`, so the dev URL is http://localhost:3000/dog-density/.

The catalog is split into 1° geotiles under `public/data/` so a phone only downloads tiles near the current location (Houston is a few small files, not the full worldwide set).

## Deploy

Pushes to `main` build and publish GitHub Pages via `.github/workflows/pages.yml`.
