# Bowline

A browser-only video viewer with MediaPipe Full AI right-arm tracking. Video and frames are never uploaded. Clip descriptions are saved in browser storage; selected landmark samples can be exported locally as JSON. Network requests download the tracking library and model, so tracking initially requires internet access. Videos are not mirrored; right means the player's anatomical right.

Bowline aims to analyze violin technique and bow–string contact through video playback. The working layers track the arm and let a human mark bow/instrument positions on paused frames, measure projected geometry, and record exercise-specific reviews. Automatic instrument detection and validated automatic technique assessment remain future work described in `docs/technical-background.md`.

The interface uses a black theme with floating musical notes and a continuously scrolling SVG score based on the supplied arpeggio image. Two repeated score tiles form a seamless 85 BPM loop, preserving the opening rest and 32 quarter-note placements in 4/4. This is a silent visual animation. There are no decorative animation pause buttons; reduced-motion preferences stop the animation automatically. The cropped reference has no clef/key signature, so the code reproduces staff positions without assigning pitch names. VioDat access status and a prepared request are documented in `docs/viodat-access.md`; no dataset evaluation has run yet.

## Open it

In Terminal, from this folder:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000 in a current Chrome browser. Keep Terminal running; Ctrl+C stops the server. No Node or package installation is needed. Opening index.html directly is not supported because this app uses JavaScript modules.

For a fresh checkout, install the optional video-preparation tool with `python3 -m pip install av`, then restore the licensed demos with `python3 scripts/download-demos.py` before starting the server. The preparation scripts create playing-only silent H.264 MP4s: the fiddle source at 3–77 seconds (74 seconds, 480p) and the museum source at 100–165 seconds (65 seconds, 720p). Opening fades, interviews, and non-playing outros/end cards are excluded from the loaded excerpts. The current local workspace already contains the prepared files. PyAV is only needed to prepare that asset, not to run the browser app. Personal videos and dataset files remain excluded from Git.

## Try it in small steps

### Built-in tracked demos

Both cards under “See tracking in action” automatically start actual muted, looping CC BY 3.0 video after the shared tracking model is ready. Their canvases show live predictions. Native video controls remain available if autoplay is blocked. The inspection buttons load a selected clip into the larger looping player below. The second example is now Luisa Brown’s 720p Stroh violin performance from St Cecilia’s Hall, with a clearer seated view of the complete bowing arm. Source, author, license links, and modifications are shown on the page and recorded in `media/ATTRIBUTION.md`. These are openly licensed recordings, not copyright-free recordings or labeled scale exercises.

The measurements panel shows right-arm points above the visibility threshold, the projected elbow angle, and normalized wrist position. The angle uses original image dimensions to account for aspect ratio. Measurements clear on seeking and are withheld where required points are uncertain. They are for observing movement and comparing selected moments; they do not establish correct technique, pressure, sound quality, or anatomical 3D angles. The former concert close-up was removed because it cropped the elbow out and produced misplaced predictions. Model visibility is not an accuracy score; even clear examples still require review.

`inline-demos.js` connects each looping card video to its own `VideoOverlay`. `pose-model.js` shares one Full model download and detector across the cards and inspection player. `pose-quality.js` uses one policy for markers, measurements, and sample flags: finite coordinates inside the image, visibility at least 0.65, and presence at least 0.65 when that value is supplied. Unknown visibility is not assumed to be reliable. Low-confidence points are withheld rather than filled in. `demo-clips.js` loads an inspection demo as a local File and sends it through the same change event as the file picker, so video loading, pose capture, and cleanup share one path. `arm-metrics.js` turns predicted coordinates into the displayed image measurements. Videos stay local after loading; they are never uploaded for tracking. Binary videos are ignored by Git, so another checkout needs the two local media files from the credited sources.

Browser integration checks are at http://127.0.0.1:8000/tests/demo-browser.html. They run both actual clips through the model, exercise pause/forward and backward seek, verify canvas/video rectangles at wide and narrow widths, check rendered overlay pixels and marker hiding, and capture a pose. A passing result checks synchronization and functionality; it does not certify joint-location accuracy against ground truth.

1. Choose a short MP4 or WebM. Look for the video and its duration. Press Play, Pause, then drag the timeline; the picture should change even while paused.
2. Enable arm tracking and wait for the model download. Look for labeled shoulder, elbow, and wrist markers. Keep one player in view, with the right arm unobstructed. Hidden or uncertain joints are intentionally omitted.
3. Pause on a clear frame, seek forward, then backward. Look for markers on the newly selected frame, not the previous pose. Resize the window from wide to narrow: each marker should remain over the same joint. Toggle Show markers to compare.

## Automatic passage analysis (no manual marks)

