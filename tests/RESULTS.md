# Verification

## Two-teacher principle-based coaching — December 26, 2026

Read public written lessons by Heather Kaye and Zlata Brouwer and mapped their principles to three scoped coaching checks: elbow coordination, intended-string arm level, and bow-path/sounding-lane review. No lesson recordings, paid course content, invented teacher grades, or new training data were used. Both teacher identity and source URLs are present in the app and saved reports, with explicit non-endorsement/non-validation metadata.

Coaching unit checks passed for source identity, three-card scope, elbow evidence, shoulder-relative level extrema, selected string/exercise/region/dynamic prompts, short/missing/ambiguous data, translation invariance, and manual geometry feedback. Existing reference and assessment logic checks passed. The synthetic engine audit still passed 34/34 and intentionally reports overall technique grading as unvalidated, with zero independent teacher labels.

Actual-browser checks passed all 23 upload/analysis/history checks, including six canonical lesson links, three focused coaching cards, source names, recorded non-validation metadata, evidence seeking, persistence, and database recovery. All 21 retained manual-review browser checks passed, including sourced geometry feedback in exports.

The change does not add a universal joint-angle target, infer pressure/tension/tone from arm positions, or treat intentional contact/string changes as mistakes. Healthy result views are consolidated to three coaching cards; quality problems remain visible. Recorded legacy reports are not silently given new teacher attribution.

## Explicit technique-validation audit — December 26, 2026

The local analysis database contained zero saved reports and zero independent teacher reviews at audit time. No independent landmark-ground-truth evaluation was available. Therefore overall technique grading is NOT VALIDATED; teacher accuracy and spatial error are unavailable, not 0% or 100%.

The isolated browser audit passed all 34 synthetic engine checks, including 576 coordinate corner perturbations and invariance/abstention/context cases. These tests validate mathematical/rule behavior only. They do not run MediaPipe or establish real-world grading accuracy. Current code and input metadata are fingerprinted in validation/latest-report.json.

Eight evaluator unit tests passed for confusion arithmetic, abstention and zero-denominator handling, teacher disagreement, preserved unreviewed cohort counts, false reassurance, unassessable-case overreach, source/criterion/blinding rejection, duplicate reviews, calibration-source overlap, and suppression of independent-case intervals for repeated/unknown participants. Synthetic label tables are not teacher training/validation data.

The audit command deliberately exits 2 while grading is unvalidated; --report-only is diagnostic and does not change that conclusion. Independent, qualified, blinded teacher reviews and matched landmark ground truth remain external evidence requirements. No positive validation badge, fabricated labels, accuracy claim, or user-facing feature was added.

## Foreground captioned walkthrough — December 25, 2026

Created a real screen-recorded, 40-second walkthrough from an isolated Bowline session using the existing licensed Swallowtail Jig sample. It demonstrates the local file-input path, play/pause/scrubbing, intended context, actual 61-frame analysis (timing compressed), feedback meanings, evidence jumps, actual SQLite save/reopen, export location, and the optional blank teacher-reference/manual-review controls. No fabricated positive grade, teacher approval, audio, or background music was added. Burned captions, nine VTT cues, a text transcript, and source/license attribution accompany the film.

PyAV inspection confirmed H.264, 1280×800, 24 fps, exactly 960 frames / 40 seconds, and no audio stream. Exact-time frames from the upload, feedback, history, reference, and advanced-review scenes were visually inspected. The MP4 uses fast-start metadata. Published video/poster/captions are versioned; the raw browser recording and captured frames are build intermediates.

Seventeen actual-browser checks passed for foreground ordering, native controls, click-to-play behavior, duration/dimensions, playback/pause, seeks to 17/33/5 seconds, complete caption timing, transcript and attribution, upload navigation, narrow layout, and interface motion rules. Results are in walkthrough-browser-results.json.

The first playback test exposed the static server’s missing byte-range support. Public MP4/WebM GETs now support bounded single ranges and suffix ranges, with private-path checks retained and invalid/multiple/out-of-bounds ranges rejected. Five backend test groups passed, including exact prefix/middle/suffix bytes and 416 responses. This change makes native tutorial scrubbing reliable without fetching the whole file into a script.

## Conditional reference grading and denser evidence — December 25, 2026

Added a separately scoped projected-elbow reference comparison for slow single-string middle-bow practice. No range or coordinate tolerance is supplied by default. Within-reference, sustained same-side outside-reference, boundary-overlap review, isolated/alternating excursions, and explicit abstention cases passed deterministic unit checks. Exhaustive corner perturbations of six joint coordinates at several known angles remained inside the computed sensitivity intervals. These are geometric/rule tests, not measurements of AI localization error or teacher agreement.

