# Bowline technical background

Bowline aims to analyze violin technique and bow–string contact through video playback. Its working layers track the bowing arm and support manual instrument annotations, apparent crossing geometry, and attributed reviewer assessments. Automatic instrument detection and validated automatic technique feedback are not implemented.

## Working now: arm tracking

Video frame → MediaPipe Pose Landmarker Full → right shoulder/elbow/wrist predictions → aligned canvas overlay → projected elbow angle and wrist position.

The looping demo cards and inspection player share one IMAGE-mode Full detector. The earlier Lite model remains available only to a comparison harness. A shared quality gate withholds points with missing/low visibility, low presence when supplied, or coordinates outside the image. The same gate drives markers, angles, wrist position, and saved sample flags. This policy is conservative filtering, not evidence of ground-truth accuracy. Each overlay analyzes its own video's frames independently, so loops and backward seeks do not carry a previous video's timestamp history into inference. The canvas uses the video's intrinsic dimensions and follows its display rectangle. Each clip's rights holder and reuse license are credited.

These measurements describe image geometry. They help observe upper-arm movement, elbow bending, hand travel, repeated bow strokes, and visible changes during string crossings. They do not establish that a movement is correct for a particular exercise. Model visibility values are not proof of localization accuracy.

The Full/Lite comparison uses the same decoded frames, not frames sampled at different playback times. Its initial 14-frame run found 42/42 usable right-arm points for Full versus 39/42 for Lite under the same confidence policy. This informs model selection but does not establish spatial accuracy without labeled reference locations. No LLM is used to fabricate or correct joint coordinates.

## Working now: automatic passage observations

The automatic analysis tool samples the next five seconds from the selected start time using a separate local decoder and the same Full model. It confirms presented frames, freezes each sampled image for inference, and retains both requested times and decoded-frame times. The visible inspection player remains paused in place. Cancellation, a new video, or changed context discards pending results.

`passage-analysis.js` computes a projected elbow-angle range and, when both shoulders are usable, wrist spread relative to the right shoulder in shoulder-width units. Confidence, minimum segment length, unique decoded timestamps, sample count, coverage, and temporal-span gates withhold insufficient evidence. These guards are engineering policies, not validated accuracy thresholds. Results and raw sample predictions can be exported locally without media payloads.

`technique-knowledge.js` supplies attributed string-level practice guidance separately from measured observations. The intended string, exercise, dynamic, and bow region are user-selected; they are not inferred. Reading web references does not train a classifier. No automatic proper-technique verdict is produced. Teaching sources and requirements for validating a classifier are in `technique-evidence.md`.

## Working now: reviewed instrument positioning

Body landmarks do not include the bow or violin. The frame-review workspace now collects six manual instrument references: two bow-hair points, two bridge endpoints, and the selected string at the bridge and fingerboard end. Optional manual right-arm references can be compared with the frozen model predictions. These are human annotations with an explicit review status, not automatically detected instrument landmarks or independently verified ground truth.

`review-geometry.js` computes a projected bow-to-bridge angle and apparent bow/string intersection from those marks using the original video aspect ratio. Crossing position is expressed between bridge (0%) and fingerboard-end (100%) references. Invalid, tiny, non-crossing, inconsistently marked, or nearly parallel geometry withholds the crossing result. Users must leave unclear frames unreviewed or mark them uncertain. Saved records retain local video identity, timestamp, dimensions, camera/exercise context, raw AI confidence, model identity, and separate human marks. Playback and seeking invalidate display marks rather than carrying them onto a new frame.

A visible overlap in one image is only an apparent contact point. Perspective, occlusion, and motion blur must be checked against manually reviewed reference frames. Single-view geometry does not directly measure contact force, bow pressure, muscle tension, or sound quality.

## Working now: attributed exercise-specific reviews

The form records reviewer-entered technique statements and optional comparisons with supplied image-space targets. It requires a reference source and same-view confirmation for target comparisons; it supplies no default correct range. Confirmed labels require reviewer identity and an explicit confirmation, with a selected string and usable geometry before an appropriate / needs-attention assessment. Teacher status is explicitly self-reported. These are recorded judgments, not AI verdicts.

Name the task before judging it: open-string stroke, scale, string crossing, articulation, bow region, tempo, and intended sound. Collect teacher-reviewed examples and explicit labels for the specific feedback we want to support. Avoid universal “correct” elbow angles or contact positions across all playing styles and strokes.

Evaluate prediction error and missing detections, not just attractive overlays. Use reference points in the same camera image for 2D comparisons, camera calibration for 3D projections, and participant-separated evaluation when training models. Compare stroke-to-stroke patterns and show reviewed evidence alongside any eventual feedback.

VioDat is a candidate reference source for body motion, subject to access and licensing. Its suitability for bow/contact supervision must be verified from the actual annotations; it is not assumed to label those features. No VioDat evaluation or model training has run in this project.

## Next: validated automatic assessment

Collect licensed, teacher-reviewed examples across players and camera views. Define a held-out evaluation set before training any bow/instrument detector. Measure joint/landmark localization error, missed and false detections, and assessment agreement with reviewers. Only then claim improved accuracy or automate exercise-specific feedback. No automatic technique classifier has been trained or validated in this version.

## Conditional reference comparison

The detector now checks up to two people; ambiguous identity withholds displayed arm estimates and prevents reference grading. The passage sampler uses twelve presented frames per second, retaining explicit person counts and shared validated evidence. No missing coordinates are filled in.

An optional reference comparison covers projected elbow angle only during slow single-string middle-bow strokes. It requires a named teacher/reference, self-reported approval and matching player/camera, an explicit string/dynamic/context, supplied angle bounds, and a declared coordinate-sensitivity tolerance. Dense evidence, segment stability, and sensitivity intervals determine within-reference, outside-reference, review-needed, or abstention. No correct bounds or error tolerance are invented, and no overall technique grade is inferred.

The reference module and its guardrails are documented in `judge.md`. Boundary/perturbation tests establish implementation behavior; teacher-labeled held-out evaluation is still required before claiming reliable correctness grading.
