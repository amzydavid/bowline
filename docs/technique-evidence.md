# Technique evidence and model status

## Teaching knowledge used in the interface

Researched December 21, 2026. These pages supply qualitative educational guidance; they are not datasets, teacher labels on our videos, or permission to train on their media. Short summaries are original paraphrases, with links shown in the product. No third-party text or instructional video was added as training data.

- [Heather Kaye, Broadbent School of Violin Artistry: bow-arm elbow levels](https://heatherkayeviolin.com/proper-violin-bow-arm-elbow-levels-elbow-elevator/): right-arm level generally progresses higher from E through A and D to G; coordinate the arm rather than lifting one joint in isolation. This does not supply numerical image-space elbow targets.
- [Hidersine: Point of Contact](https://www.hidersine.com/education/technique-videos/violin-technique-videos/item/19-point-of-contact): sounding point is considered relative to bridge/fingerboard and interacts with bow weight, speed, and tonal intention. It does not establish one optimal contact percentage per string.
- [Anne Mischakoff, The Instrumentalist: Improving String Tone](https://theinstrumentalist.com/april-may-2023/string-clinic-improving-string-tone/): bow direction, forearm action, stroke length, and intended musical effect interact. Arm length and the part of the stroke matter; a universal arm-angle grade would discard that context.

For the G/D/A/E guide, the order is a physical bow-arm relationship on a normally held violin, not a rule that an image coordinate must be higher or lower. Camera roll and viewpoint can reverse or distort apparent motion. String choice, exercise, dynamic, and bow region are explicitly user-selected. Neither string selection nor musical intent is inferred by the current body model.

## What the automatic report establishes

The pretrained MediaPipe Full body model estimates landmarks on decoded frames. The app computes the projected elbow-angle range and, when both shoulders are usable, the horizontal/vertical span of the wrist relative to the right shoulder in units of projected shoulder width. These are descriptive statistics. They are not biomechanical angles, bow speed, tension, or a diagnostic score. Normalizing by shoulder width reduces some image-scale effects but does not correct 3D perspective or body rotation.

The report includes sample-level evidence and model provenance. Minimum frame count, coverage, and span guard against obviously sparse summaries but have not been calibrated against teacher judgments. High coverage does not establish correct localization. Missing/uncertain points and arm segments shorter than four image pixels are excluded rather than repaired by a language model. A short-passage sample rate of four frames per second can miss fast changes; it cannot assess every event in a performance.

## What has not been trained or validated

No violin-specific correctness classifier has been trained. No labeled teacher dataset is available in this project. The two licensed performance demos test functionality and synchronization; their players have not been labeled correct/incorrect and are not treated as training ground truth. Reading teaching pages does not fine-tune MediaPipe. There is no automatic bow-hair/bridge/string detector, physical contact inference, audio-tone classifier, or reliable finger/wrist-flexion assessment.

The manual review tool remains available separately for instrument geometry and attributed human assessments. A reviewer checking a box is not independent verification of expert ground truth. Apparent line crossings and general teaching principles cannot establish proper technique for an arbitrary stroke.

## Requirements before automatic technique grading

Define one constrained task first, such as slow open-string detache in a known camera view, with intended string and bow region. Obtain licensed footage and teacher-reviewed labels of specific visible faults and acceptable variation. Include multiple bodies, instruments, camera views, appropriate examples, and difficult or occluded examples. Agree on measurable labels and ambiguity handling with reviewers before training. Keep each participant's footage in only one of train/validation/test to avoid leakage.

Evaluate localization error against reviewed landmarks, missed/false detections, per-fault precision/recall, calibration/abstention, and reviewer agreement on held-out players. Compare a learned model to a simple baseline. Publish the actual results and limits before displaying a proper/improper verdict. Audio or other sensing is needed for claims beyond visible movement, such as tonal outcome or physical force. VioDat use remains subject to its access and licensing terms; its body-motion labels are not assumed to label technique faults or bow contact.