1. Inspect a demo or choose your own local video. Pause at the start of a clear passage with at least two seconds remaining.
2. In “Analyze a passage automatically,” choose the intended string, exercise, dynamic, and bow region. These choices are supplied by you, not recognized from the recording.
3. Choose “Analyze next 5 seconds.” MediaPipe Full samples up to 21 decoded frames at four per second. A separate local video decoder leaves the inspection frame in place. Current Chrome is required for decoded-frame callbacks. Cancel stops processing; changing the video or context cancels and clears the result.
4. Read the observed image-space elbow-angle range and wrist spread relative to the right shoulder, normalized by visible shoulder width. These describe movement and can be affected by perspective, body rotation, and model errors. Wrist spread is not bow speed or wrist-joint flexibility. Uncertain frames are excluded; too little usable evidence withholds the motion summary.
5. Read the separately labeled, linked teaching checks for the selected string. Export a local `bowline-analysis.json` report if needed. It includes model identity, sample timestamps, confidence policy, context, raw selected landmark predictions, observations, and source links. It contains no video/images, and is held in memory until export. Changing context/video or refreshing clears it.

The sample-adequacy policy is at least eight usable right-arm frames, at least 70% arm coverage, and at least two seconds between first/last usable frames. This is an engineering guard, **not a validated accuracy or technique threshold**. Duplicate decoded timestamps cannot inflate the sample count. Arm segments shorter than four intrinsic image pixels are excluded as degenerate. Body-relative wrist spread additionally needs both shoulders in sufficient frames. This is a sparse passage summary, not continuous motion capture; it can miss fast events between samples.

`analyze-video.js` handles local decoding, cancellation, and the interface. `passage-analysis.js` calculates the observed motion and evidence gates. `technique-knowledge.js` contains short attributed teaching summaries. MediaPipe is the pretrained AI estimator; deterministic summaries and teaching rules are not a newly trained violin model. There is no automatic proper/improper technique verdict, bow/string detection, force estimate, or audio evaluation. G/D/A/E guidance explains relative bow-arm levels without inventing fixed per-string angles or optimal contact percentages. Web reading is **reference research, not model training**.

See `docs/technique-evidence.md` for teaching sources, capability boundaries, and the evaluation needed before a correctness classifier could be trusted. Unit checks: `node tests/passage-analysis.test.mjs`. Actual-video browser checks: `tests/passage-browser.html`.

## Review positioning and technique

1. Inspect a demo or select your own video, pause on a clear frame, then choose “Mark this paused frame” in “Check positions and review technique.” Look for cyan manual marks over the video; green markers remain the AI predictions.
2. Place the six instrument points in order: two visible bow-hair points on opposite sides of the strings, two bridge endpoints, and the same selected string at the bridge and fingerboard end. Use zoom, keyboard arrows, Alt for fine steps, and Undo to refine placement. Optional shoulder/elbow/wrist marks show pixel differences from the frozen AI estimate; these differences are not a validated accuracy score.
3. Check the projected bow/bridge angle and apparent crossing position. Degenerate lines, inconsistent bridge references, nearly parallel crossing lines, or non-crossing segments withhold the crossing measurement. These are image-space measurements: 0° means parallel image lines, and 0–100% runs from the bridge toward the marked fingerboard end. Perspective can distort both; visible overlap cannot prove physical contact.
4. Supply the exercise, string, intended bow direction, and camera view. Optional targets require a reference source and confirmation that they apply to the same camera view. Bowline compares those supplied targets, without inventing a universal correct range or automatically grading technique.
5. Save unreviewed marks, or record a named review. Confirmed positions require reviewer identity and explicit confirmation. Appropriate / needs-attention labels additionally require measured geometry and a selected string. Teacher status is self-reported. Starting another review clears the previous assessment and confirmation. This prevents an old assessment from silently carrying onto another frame.

Reviews are saved in localStorage under `bowline.reviewed-frames.v1`; export a backup as `bowline-reviewed-frames.json`. Reopening requires the identical video contents, identified using a local SHA-256 digest, and its original timestamp. The browser reads the selected file to compute this identity, which may take time for large files. Playback/seek/source changes clear manual marks from the display; saved records remain. Clearing browser data removes records, and different ports/browsers have separate storage. Exports contain points, metadata, model provenance, targets, and review statements, **no images or video bytes**. Import is not implemented. If storage fails, export before leaving.

`frame-review.js` connects paused frames, point placement, forms, storage, and exports. `review-geometry.js` computes image-space line angles/intersections and comparisons against supplied targets. It keeps human marks separate from MediaPipe predictions so reviewed examples can later support an accuracy evaluation and appropriately licensed training data. No new model has been trained and no improvement in localization accuracy has been demonstrated by adding this tool.