Reference gates passed for identity/approval/context requirements, slow-task confirmation, dense/continuous evidence, unknown or multiple-person identity, malformed/conflicting timestamps, unstable projected segment lengths, and inadequate coverage. Shared evidence validation now drives both passage summaries and judgments. The live overlay test passed multiple-person withholding along with pause, seek, resize, hidden/absent landmarks, and source reset.

MediaPipe Full now checks up to two people and records detected person counts per sample. Actual-browser checks confirmed detection of two copies of an actual decoded violin player and withholding rather than an unsupported grade on a mismatched exercise. The browser also checked reference provenance in exports/SQLite, restored settings, and fresh-approval requirements. All 13 reference-browser checks passed, including fresh approval on a new video, editing limits, and expanded narrow layout. See reference-browser-results.json. These test references are explicitly synthetic and are removed from the isolated test database; they are not teacher-labeled examples.

The actual-model passage suite passed both prepared videos at 12 Hz / 61 samples per five-second passage, including decoded-frame timing, cancellation, source/context invalidation, provenance, and empty-image abstention. See passage-browser-results.json. Denser sampling exposed different angle extrema than the earlier four-Hz runs; that demonstrates sampling sensitivity, not improved model accuracy. Twelve Hz can still miss fast events.

A complete violin-technique correctness classifier remains untrained and unvalidated. Reference comparisons are conditional on a self-reported teaching source and an assumed coordinate tolerance. Neither a comparison result nor model coverage establishes physical bow contact, tone, force, tension, or overall technique correctness.

## Upload-first assessment and SQLite history — December 23, 2026

Integrated the three agents’ interface, local backend, and evidence-review work. Unit checks passed for timestamped elbow extrema, explicit tracking/temporal gaps, short/duplicate/degenerate evidence withholding, passage geometry, and explicit abstention from unsupported correctness claims. JavaScript syntax, unique HTML IDs, and whitespace checks passed.

Four Python backend test groups passed: report save/list/get/delete, invalid and cross-origin requests, private static paths, and host/payload/depth/numeric limits. SQLite persistence is isolated from private video bytes, and data/ remains excluded from Git and static serving. The backend is loopback-only and has no production multiuser authentication.

Real-time Chrome integration checks use personal-file selection through the same File input as a user, actual Full inference, automatic overlay activation, timestamped evidence seeking, database save/reopen after reload/delete, and exact-source verification. A different video with the same filename cannot receive the old evidence. All 20 end-to-end checks passed, including database-outage fallback and recovery. The saved report contains model predictions and content identity, not media payloads. Results are in judge-backend-browser-results.json.

The passage, live-demo, and retained advanced frame-review browser suites passed again. Duplicate raw-pose/catalogue UI and startup calls were retired; their original modules/tests are retained as legacy reference and old browser records are not deleted. Upload and analysis precede demonstrations, advanced marking is collapsed, desktop layout was visually inspected, and narrow-layout checks passed.

The assessment verdict remains review-needed or insufficient-evidence. This is timestamped evidence review, not a trained proper/improper violin-technique classifier. No teacher-accuracy validation, new model training, automatic physical contact assessment, or public deployment is claimed.

## Automatic passage analysis and sourced string guidance

Unit checks passed for projected elbow ranges, shoulder-normalized wrist spread, explicit user-selected context, linked G/D/A/E guidance, and evidence withholding on missing, duplicate, short, low-confidence, or degenerate samples. Syntax, unique HTML IDs, and whitespace checks passed.

Real-time Chrome passed 31 browser checks: automatic analysis on both actual demo clips with Full, 21 presented-frame samples per passage, matching requested/decoded frame times, changing measured arm geometry, preserved inspection time, sources/provenance in exports, no media payloads, context invalidation, insufficient remaining duration, cancellation during sampling, context/source changes during processing, and a negative inference check on an empty image. The empty frame yielded no motion conclusions. See `passage-browser-results.json` for results and descriptive measurements. Intended strings in these tests are supplied context, not ground-truth labels for the demo music.

The live-demo suite and manual frame-review suite passed again after integration, covering looping, actual model overlays, pause/seek/resize, capture/export, annotation zoom and placement, saving/reopening, persistence, and source isolation. The new section was visually inspected in the full rendered desktop page.

These tests verify functionality and evidence guards, not improved localization accuracy or agreement with violin teachers. No model was trained on web pages or performance footage. General teaching guidance is separate from detected observations, and no automatic technique correctness grade is claimed.

