# Bowline

Bowline lets you select your own violin clip, inspect AI-estimated right-arm motion, analyze a five-second passage, and save its evidence and feedback in a local SQLite database. The black, monospace interface keeps upload and analysis first, with licensed demonstrations and advanced instrument annotation below.

## Run

```sh
python3 server.py
```

Open http://127.0.0.1:8000 in current Chrome. Python 3.9+ is required; no Python packages, Node, paid API key, or cloud inference service is needed. Keep the server running. Stop an older server using port 8000 before starting this one. An alternate port is supported with `python3 server.py --port 8002`.

The browser initially needs internet to download the pinned MediaPipe library/model. Video and image frames stay in the browser. Pressing **Save this analysis** sends only the report, selected landmark coordinates, model provenance, exercise context, and local video identity to your local server. It writes `data/bowline.sqlite3`, excluded from Git. The server binds to loopback and has no accounts; this is a local application, not a production public multiuser service. See [backend details](docs/backend.md).

For a fresh clone, restore the optional licensed demos with `python3 scripts/download-demos.py`. Preparing the playing-only MP4s requires optional PyAV (`python3 -m pip install av`). The current workspace already contains them. Media attribution and alterations are in [media/ATTRIBUTION.md](media/ATTRIBUTION.md); those recordings are CC BY 3.0, not public domain.

## Use it

1. **Choose a video.** Play, pause, or scrub to a clear passage. Keep one player and the full bowing arm visible.
2. Choose the intended string, exercise, dynamic, and bow region, then **Analyze technique**. The string and intention are your selections; the body model does not infer them. Analysis automatically enables the visible arm overlay.
3. Read the timestamped checks under **Review these moments**, or the request to record a clearer passage. **View …s** jumps to evidence in the original selected video. This separates actual observations, tracking problems, and capabilities that cannot be assessed.
4. **Save this analysis** to SQLite or export JSON. History survives page reloads; open a saved report without the video, or select the identical file to use its evidence links. Matching filenames alone are insufficient: a locally computed SHA-256 digest binds evidence to the file contents.
5. **Delete** removes a database report. Clearing browser data does not remove SQLite records. JSON exports remain separate backups. Importing JSON backups is not implemented.

The short teaching checks are collapsed under **String guidance and teaching sources**. Advanced manual instrument annotation remains available for reviewed bow-hair, bridge, and string marks; it does not run automatically. The duplicate raw-pose sampler and descriptive catalogue were removed from the interface and startup path. Their old source modules, tests, and existing browser-storage data are retained for compatibility/reference; the app no longer loads them.

## Forty-second walkthrough

The first section of the page contains a real, captioned screen-recording tour. It shows selecting the licensed Jig sample as a local file, playback and seeking, intended context, actual analysis (sped up), feedback meanings, timestamp jumps, saved history/export, and the optional teacher-reference/manual-review tools. The film is silent, click-to-play, seekable, and includes English captions, a text transcript, and sample attribution. It does not imply that the app produces validated overall technique grades.

Published assets: `media/bowline-quickstart.mp4`, `media/bowline-quickstart.jpg`, `media/bowline-quickstart.vtt`, and the scene manifest. These are versioned so the guide works even on a checkout without the large sample-video assets.

To reproduce the recording on this Mac, use `python3 scripts/record-walkthrough.py` with Chrome installed and the local sample restored, then `python3 scripts/finish-walkthrough.py` with optional PyAV installed. The recorder uses a temporary profile/database and local port 8002 and a temporary Chrome debugging port; it does not read personal saved reports. It caches captured frames under the system temporary directory for `python3 scripts/record-walkthrough.py --render-only` retries. Asset preparation is optional and is not needed to run the site. `tests/walkthrough-browser.html` checks decoding, duration, play/pause/seeking, caption cues, source credit, upload navigation, and narrow layout.

## What the assessment can establish

MediaPipe Pose Landmarker **Full**, versioned through `pose-config.js`, estimates anatomical right shoulder, elbow, and wrist. `pose-quality.js` withholds uncertain/off-image points. IMAGE mode supports arbitrary seeks and sharing a detector across videos. No hidden smoothing invents replacement points.

`analyze-video.js` uses a separate local decoder, leaving the inspection frame paused, and samples up to 61 presented frames over five seconds. `passage-analysis.js` calculates image-space elbow ranges and wrist spread relative to the shoulder. The adequacy policy requires at least eight usable arm frames, 70% coverage, and two seconds of usable span; segments shorter than four intrinsic image pixels are excluded. These are engineering guards, not validated accuracy or technique thresholds. Twelve samples per second can still miss fast events. The model checks for up to two people and withholds ambiguous arm estimates instead of selecting a player silently.

`technique-judge.js` turns that evidence into timestamped review checks and next steps. **It is an evidence-review engine, not a trained correct/incorrect violin technique classifier.** It never calls a passage correct simply because tracking succeeds. Tracking gaps are not player faults; elbow-angle extrema are not universal mistakes. It abstains on bow alignment/contact, force, tension, tone, and other properties the available landmarks do not measure. See [assessment scope](docs/judge.md) and [teaching sources and validation requirements](docs/technique-evidence.md).

Teacher-reviewed examples of specific faults, licensed footage, and held-out-player evaluation are still needed to train and validate automatic correctness grading. No VioDat footage has been downloaded or used for training; access status remains in `docs/viodat-access.md`. No spatial-accuracy improvement is claimed from the new report layer.

## Teacher-informed practice checks

The analysis now applies published lesson principles from **Heather Kaye** and **Zlata Brouwer** to three focused result cards: coordinated elbow action, arm level for the intended string, and bow-path/sounding-lane review. Each card connects the principle, observed evidence (when available), and one practice action to its actual teaching source. Prompts respond to the intended string, exercise, bow region, and dynamic.

