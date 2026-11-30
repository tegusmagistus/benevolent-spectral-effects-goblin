# Black Signal and media reliability

## Evidence and scope

Baseline: `81fcb452192bdd6909a8ae17a94e72231978b987`; `node prepare-site.mjs` succeeds. Existing vanilla-JavaScript editor, WebGL2 shader engine and Canvas ritual processors are preserved. Cloudflare Worker serves built `public/`. No framework or engine rewrite.

The supplied screenshots show `Press Play again to enable video playback` and `A source video is not ready`. Source inspection found: imports accepted metadata without waiting for a decoded frame; export immediately rejected `readyState < 2`; every play rejection showed an autoplay message; the timeline advanced using wall time when video play failed; recorder errors could still download partial chunks as success. These are reproducible code paths, not a confirmed diagnosis of every failure on the user's phone.

## New processor

Search `analoge`, `analogue` or `Black Signal`. One effect offers Rose dust/pink, Neon violet/magenta and Icy RGB/blue looks. Controls include palette colour shift, saturation/monochrome, detail, clarity, edge definition, line density/width/orientation, glow, dissolution, particle drift, seeded instability, wave depth/frequency/travel angle/signed speed, and subject centre/width/height/feather.

At full strength its background is pure black. Position and size the manual oval subject matte around the subject; Shadow cutoff suppresses dark details inside it. This does not segment people automatically or track their movement. Bright background objects inside the matte can still produce signal. A moving subject may need a larger matte. Low strength deliberately blends the original back in. The Original Window effect can reveal untreated footage afterward. Animated palettes are original procedural interpretations of the references, not exact reconstruction or new facial geometry.

## Reliability changes

- Wait for a decoded frame on import and export; wait for seek completion/current frame before recording.
- Issue play calls from the user's gesture and confirm their promises before advancing the timeline. Ignore stale play rejections after deliberate pause/session changes.
- Name missing or undecodable sources and distinguish browser playback blocking.
- Unmute source media after it is routed through the Web Audio gain node; the previous path left decoded video audio muted even when source sound was enabled. Verify exported samples contain audible signal, not just an audio stream.
- Clear temporal history when seeking/exporting so an earlier editing state cannot contaminate the start.
- Discard failed/cancelled exports, release streams, restore the export button, and allow retry.
- Stop exports on rendering errors, graphics-context loss or a hidden tab; do not label those partial results as success.
- Short portrait phone viewports scroll the workspace rather than compressing the preview below its usable size. Existing metallic artwork and controls remain.

MediaRecorder remains a real-time exporter: output container depends on supported browser codecs and heavy processing may reduce frame rate. Context-loss recovery requires reload and session restore; resources are not transparently rebuilt. Hardware Android in-app browser and Safari behaviour must still be checked on those devices. Automated fault injection is not a substitute for reproducing a device-specific decoder failure.

Browser behaviour references: [play promises](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play), [readyState](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/readyState), [seeked](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/seeked_event).

## Using Black Signal

1. Import footage, search `Black Signal`, and add it to the selected layer or master output.
2. Keep Strength at 100% for pure black behind the signal. Choose Rose dust, Neon violet or Icy RGB in Signal look.
3. Set Wave travel angle to 0° for horizontal travel or 90° for vertical travel. Negative Wave travel speed reverses it; Signal speed 0 freezes all signal animation.
4. Adjust Subject centre X/Y and area width/height to exclude distracting background. Increase Shadow cutoff only as far as facial details survive.
5. Use Saturation 0 for monochrome. Shape clarity, Fine edge definition, Detail quality and restrained Glow preserve detail. Draft reduces processing cost on phones.
6. Keep the tab visible during export. Cancel export discards the partial result; source sound still follows the existing Sound on/off control.

## Verification

Build: `node prepare-site.mjs`; repeat to check idempotence. `node tests/verify-reliability.cjs` tests all controls, three palettes, black output, deterministic animation/freeze, monochrome, save/reset, short-phone layouts, rejected and interrupted playback, delayed decoder readiness, audio export, encoder failure, cancellation and retry. Existing analogue/motion/session/preview/mobile/vertigo/depth suites remain in CI. See the release commit and CI for actual outcomes; pending tests are not completed verification.

### Verified release

Implemented and tested in [CI run 46412403499](https://github.com/tegusmagistus/benevolent-spectral-effects-goblin/actions/runs/46412403499), code commit `1f4c1b77d70fde9dd00423c19bec8b9a5bb2d695`: production build, Black Signal and media recovery, existing analogue/motion controls, session recovery, preview resizing/floating, mobile effects, vertigo, WebGL shaders, temporal memory, stacking and exports all passed. The release adds this guide without changing the tested runtime code. Hardware Android in-app browser and Safari remain unverified.
