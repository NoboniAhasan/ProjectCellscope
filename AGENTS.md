# CellScope — Agent Rules (read first, every session)

CellScope is a microscopy image analysis & research collaboration platform (Team Pacifista, CSE 3422).
Educational/research use only — never clinical diagnosis. Proposal slides drive the scope; see `frontend/src/data/project.ts`.

## Repo layout
`frontend/` React + TypeScript + Vite (complete against a mock layer) · `backend/` FastAPI (skeleton) · `docs/API_CONTRACT.md`.

## Rules
1. UI code calls only `frontend/src/services/api.ts` (the `CellScopeApi` contract). Never import mock internals from UI code
   (exceptions: demo-account constants on the login page).
2. Keep `types/index.ts`, `docs/API_CONTRACT.md` and both adapters (`mock/`, `http/`) in sync in the same commit.
3. Honesty: demo results carry the **Demo result** badge; say *candidate cells*; areas are px²; footer says not for diagnosis.
4. Corrections never overwrite — they create a new version with `parentRunId`.
5. Every async view has loading / empty / error states. No `any`. Small components.
6. Run `npm run typecheck && npm test` before committing. One feature branch per task.

## Out of scope
Deep learning segmentation, public share links, patient data, hospital integration, camera/hardware features, admin role.
(Live pipeline sliders are now **in scope** inside the Pipeline Lab only — they never change saved results.)
