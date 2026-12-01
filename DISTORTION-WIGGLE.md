# Distortion Wiggle

Adds **ANALOGUE / DISTORTION WIGGLE** (`distortionWiggle`) as an independent processor. Search “distortion wiggle”, “aura” or “analogue”. Existing effects and saved IDs/defaults are not replaced.

## Reference and behaviour

Reconstructed from the user's before/after videos: sparse glowing pink/purple zigzag traces extend sideways from the visible figure, over the incoming picture. The previous Pink Squiggles reconstruction was a different look. This implementation preserves source pixels and adds tracing light using screen compositing; it does not replace the image with a grid. It is a visual reconstruction, not a claim to have recovered the exact lost original shader or settings.

Add **after** Rose Dust, Phosphor, or any existing analogue stack. The incoming result remains intact. Horizontal reach is the default; Vertical reach rotates the tracing direction. Reach, span, frequency, irregularity, side bias, count, cutoff, width, opacity, hue, saturation, glow, speed and seed are functional controls. Strength/bypass/reset, audio strength modulation and existing strength keyframes use the current engine.

Brightness anchors the traces to each video frame. Dark backgrounds work best. This is not semantic segmentation or face/body tracking; light backgrounds will also generate traces. Opacity 0 adds nothing. Saturation 0 makes only the added traces monochrome. Speed 0 freezes procedural movement while the anchors still respond to moving footage. Noise is reproducible at the same seed, input and timeline time; no accumulated frame-history state is needed.

The canvas processor also runs through the existing WebGL bridge, so the same implementation is used in preview/export. Sampling is bounded at 384 pixels on the longest edge; the separate ink buffer is capped at 1440 pixels. Buffers are reused. These limits favour mobile responsiveness over pixel-accurate subject tracking. Higher-resolution exports scale these traces.

## Checks

- `node prepare-site.mjs && node deep-build.mjs`: production and repeat build.
- `node tests/verify-analogue-wiggle.cjs`: every parameter, determinism, freeze, original pixel preservation, light outside the subject, blank frames and aspect ratios.
- `node tests/verify-analogue-classic.cjs`: original analogue defaults/pixels remain identical to historical fixture.
- `node tests/verify-analogue-wiggle-ui.cjs`: actual controls, Canvas/WebGL, stacked order, bypass, reset, save/restore, playback, mobile layout, and decodable export with audio.
- `node tests/verify-analogue.cjs` and `node tests/verify-depth.cjs`: existing analogue and GPU library regressions.

Browser tests run in GitHub Actions. The user's private videos are not committed or uploaded to CI. Physical Android/iOS performance has not been verified.
