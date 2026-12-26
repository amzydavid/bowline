# Evidence and reference-based assessment

`assessTechnique(samples,width,height,context)` returns version 2 checks and an optional `referenceAssessment`. The overall verdict stays review-needed or insufficient-evidence because complete violin technique is not assessed. The reference result is separately scoped to a projected elbow-angle range for slow single-string middle-bow practice. It never means that overall technique is correct or incorrect.

`pose-evidence.js` consistently excludes missing/uncertain/off-image/degenerate landmarks, ambiguous multiple-person frames, invalid timestamps, and conflicting duplicate-frame evidence. New samples record detected person count, and model provenance records maxPeople=2. The live overlay clears when two people are detected. A missed person is still possible; detector configuration is not a guarantee of correct identity.

`reference-grading.js` requires explicit teacher/reference identity, self-reported teacher approval, matching player/fixed camera, a confirmed slow open-string task, matching string/dynamic/bow-region context, teacher-supplied numerical limits, and an explicit pixel-error sensitivity assumption. No universal correct angle or tolerance is invented. Dense evidence and projected-segment stability gates must pass before any comparison.

Each angle is expanded to a sensitivity interval. If each joint may differ by at most p pixels per coordinate, each arm vector may differ by at most 2*sqrt(2)*p in Euclidean length. Summed angular bounds for the two vectors conservatively bound the elbow-angle change, conditional on that assumption. This is geometric sensitivity analysis, not a measured model-error bound or confidence interval.

Within-reference requires all assessed intervals to fit inside the supplied limits. Outside-reference requires a same-side run of four or more observations over at least 0.25 seconds with gaps no larger than 0.13 seconds. Isolated excursions, alternating sides, and boundary overlaps remain review-needed. Sparse, conflicting, ambiguous, mismatched, or view-unstable evidence withholds comparison. All policy thresholds are engineering guardrails and need empirical validation.

Reports save the reference and provenance, policy, sensitivity values, raw samples, and evidence timestamps. Input changes reset confirmations. History opens recorded results without transferring approval to another analysis. Four-Hz legacy reports cannot silently acquire new grades.

Unit checks cover positive/negative/borderline comparisons, transient deviations, alternating sides, sparse/missing/ambiguous evidence, context and approval gates, projected-arm instability, and exhaustive corner perturbations at several angles. Actual browser checks use decoded videos for sampling, source identity, persistence, and multiple-person detection. Synthetic tests establish rule behavior, not agreement with violin teachers.

No new model was trained. A reliable general correctness classifier still requires licensed, teacher-reviewed fault labels, evaluation on held-out players, per-fault error rates, reviewer agreement, and calibrated abstention. Automatic instrument detection and physical-contact/tone evaluation are not implemented.
