# Bowline

Compare two movement clips with live right-arm tracking, hand paths, and image-space elbow angles. Violin performances are the built-in examples. The main page is intentionally small: two videos, linked playback, slow motion, alignment, and image export.

## Run

```sh
python3 server.py
```

Open http://127.0.0.1:8000 in Chrome. Python 3.9+ is required; the comparison page needs no API key or paid cloud service. MediaPipe downloads its model on first use. Videos and inference stay in the browser. The server remains loopback-only; this change does not deploy a public website.

## Compare

1. Try the samples, or **Choose video** in either panel.
2. Use the slider beneath each video to find the matching movement. Press **Start here** for each clip.
3. **Play both**, scrub the shared timeline, or select slow motion.
4. Toggle arm markers and hand paths. **Save image** downloads the two visible frames and overlays as a PNG.

Both clips share an elapsed timeline relative to their chosen starting points. Playback stops at the shorter remaining clip. A drift check corrects differences greater than 120 ms. Alignment is manual; movement matching is not automatic.

Elbow measurements are 2D camera-image angles, not anatomical 3D angles or technique grades. Different camera positions and different performers limit comparisons. Green markers follow the anatomical right shoulder, elbow and wrist; purple trails show the recent wrist path. Trails clear on seeks and uncertain detections. Multiple detected people cause tracking to be withheld. There is no overall score or automatic correctness judgment.

## Code

- `index.html` / `style.css`: the comparison interface.
- `compare-app.js`: two local video sources, synchronized controls, offsets, wrist trails, and PNG export.
- `video-overlay.js`: presented-frame inference, reliable joint markers, and resize alignment.
- `pose-model.js` / `pose-quality.js`: pinned MediaPipe Full model and landmark visibility checks.
- `arm-metrics.js`: elbow angle in the image.
- `hero-score.js`: the existing decorative score animation; reduced motion is respected.

The old analysis, manual review, storage, teacher-reference, and cloud-review modules remain in the repository for reference and existing data compatibility. They are not loaded by the new main page. Their old browser tests target the previous interface. Local SQLite history and private API configuration are preserved. See `docs/backend.md`, `docs/teaching-rules.md`, and `docs/judge.md` for the archived workflow. No teacher-validated technique classifier exists.

## Tests

`tests/comparison-browser.html` exercises the current page with actual MediaPipe inference and decoded sample frames. The latest 19 checks passed: upload, duplicate-frame measurements, pause/seek, overlay positioning, resizing, manual offsets, linked playback, slow motion, marker toggles, PNG export, and no cloud API requests. Results: `tests/comparison-browser-results.json`.

The older cloud integration authenticated successfully, but live inference was blocked by OpenAI `credit_balance_exhausted`. It is separate from this comparison experience and does not provide grades on the current page.

## Sample footage

The workspace already contains the two authorized sample recordings. A fresh clone requires restoring the samples with `python3 scripts/download-demos.py` and preparing the playing-only copies using `scripts/prepare-jig-demo.py` and `scripts/prepare-stroh-demo.py` (optional PyAV dependency). See [media attribution](media/ATTRIBUTION.md). They are licensed CC BY 3.0 works, not public-domain footage. Sample credits remain available in the page footer and are included in exported comparisons containing those samples. Uploaded videos receive no sample attribution.

## Short showcase

**Watch demo · 15s** opens the current product showcase with standard video controls, captions, sample credits, and a plain Bowline closing wordmark. Closing the dialog pauses its video. The decorative score is above the comparison and travels 2.5× faster with compact repeated tiles; operating-system reduced motion disables its animation automatically.

Rebuild the silent film with `python3 scripts/record-showcase.py` and `python3 scripts/finish-showcase.py` (the finishing script requires optional PyAV). These tools use an isolated browser profile/database and only the authorized sample recordings. They are not runtime dependencies.
