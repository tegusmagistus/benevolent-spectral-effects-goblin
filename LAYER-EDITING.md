# Layer trimming and opacity

## Use

- Drag either edge of a layer's timeline clip to trim it. Drag its centre to move it along the timeline. Touch pointers are supported.
- Select a layer and open **Layer** for exact **Timeline start**, **Source in**, and **Source out** values in seconds. Images, text and shapes have equivalent timing fields.
- Video source in/out are positions in the original file; changing Source in keeps the timeline placement fixed. Dragging the left edge preserves the remaining footage's position on the timeline.
- Each timeline row has its own **Opacity** slider. 0% hides the picture; 100% is fully opaque. Audio volume is independent. The existing inspector opacity and blend controls remain available.
- If opacity already has animation keys, editing opacity updates/adds a key at the current playhead instead of silently overriding the animation.
- **Reset trim** restores the full source at timeline zero. **Undo/Redo** can reverse edits.
- Trim edits fit project duration to the last non-demo layer. **Fit duration** recalculates this explicitly, e.g. after deleting a layer. Hidden non-demo layers still count, so hiding a layer does not shorten the project accidentally.
- Keyboard: focus a trim handle and use Left/Right for 0.1-second steps, or Shift+Left/Right for one-second steps.

## Rendering, audio and persistence

The same source-time mapping and active intervals drive preview and video export. A video starts at its source-in when the project reaches its timeline start. It is not drawn or heard outside its interval. Multiple videos can overlap with independent opacity and effects. Playback switches clocks between active clips and advances through empty gaps.

Optional `clipStart`, `trimIn`, `trimOut` fields are saved with the existing version-2 layer schema. Older projects without these fields use full sources starting at zero; existing opacity, masks, effects and animation data are retained. Source files are not modified. A shorter video ends when its source ends rather than showing a frozen last frame through the rest of the project.

Layer keyframes remain in project time: moving or trimming a clip does not move its animation keys. Source footage is still required when relinking a project on another device.

## Verification

- `node prepare-site.mjs` and `node deep-build.mjs`: repeatable production build.
- `node tests/verify-layer-timing.cjs`: source/time mapping, range clamps, minimum clip duration, drag bounds, non-video timing, JSON round trips.
- `node tests/verify-layer-editing.cjs`: browser tests in Canvas and WebGL, overlapping video opacity pixel checks, trim visibility/source offsets, actual drag and keyboard operations, undo/redo, saved settings, mobile layout, moving playback, and decoded export audio with distinct tones for each source.
- Existing analogue preservation, Distortion Wiggle and media-recovery tests run on the feature branch.

The export pipeline remains browser MediaRecorder and runs in real time. Source trim values are in seconds; cuts are subject to decoded frame and recording cadence, not frame-exact offline editing. Very short clips may need numeric entry because drag handles overlap. Device-specific codec support and memory limits still apply.
