# Bowline technical background

Bowline aims to analyze violin technique and bow–string contact through video playback. Its first working layer tracks the bowing arm; contact analysis and validated technique feedback are planned layers, not implemented capabilities.

## Working now: arm tracking

Video frame → MediaPipe Pose Landmarker Full → right shoulder/elbow/wrist predictions → aligned canvas overlay → projected elbow angle and wrist position.

The looping demo cards and inspection player share one IMAGE-mode Full detector. The earlier Lite model remains available only to a comparison harness. A shared quality gate withholds points with missing/low visibility, low presence when supplied, or coordinates outside the image. The same gate drives markers, angles, wrist position, and saved sample flags. This policy is conservative filtering, not evidence of ground-truth accuracy. Each overlay analyzes its own video's frames independently, so loops and backward seeks do not carry a previous video's timestamp history into inference. The canvas uses the video's intrinsic dimensions and follows its display rectangle. Each clip's rights holder and reuse license are credited.

These measurements describe image geometry. They help observe upper-arm movement, elbow bending, hand travel, repeated bow strokes, and visible changes during string crossings. They do not establish that a movement is correct for a particular exercise. Model visibility values are not proof of localization accuracy.

The Full/Lite comparison uses the same decoded frames, not frames sampled at different playback times. Its initial 14-frame run found 42/42 usable right-arm points for Full versus 39/42 for Lite under the same confidence policy. This informs model selection but does not establish spatial accuracy without labeled reference locations. No LLM is used to fabricate or correct joint coordinates.

## Next: bow and instrument tracking

Body landmarks do not include the bow or violin. We need separately labeled instrument landmarks or segmentation: the visible bow-hair line or bow endpoints, bridge, and relevant string/fingerboard region. An annotation tool and reviewed examples should precede any trained instrument model.

With a suitable camera view and validated landmarks, compute the projected bow-to-bridge angle and an apparent intersection between bow hair and the string region. Express the projected sounding-point position relative to bridge and fingerboard references. Retain confidence, visibility, timestamp, and camera information with each result; withhold measurements where the contact region is hidden.

A visible overlap in one image is only an apparent contact point. Perspective, occlusion, and motion blur must be checked against manually reviewed reference frames. Single-view geometry does not directly measure contact force, bow pressure, muscle tension, or sound quality.

## Then: exercise-specific technique feedback

Name the task before judging it: open-string stroke, scale, string crossing, articulation, bow region, tempo, and intended sound. Collect teacher-reviewed examples and explicit labels for the specific feedback we want to support. Avoid universal “correct” elbow angles or contact positions across all playing styles and strokes.

Evaluate prediction error and missing detections, not just attractive overlays. Use reference points in the same camera image for 2D comparisons, camera calibration for 3D projections, and participant-separated evaluation when training models. Compare stroke-to-stroke patterns and show reviewed evidence alongside any eventual feedback.

VioDat is a candidate reference source for body motion, subject to access and licensing. Its suitability for bow/contact supervision must be verified from the actual annotations; it is not assumed to label those features. No VioDat evaluation or model training has run in this project.
