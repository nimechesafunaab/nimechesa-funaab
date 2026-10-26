# MechLab

Interactive mechanical engineering sandboxes for lecturers to project in class and for students to explore.
Every module is a sandbox: the system is data, and the solver, the 2D view (SVG) and the 3D view (react-three-fiber) all update from that data.

## Commands

```bash
npm run dev      # http://localhost:3000
npm test         # solver and editing tests (Vitest)
npm run build
```

## Structure

```
src/
  app/(site)/                         public site at / (own header layout)
  app/lab/<course>/<module>/page.tsx  MechLab routes (thin)
  components/
    site/                             public site: header, sections/, hero/ (3D gear), motifs/
    modules/<Module>Sandbox.tsx       puts a module's views and controls together
    viz/                              2D/3D views, time plot, readouts
    controls/                         toolbar, properties panel, sliders
    shared/                           ViewToggle, PresentationMode, FormulaPanel, SceneSaveLoad
    shared/workspace/                 LabSidebar (course nav) and Workspace (top bar, canvas, chart tray, inspector tabs)
    ui/                               shadcn primitives
  lib/
    solvers/<module>.ts (+ .test.ts)  pure, view-agnostic maths, tested against textbook answers
    properties/                       fluid property models (ideal gas, IAPWS-IF97 steam)
    formulas/<module>.ts              LaTeX with live values substituted
    layout/<module>.ts                drawing geometry shared by the 2D and 3D views
    presets/  schemas/  scene.ts      quick-start systems, zod validation, JSON save/load
    site/                             GSAP setup, site copy, gear outline helper
  store/
    <module>State.ts                  Zustand: the system as data, view mode, selection
    <module>Sim.ts                    live simulation state, written every frame
    uiState.ts                        presentation mode
  content/<course>/<module>.mdx       lesson notes (MDX + KaTeX)
  types/
```

## Modules

| Course | Module | Status |
|---|---|---|
| Mechanics of Machines | Vibration (mass–spring–damper) | Phase 1 |
| Strength of Materials | Beams (SFD, BMD, deflection, bending stress) | Phase 2 |
| Fluid Mechanics | Pipe systems (Bernoulli, Darcy–Weisbach, networks, pumps) | Phase 3 |
| Applied Thermodynamics | Power cycles (Otto, Diesel, Brayton, Carnot, Rankine with IAPWS-IF97 steam) | Phase 4 |
| Fluid Mechanics | Types of flow (Reynolds' experiment with live dye: regimes, profiles, vorticity, compressibility) | Phase 5 |

## Site content (NiMechESa FUNAAB)

The public site at `/` is data-driven: add or edit entries, never the page layouts.

| Content | Where | Notes |
|---|---|---|
| Department details, email, library URL, exco session, about text | `src/content/site/department.ts` | email and library URL are placeholders |
| Lecturers | `src/content/site/lecturers.ts` | sorted by rank on the page |
| Excos | `src/content/site/excos.ts` | in order of office |
| Graduates | `src/content/site/graduates.ts` | grouped by graduating set |
| Final year projects | `src/content/site/projects.ts` | grouped by year |
| Blog posts | `src/content/blog/<slug>.mdx` | `export const meta = { title, author, date, excerpt, cover? }`, then the body |

Photos and covers go under `public/images/` (people in `public/images/people/<lecturers|excos|graduates>/`). Entries with `sample: true` are placeholders and show a "Sample entry" badge; delete them as real entries arrive. `npm test` checks every entry against its schema (`src/lib/schemas/site.ts`) and that every photo file exists.

## Site hero assets

- `public/models/helical-gear.glb`: the hero gear, meshopt-compressed (no Draco), about 190 KB.
  A true involute helical gear modelled in CadQuery by `scripts/helical_gear.py`: normal module 3, 32 teeth,
  20° pressure angle, 20° right-hand helix, 30 mm face, 30 mm bore with a DIN 6885 keyway. CAD source:
  `assets/models/helical-gear.step`. To regenerate (CadQuery needs a venv with a short path on Windows):

  ```bash
  python scripts/helical_gear.py out
  npx gltf-transform optimize out/helical-gear.raw.glb public/models/helical-gear.glb --compress meshopt --simplify false --texture-compress false
  ```
- `public/images/gear-fallback.webp`: a still of that model captured from the hero canvas at its first frame, shown while the canvas loads, under reduced motion and on low-end devices. Recapture it after changing the model, pose or lighting.
- `public/hdri/studio_small_03_1k.hdr`: Poly Haven "Studio Small 03" by Greg Zaal (CC0), the gear's reflections.

Shortcuts: `V` 2D/3D, `P` presentation, `Del` delete, `Esc` cancel or deselect; `Space` play/pause in the vibration, cycle and flow-types sandboxes, `R` restart in vibration and flow types, `D` release a dye line in flow types.
