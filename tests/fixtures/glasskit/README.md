# GlassKit button experiment (#68)

This fixture is not shipped with Dihor Glass Cards. It contains selected rules from
[GlassKit 1.41.0](https://github.com/JUNGHERZ/GlassKit/blob/d34714e8d0aff708b93b627a62981552d08c2d1c/glasskit.css)
(MIT; see LICENSE): lines 50–324 and 330–439 (only transitive variables used by the
selected button rules), 810–878 and 909–912. Comments and unused variables were
removed, and selectors adapted to the existing Lit button classes and scoped theme
attribute. `adapter.css` is our integration glue, not upstream code.

The prototype appends these styles to one real Toggle Button card in the preview.
It intentionally retains the existing Lit element, HA action controller, layout,
and baseline CSS; this is a selective enhancement experiment, not a full
replacement or a measured production bundle delta. No third-party JS, runtime
dependency, global theme mutation, or WebGL is introduced.

Playwright logs raw/gzip source sizes and a diagnostic update/layout timing
comparison (16 cards, ten updates per variant, no performance pass/fail threshold).
CI timings are noisy and do not measure GPU composition, battery consumption or
actual iOS WebView. They are not a substitute for testing on physical devices.

Run after build and prepare-docs:
`npx playwright test tests/e2e/glasskit-spike.spec.mjs`

Retain local CSS by default until the experiment and manual checks support a
change. GlassKit's CSS primary gradient uses color-mix-derived tokens and its
primary/secondary hover rules are unconditional; a selective integration still
needs HA token mapping, fallback and touch/reduced-motion adapters.

## Decision (2026-12-01)

Keep the local CSS. The prototype passed all six checks across the three
Playwright profiles in [CI run 46666379114](https://github.com/PawelWielga/dihor-glass-cards/actions/runs/46666379114).

| Diagnostic | Local CSS | GlassKit overlay |
| --- | ---: | ---: |
| Raw CSS | 5682 B | 6915 B |
| Gzip CSS | 1401 B | 1876 B |
| Desktop Chromium median | 4.6 ms | 4.4 ms |
| Android Chromium median | 3.0 ms | 3.7 ms |
| iOS WebKit median | 4.0 ms | 4.0 ms |

The candidate is an overlay, not a replacement, so its sizes are not a measured
production bundle delta. Timing is a small CI diagnostic of updates/layout,
not GPU rendering or real-device performance. There is no demonstrated gain
that justifies adding an adapter and a new runtime dependency. The test fixture
remains reproducible and MIT-attributed. Physical HA testing of the retained
local styles remains #66; no claims about physical iOS compatibility are made.
Revisit adoption only if there is a specific limitation that the library solves.