## Manual positioning and attributed technique reviews

Passed geometry unit checks for original-image aspect ratio, known line angles and crossings, degenerate/parallel/non-crossing segments, bridge calibration, client-coordinate mapping after resize, contextual target gates, and manual-versus-AI pixel differences. JavaScript syntax and whitespace checks passed.

Real-time headless Chrome passed 20 review-workflow checks using actual decoded demo video and MediaPipe Full, with explicitly synthetic manual points: point placement, zoom, narrow-layout alignment, unchanged normalized measurements, keyboard adjustment/undo, target comparisons, rejected unattributed confirmation, local persistence, hash-bound source identity, export without media payloads, frozen AI provenance, playback clearing, original-frame reopening, new-revision confirmation reset, reload persistence, and source isolation. Results are in `frame-review-browser-results.json`. The harness uses an isolated profile and removes its synthetic records; these are not training labels or expert violin references.

The existing live-video suite passed again for both inline demos and the inspection player, including inference, loops, pause, forward/backward seek, resizing, and pose exports. Desktop review-section layout was visually inspected. This verifies functionality and synchronization, not improved model localization accuracy, physical bow/string contact, or validated automatic technique assessment. Human marks, reviewer statements, and AI estimates remain separate.

## Full on-device AI and shared confidence policy

The default detector is now MediaPipe Pose Landmarker Full. A paired CPU comparison analyzed the same 14 frozen decoded frames from both playing-only clips with Lite and Full. With identical visibility/presence thresholds (0.65) and in-frame checks, Lite returned 39/42 usable right-arm points and Full 42/42. Median observed inference times were 36.4ms and 37.6ms respectively. Raw points and timings are in `model-comparison-results.json`. This measures coverage/runtime, not ground-truth localization accuracy. Full-rendered snapshots from both clips were visually reviewed.

Actual browser integration passed for default Full inference, both looping inline videos, playing-only durations, inspection playback, paused stability, forward/backward seeks, narrow/wide alignment, marker hiding, capture, and export. The export check verifies both root and per-sample model identity plus confidence-policy provenance without writing a test download. Results are in `demo-browser-results.json`.

Regression checks passed for overlay synchronization, shared confidence gating (including unknown visibility, optional presence, invalid/off-screen coordinates), angle calculation, catalogue, and pose exports. Mixed-model exports are not mislabeled as a single model. The Full model asset URL returned HTTP 200. No LLM service, video upload, paid inference request, fine-tuning, or VioDat training was introduced.

## Playing-only demo clips

Swallowtail Jig now loads `jig-performance.mp4`: source seconds 3–77, excluding the opening fade and non-playing outro/end cards. The prepared clip is 74.007 seconds at the original 30000/1001 FPS, 854 × 480, with no audio stream. The museum demo remains its already trimmed 65-second, 1280 × 720 performance excerpt from source seconds 100–165.

First and final decoded frames of both prepared assets were visually inspected and show active performance. The actual-browser suite passed both expected-duration checks, advancing inline videos, live overlays, looping, paused stability, forward/backward seeks, wide/narrow alignment, hidden-marker clearing, and pose capture. Current raw results are in `demo-browser-results.json`. Download/preparation setup was also checked with the existing local assets.

## Clearer second demonstration

Replaced the cropped concert recording with a continuous seated performance excerpt by Luisa Brown from St Cecilia’s Hall. The excerpt covers source timestamps 100–165 seconds, retaining 1280 × 720 resolution and using silent H.264 MP4 for compatibility. Full framing was visually checked at source timestamps 100, 110, 120, 130, 140, 150, 155, and 160 seconds before selecting it.

Actual MediaPipe review at 12 excerpt timestamps (5 through 60 seconds, every 5 seconds) returned all three right-arm points above the visibility threshold, with changing estimated angles. Rendered tracked frames at 10, 30, and 60 seconds were visually reviewed; raw observations are in `replacement-video-review.json`. These are sampled predictions, not a guarantee of accuracy on every frame.

The end-to-end browser suite passed again for both inline videos and the inspection player: live overlay pixels, advancing playback, looping, pause, forward/backward seek, wide/narrow alignment, hidden-marker clearing, and pose capture. Results are in `demo-browser-results.json`.

During review, HTTP media seeks on the simple local server could expose stale frames because it lacks byte-range support. Inline demos now fetch into local blob URLs, matching the inspection player. The overlay also rechecks every newly presented frame even if `seeked` already processed the same playback timestamp; a regression assertion covers that case. No video is sent to an inference service.

## Bowline continuous demos and technical background