Run `node tests/review-geometry.test.mjs` if Node is installed. `tests/frame-review-browser.html` tests the workflow with synthetic marks on actual decoded video and the Full model; run only in an isolated browser profile because the harness clears the frame-review storage key on its own origin. Synthetic test labels are not violin training references.

## The connection file, in five sentences

`video-overlay.js` connects the video element to the transparent canvas above it.
It gives each displayed video frame to MediaPipe and selects landmarks 12, 14, and 16 for the right shoulder, elbow, and wrist.
It converts the normalized landmark coordinates to pixels using the video's original dimensions.
The video and canvas share the same rectangle, so resizing scales them together.
Pause and seek events refresh the detection, while seeking clears old markers and image mode allows backward seeks.

`MARKER_COLOR` in `video-overlay.js` controls the dots and lines. The button IDs in `index.html` connect visible controls to event listeners in JavaScript; their visible text can change without changing those connections.

## Tests and limits

### Local AI tracking upgrade

The default is now MediaPipe Pose Landmarker Full, replacing Lite. This is pretrained on-device AI, not a newly trained violin model or a cloud LLM. No API key, paid inference request, or video upload is involved. Confidence filtering withholds uncertain measurements instead of inventing replacement coordinates. The model itself does not detect the bow or strings; manual frame review supplies the image-space instrument geometry. It does not grade correct technique.

`tests/model-comparison.html` compares Lite and Full on identical frozen decoded frames from both playing-only clips. The recorded 14-frame CPU run found 39/42 usable joint estimates for Lite and 42/42 for Full using the same 0.65 confidence policy, with median inference times around 36.4ms and 37.6ms respectively. See `tests/model-comparison-results.json`. These are coverage and runtime observations on a small sample, not a ground-truth accuracy benchmark. Teacher-reviewed reference labels are still needed to measure joint-location error and validate technique feedback.

`pose-config.js` records the default model and provenance. `pose-quality.js` centralizes confidence and image-boundary checks; its policy is included with pose exports, and each sample identifies its actual detector. Mixed-model exports are not mislabeled as a single model. Existing video, loop, seek, resize, and capture behaviors remain covered by browser checks.

### Paused pose samples

Load a video, enable tracking, pause, and choose “Capture arm position.” Seek to other moments to collect more samples, then “Export poses (.json).” Each sample contains the playback timestamp and normalized image x/y predictions for the anatomical right shoulder, elbow, and wrist, plus visibility estimates and threshold flags. The export records the actual model identity on every sample and the confidence policy used. Samples are unreviewed model predictions, not ground truth. The export includes video metadata and model version, but no frames or video bytes.

Samples are held only in memory: export before refreshing or choosing another video. A new selection starts a new sample set to avoid mixing sources. These manual samples are not continuous motion recordings and are not yet linked to catalogue record IDs. The pose export has its own source metadata. Run `node tests/pose-samples.test.mjs` to check coordinate snapshots, joint mapping, visibility, frame-state guards, and serialization.

### Clip catalogue

Use “Describe a clip” to save a title, exercise, source, creator, usage terms, camera view, and notes. A video file is optional. When a playable file is selected, its filename, duration, and dimensions are included as metadata; video bytes are never stored in the catalogue. The existing localStorage key `violin-motion-lab.catalogue.v1` is retained so renaming the app does not lose saved records. Clearing browser data removes them, and another browser or localhost port has separate storage. JSON downloads now use `bowline-catalogue.json` and `bowline-poses.json`. Importing backups is not implemented yet. If storage fails, the page reports that new records are temporary and can still be exported.

Try saving a reference, refresh to check it remains, then export and open the JSON in a text editor. Records start as unreviewed and do not contain joint predictions or VioDat data. Dataset access and model training are separate future steps.

`clip-catalogue.js` turns form values into an object with `createRecord`, stores JSON with `localStorage.setItem`, and builds a downloadable JSON Blob. `node tests/catalogue.test.mjs` checks required fields, unique IDs, optional metadata, fallback categories, and JSON round trips.

`tests/overlay.test.mjs` checks the actual overlay class with a simulated video, canvas, and detector: pause, forward/backward seek, resize coordinate mapping, playback callbacks, hidden markers, absent poses, and replacement video cleanup. If Node is installed, run `node tests/overlay.test.mjs`. These are logic tests, not proof of real-video detection accuracy or browser rendering alignment; follow the manual checks above with your own clip.

Tracking runs synchronously on each presented frame and can slow playback on older devices. This first version prioritizes seek correctness over temporal smoothing. The model estimates joint locations, and occlusion by the violin or bow can reduce accuracy. It provides no technique score or medical assessment.

MediaPipe reference: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js
