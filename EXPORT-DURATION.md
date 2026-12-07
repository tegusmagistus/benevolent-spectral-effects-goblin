# MP4 export duration repair

Some browser MediaRecorder MP4s contain complete movie fragments but stale duration headers describing only their first fragment. A submitted file had 30.783 seconds of media while its audio/video track headers reported 4.543 / 4.509 seconds. Its movie duration was zero, and its media headers also used inconsistent time units. This explains different durations and seeking behaviour between players.

`public/export-mp4.mjs` finalises fragmented recorder output into an ordinary MP4 before download. It reads all sample timestamps, builds complete timing, sample-offset and keyframe tables, updates movie/track/media durations in their respective timescales, and puts the index before the media. It copies the encoded samples unchanged; there is no recompression or speed adjustment. Metadata is read separately and media stays in Blob slices to limit memory overhead.

Export shows **Finalising…** until this finishes. Finalisation errors are reported without downloading a partial file. MP4 imports use the same conversion before the browser reads duration, so affected earlier exports can be reopened at their full duration. Regular MP4 and other source formats retain their existing path. An unsupported fragmented source is left unchanged with a console warning; encrypted tracks, auxiliary sample groups, multiple sample descriptions and pre-existing fragment edit lists are intentionally not rewritten.

The WebM fallback also previously omitted duration metadata. `public/export-webm.mjs` now adds duration derived from block timestamps, a finite segment length, a seek header and keyframe cues. Encoded blocks and timestamps are preserved. Last-frame duration uses declared block/default timing where available; the video-only fallback uses the recorder's 30 fps cadence.

## Verification

- `node prepare-site.mjs` and `node deep-build.mjs`: repeatable production build.
- `node tests/verify-mp4-finalisation.mjs [input.mp4] [output.mp4]`: reproduces short headers with generated video, verifies every encoded audio/video packet hash and presentation timestamp, checks all final duration headers, decodes the complete output, rejects truncated data and leaves ordinary MP4 unchanged.
- `node tests/verify-export-duration.cjs`: imports a 12-second file with incorrect 4.5-second headers, seeks/plays beyond ten seconds, records six seconds, decodes it and verifies the reopened browser duration against ffprobe. Checks ordinary MP4 output when the browser supports MP4 recording.
- `node tests/verify-webm-finalisation.mjs [input.webm] [output.webm]`: verifies finite duration against packet timing, unchanged block hashes and timestamps, full decode, and truncated-data rejection.
- Existing layer, analogue and export recovery suites cover trims, opacity, audio overlap, cancellation and encoder failure.

The recorder remains real-time and can drop frames when effects exceed device capacity. This repair fixes file structure and duration metadata; it cannot recover frames never captured. Physical iOS/Android gallery applications are not available in this test environment.