Actual-model real-time Chrome checks passed for both inline videos automatically playing muted with nonempty live canvas overlays, continuing to advance, restarting after reaching the end, and retaining playback after looping. The larger inspection player also loops selected demos. The same run passed the existing paused overlay, forward/backward seek, resize, marker visibility, and capture checks.

The rendered page title is Bowline, no decorative animation button or eyebrow heading is present, and the repeated SVG score tiles have a changing horizontal transform. Raw results are in `demo-browser-results.json`. The first attempt checked markup before modules initialized; the test now waits for module initialization.

Technical-background text distinguishes the implemented arm tracker from planned bow/instrument landmarks, apparent contact geometry, and exercise-specific teacher-reviewed technique feedback. No bow–string detector, correctness classifier, VioDat evaluation, or training result is claimed.

## Reference arpeggio hero

Rendered and visually inspected the SVG score in headless Chrome: five staff lines, 4/4, quarter-note = 85, opening rest, 32 quarter-note placements matching the supplied crop, ledger lines, and barlines. Confirmed the animation button and eyebrow heading are absent. JavaScript syntax and whitespace checks passed. A simulated animation-clock check verified the playhead position and single-note highlight at five seconds, the opening rest after looping, and no scheduled animation under reduced motion. The crop provides no clef or key signature; the implementation reproduces visual staff positions without assigning pitch names.

## Licensed video demos — actual browser verification

Both Wikimedia Commons CC BY 3.0 clips were downloaded and tested in isolated, real-time headless Chrome with the actual MediaPipe Lite model. This supersedes the earlier browser-unavailable limitations below for the behaviors exercised here. The first virtual-clock test timed out before video decoding; running with real time resolved that test limitation.

Passed: decoding both videos, visible model predictions, nonempty rendered overlay, stable paused canvas, seeks to 15s then 30s then backward to 10s, matching video/canvas rectangles at wide and narrow widths, clearing hidden markers, and capturing a paused pose. The checks use real inference, not mock landmarks. Raw observations are in `demo-browser-results.json`.

At 15/30/10 seconds, the fiddle clip had 3/3/3 points above the model visibility threshold. The concert clip had 1/0/3. Visual review of both rendered 10-second frames found the fiddle arm placement plausible, but the concert elbow is outside the image and predicted joints are misplaced despite the threshold. Accordingly the concert demo is labeled as a failure example. These checks do not measure ground-truth accuracy, and visibility is not an accuracy score.

All existing overlay, catalogue, and pose-sample logic checks passed again, as did new image-angle checks for aspect ratio, uncertain/missing points, and degenerate arm segments. `git diff --check` passed. No model was trained and VioDat was not used.

## Black theme and musical notes

Updated app passed a JavaScript syntax check. VM checks passed for animation pause/resume and reduced-motion initialization; static checks confirmed unique HTML IDs, black background, balanced CSS blocks, and both note keyframes. The local server responded HTTP 200. Visual rendering could not be inspected because the browser host remains unavailable. No VioDat footage was downloaded and no dataset evaluation was run; access and licensing status are in `docs/viodat-access.md`.

## Paused pose samples

Passed VM-based checks for right-arm landmark mapping, saved coordinate isolation from later live changes, low-visibility flags, rejection during playback/seeking or with stale/disabled tracking, and JSON export metadata. The updated app passed a syntax check. Real-browser save/download interactions and real-video frame alignment remain unverified because browser access is unavailable.

## Clip catalogue

Record validation, whitespace trimming, unique IDs, unreviewed labels, optional video metadata, category fallbacks, and JSON serialization round trips passed in the Node tool's VM context. The updated app also passed a JavaScript syntax check. Browser form interaction, download behavior, and persistence across refresh still require manual verification; browser access is unavailable in this session.

Overlay logic checks passed on December 21, 2026 using the Node execution tool and a VM context with simulated video/canvas/resize APIs. The production class and assertions from overlay.test.mjs were executed; module imports were adapted for that execution tool.

- Pause preserves coordinates.
- Seeking clears stale markers.
- Forward and backward seeks detect the current frame.
- Resize maps normalized coordinates to the resized video and keeps marker size consistent.
- Playback processes a new frame.
- Hiding markers, missing poses, and resetting the source clear the canvas.

The pinned MediaPipe 0.10.21 module URL returned HTTP 200.

Real browser playback, model initialization, actual joint detection, and visual alignment remain unverified: the computer/browser host was unavailable. Follow the README's three manual steps with a real clip before relying on alignment. Logic checks do not substitute for those checks.

## Cloud review integration

