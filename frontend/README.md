# CellScope — Frontend

Dark glass UI for CellScope. Complete against an in-browser demo data layer (IndexedDB + localStorage);
switch to the real API with `VITE_USE_MOCK=false` (see the root README).

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 80+ tests
npm run build      # typecheck + production build
```

## Try it in two minutes

1. Open **/lab** (no login) → pick *Touching nuclei* → press **Play pipeline**. Watch all nine steps; drag the *Compare* slider; change the threshold or the watershed sensitivity and watch the whole chain re-run.
2. Sign in as **Researcher demo** → **Load sample data** → open an experiment → **Run analysis**.
3. On Results: switch *Colour by → Confidence*, press **N** to jump between suspect cells, open **Original ↔ Segmented**, click an object for its *cell passport*, **Edit objects** → delete / add → **Save as new version**.
4. **Compare**: tick v1 and v2 of one experiment → *Version diff*.
5. Press **Ctrl+K** for the command palette and **?** for shortcuts. Open **Project hub** for the proposal, architecture and roadmap.

Demo accounts: `demo.researcher@cellscope.dev` / `demo.reviewer@cellscope.dev`, password `demo1234`.

## What's in it

| Area | Highlights |
|---|---|
| **Pipeline Lab** `/lab`, `/experiments/:id/lab` | The 9 steps from the proposal with real intermediate images (grayscale, Gaussian blur, Otsu, morphology, distance-transform watershed, filtering, contour tracing + measurements), live parameter controls, compare-with-previous reveal slider, histogram with threshold, timing waterfall, object funnel, OpenCV equivalents |
| **Segmentation Doctor** | Per-object confidence + plain-language flags (possible merge, debris, edge-cut, irregular, elongated); colour-by confidence/area/circularity; jump to next suspect |
| **Analysis workspace** | Slide-4 layout: image + *Analysis Settings* panel (cell-type presets, polarity, threshold, min/max cell size), quality scorecard, 01–05 workflow rail |
| **Results** | Konva viewer (zoom/pan/IDs/mask), original ↔ segmented reveal, cell passport (crop + radar), area × circularity explorer, size histogram with display-only filter, sortable table, methods paragraph + provenance JSON + SHA-256 image fingerprint |
| **Corrections** | Delete / add objects, undo/redo, *Save as new version* (v+1, parent link), version history, **version diff** |
| **Collaboration** | Send for review, region/object suggestions, comments, approve / request changes, activity timeline |
| **Productivity** | Command palette, keyboard shortcuts, sidebar, reports & downloads page (CSV/PNG/PDF/summary CSV), getting-started tracker |
| **Project hub** `/project` | Problem, evidence, tool comparison, pipeline, interactive architecture, integration checklist, roadmap with “you are here”, team, references |
| **Bilingual guide** | English / বাংলা panel with timeout / quota / error states |

## Code map

```
src/
  pages/            one file per route
  features/         pipeline (Lab), analysis, image-editor (Konva), assistant, reviews, comparison, dashboard, project
  components/       ui/ (GlassCard, Curtain, SliderField, …), layout/ (Sidebar, Navbar, CommandPalette, …), landing/
  services/
    api.ts          CellScopeApi contract + adapter switch
    mock/           demo adapter, browser database, sample data, assistant
    http/httpApi.ts real adapter (Axios → FastAPI)
  lib/              imaging (browser pipeline and rendering), geometry, confidence, methods, presets, export
  hooks/ types/ data/ test/
```

The Pipeline Lab preview lives in `src/lib/imaging/pipeline.ts`. Live analyses run in `backend/app/vision.py`.

## Honesty rules

Demo output carries a **Demo result** badge · objects are *candidate cells* · areas are px² (uncalibrated) · footer: not for medical diagnosis ·
corrections never overwrite · sample images are synthetic (real datasets are credited in the Project hub).

## Known limits

The live backend produces PNG previews for TIFF uploads. In demo mode TIFF support depends on the browser · the demo engine analyses at ≤ 640 px and reports areas at original resolution ·
boundary adjustment of existing objects is not included (delete + add covers corrections).
