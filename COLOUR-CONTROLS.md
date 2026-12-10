# Basic colour and black backgrounds

Open Effects → Colour (or search “saturation” / “black background”). These are two new processors; no existing effect has been replaced.

**COLOUR / BASIC ADJUSTMENTS** provides saturation, contrast, brightness, exposure in stops, warmth, green/magenta tint and midtone gamma. Defaults are neutral. Saturation 0 makes black and white; 1 preserves colour. Sliders also have numeric entry.

**COLOUR / BLACK BACKGROUND** offers Dark tones and Chosen colour modes. Dark tones blackens pixels below the threshold, with a soft transition above it. Chosen colour uses the colour swatch, tolerance and softness. Select the background's colour in the swatch. This replaces matching pixels with black rather than transparency. It affects matching colours anywhere in the image; this is not AI subject segmentation. Busy or uneven backgrounds cannot be isolated reliably with colour keying alone. Existing layer masks and chroma controls remain available.

Use Selected layer for one layer or Master for the whole composite. Place Black Background before a glowing analogue effect to preserve its glow; place Colour after an effect to grade its result. Strength, bypass, reorder, reset, undo, saved projects, presets and export use the existing stack machinery. At less than full Strength, black mixes with the input. Layer opacity still applies to the whole processed layer, including its black background.

Processing preserves full frame resolution and input alpha. Preview and export use the same display-RGB calculation on both WebGL and Canvas paths. These processors use a CPU pixel pass through the existing Canvas bridge; large frames and many stacked instances cost processing time. They do not change export timing, source media, timeline trims or codecs. No colour-managed HDR workflow is claimed.

Validation: `node prepare-site.mjs`, repeated `node deep-build.mjs`, `node tests/verify-colour.cjs`; browser integration `node tests/verify-colour-ui.cjs` with the existing moving `tests/motion.mp4` fixture and local HTTP server on port 8765. Browser checks cover actual pixel changes, neutral identity, reset, monochrome, keying, stacking, persistence, layer scope, desktop/mobile, playback, decoded export duration/audio and monochrome output.
