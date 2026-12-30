# Bowline

A full-stack computer-vision project for exploring movement in uploaded videos. The interface has one video, one analysis action, a motion timeline, and a shoulder-relative wrist path. A violin performance is the example, not an upload requirement.

## Run

```sh
python3 server.py
```

Open http://127.0.0.1:8000 in current Chrome. Python 3.9+ is required. The browser downloads the pinned MediaPipe model initially. Pose analysis and optical flow need no paid API. Instrument recognition uses a server-side OpenAI key in the ignored `.env.local` file or `OPENAI_API_KEY` environment variable, plus available API credit. Never commit the key or put it in client JavaScript.

The current server binds to loopback. This is a working full-stack application, not a deployed public multiuser service. Existing SQLite data is preserved. Public hosting and account isolation are separate deployment work.

## Use

1. Upload a file, or try the sample. There is no filename, extension, instrument, duration, or file-size allowlist. Actual playback depends on the browser's supported codecs.
2. Play, pause, scrub, or slow the video. Anatomical right-arm markers attach automatically to usable pose landmarks.
3. Select a moment and click **Analyze movement**. The next up-to-12 seconds are sampled at approximately 12 Hz using a separate decoder; the inspection player does not move.
4. Inspect hand speed and elbow angle on the timeline, estimated hand-direction reversals, and the wrist path relative to the shoulder. Timeline, event buttons, path marker, readout, and video stay linked.
5. Download the persisted report as JSON. Under Tracking details, inspect pixel/pose disagreements or delete saved data.

No violin, no person, hidden joints, ambiguous people, a short clip, or an unavailable cloud provider does not make an otherwise playable upload invalid. Unsupported measurements are withheld rather than fabricated. Extremely short clips may not contain enough movement to estimate speed or reversals.

## Purpose of each CV component

| Component | Purpose |
| --- | --- |
| MediaPipe Pose Full | Locate the right shoulder, elbow and wrist, with the other shoulder as a scale reference. |
| Time-aware smoothing and derivatives | Measure changes across actual decoded timestamps rather than playback speed or wall-clock time. |
| Shoulder-relative coordinates | Reduce sensitivity to body translation and image scale; units are shoulder widths, not centimetres. |
| Principal-axis reversal detection | Find approximate wrist-direction changes with explicit prominence/time gates, not confirmed bow strokes. |
| Pyramidal Lucas–Kanade optical flow | Cross-check wrist movement against textured pixel patches, using forward/backward consistency. Differences link back to the source frame. |
| Cloud instrument recognition | Independently inspect visible violin and possible bowing evidence in a few actual frames, rather than guessing from arm pose or filename. |

There are no technique grades or universal correct-angle targets. All measurements are 2D and camera-dependent. Smoothing and engineering thresholds are not validated anatomical or musical standards. Optical-flow agreement is not proof that a landmark is correctly placed.

Instrument recognition automatically checks up to four snapshots after upload and checks the analyzed passage when an earlier successful check covers a different part of the clip. Duplicate decoded timestamps are removed; even a single-frame clip can be checked for instrument presence. A bowing estimate requires evidence across multiple moments and never establishes sound, force, tone, or physical string contact. Results are yes/no/uncertain, scoped to sampled frames. Cloud failure is unavailable, never an invented no-violin result. A no-violin result keeps general movement analysis enabled. No paid loop runs during ordinary playback.

## Full-stack data flow

`motion-app.js` decodes and analyzes video locally, then POSTs a media-free report to `/api/motion-reports`. `server.py` validates it and stores it in SQLite (`data/bowline.sqlite3`). GET retrieves the original persisted JSON for download; PUT attaches a delayed instrument result only to the same source identity; DELETE removes it. The browser's per-load source ID prevents stale results from following a different upload.

`/api/instrument-detection` is a separate bounded, server-side request. It sends JPEG snapshots to OpenAI `gpt-5.4-mini` with structured output and `store: false`. Credentials never reach the browser. Successful text classifications are cached under ignored `data/instrument-detection/`; Bowline does not write the submitted image/video bytes to disk. OpenAI's own data policies still apply to cloud requests. Reports may contain filenames, pose coordinates and visual observations. Local host/origin checks and size limits protect writes.

## Code map

- `motion-app.js`: upload, playback, analysis orchestration, plots, linked inspection and persistence.
- `video-frames.js`: independent decoded-frame sampling and bounded snapshot preparation.
- `motion-analysis.js`: normalized paths, time-aware speed, angles and movement events.
- `optical-flow.js`: sparse pyramidal Lucas–Kanade and forward/backward checks.
- `video-overlay.js`, `pose-model.js`, `pose-quality.js`: real-frame pose inference and aligned markers.
- `instrument_detection.py`: visual instrument/bowing classification, uncertainty, cache and provider failures.
- `motion_store.py`, `server.py`: validation, SQLite persistence and HTTP API.
- `hero-score.js`: fast, contiguous decorative score; OS reduced-motion is respected.

Old comparison, teacher-reference, manual-review and grading UI modules are retained as archived work but are not loaded by the current page. The previous comparison showcase is also archived and is not presented as a demonstration of this new workflow. The pending external-footage permission draft has not been sent, and that footage is not used.

## Verification and limits

- Synthetic motion tests cover time deltas, normalization, scaling/translation, gaps, duplicate timestamps, multiple people and reversal evidence.
- Synthetic optical-flow tests cover known displacement, disagreement, low texture and absent evidence.
- 27 mocked instrument tests cover valid/uncertain/non-violin states, one-frame inputs, output evidence, missing keys, credit failure and caching. These are not a classifier accuracy evaluation.
- 6 store/API tests cover real SQLite round trips, source-bound updates, deletion, media rejection and cross-origin rejection.
- Chrome integration uses actual MediaPipe inference, optical flow, decoded sample footage, a generated no-person clip, and explicitly mocked instrument outcomes. See `tests/motion-browser-results.json`.
- A real 12-second sample passage produced 145 usable arm poses. Optical flow found 95 agreeing and 9 differing checks; 40 were withheld. Those counts describe this smoke test, not independently measured pose accuracy.
- Live instrument recognition now works with funded API credit: the authorized violin sample returned violin present / possible bowing; a generated blank scene returned no violin / no bowing. These two smoke checks are not a representative accuracy evaluation. See `tests/instrument-live-results.json`. The earlier credit-exhaustion run is retained in `tests/motion-live-results.json` as historical evidence.

## Sample and licensing

The current workspace contains the authorized silent Katy Adelson sample. Restore optional sample assets in a new clone using the scripts documented in [media attribution](media/ATTRIBUTION.md). The performance is licensed CC BY 3.0, not public domain. Source, changes and credits are linked in the app. No new external music recordings were downloaded for this version.
