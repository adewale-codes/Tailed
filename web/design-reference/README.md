# Design reference: Phase 1 · Document verification MVP

Exported on 29 November 2026 from the "Statement checker app screens" design canvas, page
"Phase 1 · Document verification MVP". One file per artboard, unchanged:

| File | Artboard | Built as |
|---|---|---|
| `GenHome.dc.html` | 1 · Landing page: verification product + use cases | `src/app/page.tsx` (`/`) |
| `GenUpload.dc.html` | 2 · Upload + samples | `src/app/check/page.tsx` (`/check`) |
| `GenChecking.dc.html` | 3 · Live checks | `src/components/checking-screen.tsx` |
| `GenReport.dc.html` | 4 · Report + feedback | `src/components/report-screen.tsx`, `feedback-form.tsx` |
| `GenEvidence.dc.html` | 5 · Evidence view | `src/components/evidence-screen.tsx` |

These are design-canvas sources (they need the canvas runtime to render), kept for reference only.
Nothing here is built or served. Where the app differs on purpose:

- The app runs seven checks, so "6 checks" in the mock-ups is seven, including "Files weren't tampered with".
- The privacy promises say only what's true: documents are deleted when the check finishes (not
  "never stored"), and evidence is highlighted on the page "where it can be".
- The report keeps the app's existing layout. There's no "40% or less" affordability rule of thumb,
  because that's a lettings convention.