- 12 Python cloud tests passed: frame/context bounds, JPEG validation, ordered timestamps, no invented timestamps or numerical grades, abstention, quota handling, mocked success and media-free result caching.
- 13 Chrome UI checks passed with real decoded frames and explicitly mocked quota responses. Each sample submits different actual footage at 10–15s, keeps its instrument context, and displays errors without fake results. Personal upload uses the same cloud route.
- 8 existing independent-validation evaluator tests passed.
- Real OpenAI key authentication passed. The first real eight-frame Jig review returned HTTP 429; a follow-up diagnostic confirmed `credit_balance_exhausted`. Successful live cloud inference has NOT passed; no cached demo grades were created. Stroh live inference was not attempted after the provider error.
- The interface remains video-first with expandable explanations. Cloud inference is wired through the server; hosting/database migration is not complete.

## Current comparison page

The main page now loads `compare-app.js`, replacing the old analysis/dashboard interface. Old workflow browser results describe the archived interface, not the current page.

19 real Chrome checks passed in `comparison-browser.html`: both sample videos decode; actual MediaPipe Full tracking starts; a replacement personal upload loads; identical frames give matching angles; canvas dimensions and paused model coordinates match; mobile width avoids overflow; resizing retains overlay alignment; start offsets persist through linked seeking; slow motion affects both videos; playback remains synchronized; pause freezes both; toggling tracking clears/restarts overlays; a comparison PNG downloads; no cloud API requests occur.

HTML nesting, unique IDs, JavaScript syntax, and whitespace checks passed. Desktop and mobile layouts were inspected. These checks validate software behavior, not pose accuracy or good technique.

## Faster hero and 15-second showcase

The arpeggio is directly beneath the header, flows 2.5× faster, and uses four contiguous compact tiles. The score’s displayed musical tempo and vertical note placements remain unchanged. Reduced-motion disables decorative motion; there is no animation pause button.

15 real Chrome showcase checks passed: top placement, travel speed, loop coverage, actual movement, video dialog opening/playback/close, comparison pausing, 15-second metadata, standard video controls, reduced-motion behavior, and phone layout. The current comparison interface is shown with actual sample videos and real MediaPipe overlays. The film is 1280×800 H.264 at30fps, silent, and closes with the Bowline text wordmark. Sample credits are available beside its player. No generated technique grades or new music were added.

## Current single-video motion app

The main page now loads `motion-app.js`. Comparison, grading, teacher forms, old cloud coaching, and the comparison showcase are archived and are not part of this interface.

- 28 Chrome integration checks passed using actual MediaPipe inference, optical flow, decoded footage and a generated portrait/no-person video. They cover generic filename/MIME uploads, no subject gating, analysis, cancellation, non-violin processing, timeline jumps, normalized paths, resizing, playback, slow motion, SQLite storage, data download/deletion, uncertainty and provider failures. Classifier outcomes are explicitly mocked for this suite.
- 26 instrument-detector validation/mocked-provider tests passed, including one-frame presence, temporal bowing evidence, non-violin/uncertain states, cache handling and credit failures. This does not measure classifier accuracy.
- 6 Python report/API tests passed, including real HTTP/SQLite round trips, same-source updates, source mismatch rejection and origin protection.
- Synthetic motion tests passed for normalization, time-aware smoothing, irregular cadence, gaps, seeks, duplicate timestamps, ambiguity and movement reversals. Synthetic Lucas–Kanade tests passed for known pixel displacement, model/flow disagreement, low texture and missing input.
- A real production-server smoke check processed 145 usable poses over a 12-second sample. Pixel-flow checks: 95 agree, 9 differ, 40 withheld. The report saved successfully and only that test report was deleted afterward.
- The live OpenAI instrument call remains blocked by exhausted API credit. The UI reports unavailable and leaves motion analysis working. No live classifier-success or accuracy claim is made.
- Desktop/mobile layouts were inspected, and the fast hero/reduced-motion behavior is retained. The app and database are running locally; public multiuser hosting has not been deployed.

## Funded instrument API smoke check

After API credit was added, the real sample request completed successfully and identified a visible violin with possible bowing. A generated blank scene completed successfully with no violin and no bowing. The positive result was reused from cache on the follow-up run; blank-scene recognition used the live model. Model: gpt-5.4-mini-2026-03-17.

The first blank-scene attempt exposed a response-validation issue: absence may legitimately have no object-evidence timestamps. Positive observations still require supporting sampled timestamps; absence now keeps its empty evidence list while the response records the actual checked frames separately. A regression test was added; all 27 instrument tests pass. This does not establish general classifier accuracy. See tests/instrument-live-results.json.
