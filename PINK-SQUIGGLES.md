# Preserved pink vertical squiggles

## What changed

Added **ANALOGUE / PINK SQUIGGLES** (`analoguePinkSquiggles`). Search `pink squiggles`, `pink`, `analog`, `analogue` or `analoge`.

- **Classic pattern → Vertical pink squiggles**: connected pink lines, bent by source brightness, with animated signal instability.
- **Classic pattern → Crossed pink wirefield**: adds the second axis for the woven traces seen in the supplied `puff.mp4` reference.
- Adjustable density, contour bend, shadow cutoff, width, glow, colour, instability, speed and seed. Strength/bypass/reset use the existing engine.
- The new entry calls the original renderer copied from commit `a0ca309`, before detail/motion additions. It deliberately has no Crisp detail shortcut, subject mask or new reconstruction controls.
- Black Signal remains an entirely separate effect. Existing effect IDs, settings and presets are unchanged. No artwork or console styling was changed.

## Audit finding

No original analogue entries were removed. Comparing the current original seven effects with `a0ca309` at original defaults gives identical pixels on the test image at both timestamps. The earlier Crisp detail shortcut *does* change a selected effect's parameters: clarity reduces displacement; narrower lines, reduced glow and extra density alter the look. It is optional and the existing Reset selected effect restores defaults. The preserved Pink Squiggles path ignores these new detail properties entirely.

The supplied clip is already processed and contains both fine vertical curves and cross-axis traces. Its exact original source and settings cannot be recovered from that export; this addition preserves the earlier rendering technique and provides direct access to both patterns, rather than claiming an exact reconstruction of the original recipe.

## Verification

- `node prepare-site.mjs` and repeated `node deep-build.mjs`: build and syntax checks.
- `node tests/verify-analogue-classic.cjs`: original defaults/pixels; both new patterns equal the historical renderer; every new control changes output; time animation and speed-zero freeze; detail properties cannot alter the classic result.
- `node tests/verify-analogue-classic-ui.cjs`: actual editor search, pattern changes, save/restore/reset, separate Black Signal settings, undo, moving video, phone layout and decoded export with audible audio.
- Existing analogue, media recovery, motion, preview, session, mobile, vertigo and GPU/export suites remain in CI.

Reports and actual editor screenshots/exports are uploaded by the GitHub Actions workflow. Physical Android/Safari checks remain outstanding. Background separation is brightness-based, not automatic person segmentation; use a dark source background. No claim is made that every previous reference has been matched.