`teacher-coaching.js` implements these rules. Shoulder-relative elbow levels and image-space elbow angles are measurements, not universal correct poses. Manual instrument marks receive sourced geometry feedback. Bow contact and tone remain unassessed by the body model. The teachers have not reviewed or validated Bowline, and public lessons are not training labels. See [the source-to-rule mapping](docs/teaching-rules.md).

## Optional reference-based grading

Open **Compare with a teacher-supplied reference range** inside the analysis settings. This compares only the projected elbow angle during slow, separate strokes on one open string in the middle of the bow. Select the intended string, open-string exercise, middle bow, and an explicit dynamic. Supply the teacher/reference identity, image-space angle limits, and an assumed coordinate tolerance in original-video pixels. Confirm the teaching source, matching player/fixed camera, and slow exercise. No angle range or error tolerance is prefilled.

The result can be **within reference**, **outside reference**, **needs review**, or **comparison withheld**. It is not an overall technique grade. Within-reference requires every assessed angle's sensitivity interval to fit inside the supplied range. Outside-reference requires at least four same-side samples spanning at least 0.25 seconds, with no gap exceeding 0.13 seconds. A brief excursion, alternating sides, or an interval that overlaps a limit produces review-needed rather than a pass/fail conclusion.

Grading additionally requires at least 24 usable frames, 90% coverage, a two-second span, an effective rate of eight Hz or better, no gaps over 0.25 seconds, explicit one-person evidence, no malformed/conflicting frames, and reasonably stable projected arm lengths. Projected segment-length changes over a 1.6 ratio withhold comparison because perspective or tracking may invalidate it. These thresholds are conservative engineering choices, not teacher-validated performance criteria.

The coordinate tolerance is a **sensitivity assumption**, not the model's verified localization error or a statistical confidence interval. The engine computes a conservative angular interval conditional on that tolerance. Teacher approval and camera/player matching remain self-reported; an inappropriate reference can still give a misleading comparison. Bow contact, bow force, tension, tone, and overall correctness remain unassessed.

Changing a video, reopening a saved report, or editing context/reference values resets the relevant confirmations before another comparison. Saved reports retain their original reference, assumptions, version, and measured evidence; reopening does not silently approve the reference for a new recording. Legacy sparse reports with no person-count evidence cannot receive a new reference grade.

`reference-grading.js` contains the comparison rules, and `pose-evidence.js` provides shared frame validation for summaries and assessments. `tests/reference-grading.test.mjs` checks synthetic boundary and failure cases, including coordinate perturbations; those fixtures are not teacher-labeled violin examples. `tests/reference-browser.html` verifies the real-model interface, persistence, and withholding behavior. No real-world grading accuracy has been established.

## Code map

- `app.js`: video loading, playback controls, model activation, and setup.
- `video-overlay.js`: gives each displayed frame to the model; maps normalized right-arm points into a canvas sharing the video rectangle; updates on pause and seek; redraws on resize.
- `analyze-video.js`: passage decoding, cancellation, report display, and evidence links.
- `technique-judge.js`: evidence checks, teacher-informed coaching, and explicit abstentions.
- `teacher-coaching.js` / `technique-knowledge.js`: context-specific practice checks and the two named teaching sources.
- `analysis-store.js`: save/open/delete history using the same-origin API.
- `server.py`: static server, validation, SQLite API, and local access boundaries.
- `video-identity.js`: cached local file identity shared by analysis and manual review.
- `frame-review.js` / `review-geometry.js`: optional manual annotations and projected geometry.

The flowing arpeggio, floating notes, and black monospace theme are retained. Operating-system reduced-motion preferences stop decorative animation. There are no decorative pause controls or eyebrow headings; video playback controls remain.

## Is technique grading validated?

**No.** The reproducible audit in [validation/latest-report.md](validation/latest-report.md) separates synthetic engine correctness, pose-measurement accuracy, and independent teacher agreement. The project currently has no independent teacher labels or matched ground-truth landmark evaluation. No real-world grading-accuracy percentage is available.

Run `python3 scripts/validate-technique.py`. Its expected exit code is 2 while technique grading remains unvalidated. It checks rule behavior, fingerprints the implementation, and evaluates supplied blinded teacher reviews separately; it does not train or certify a model. [Validation instructions](validation/README.md) define the evidence, labels, source/criterion matching, blinding, abstention, and evaluation process. This audit adds no features or clutter to the practice page.

## Verification

```sh
python3 -m unittest discover -s tests -p test_server.py
```

If Node is installed, run `node --experimental-default-type=module tests/technique-judge.test.mjs` for the assessment checks; other `.test.mjs` files cover geometry, confidence, passage summaries, and overlay logic. The judge test imports ES modules, so the flag is needed on Node versions that do not auto-detect module syntax.

Browser harnesses (run in an isolated browser profile):

- `tests/judge-backend-browser.html`: personal-file selection, actual Full inference, timestamp seeking, database save/reopen/delete, reload persistence, wrong-source rejection, and narrow layout. Use a disposable database: this harness creates/deletes a test report.
- `tests/passage-browser.html`: actual decoded frame sampling, source/context cancellation, JSON provenance, and an empty-image negative inference check.
- `tests/demo-browser.html`: advancing inline demos, looping, pause, forward/backward seek, and overlay alignment at different widths.
- `tests/frame-review-browser.html`: advanced annotations, zoom, context gates, persistence, and source isolation. It clears the frame-review localStorage key on the test origin, so use an isolated profile.

Tests establish functionality and synchronization, not agreement with violin teachers. Results and limitations are recorded in `tests/RESULTS.md`.
