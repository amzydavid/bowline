# Technique-grading validation

Current conclusion: **not validated for overall technique correctness**. Open `latest-report.json` for the actual run. Synthetic engine checks, pose-localization accuracy, and independent teacher agreement are separate outcomes. Passing one does not establish the others.

## Run the audit

```sh
python3 scripts/validate-technique.py
```

This uses installed Chrome and standard-library Python, an isolated temporary browser/database, and local code only. It runs 34 deterministic synthetic checks (including 576 coordinate perturbations), reads the saved-analysis database without modifying it, and evaluates any supplied independent reviews. No model is trained. No videos, frames, report filenames, teacher names, or personal recordings are uploaded or copied into the audit report.

Exit 0 is available only with `--report-only` for diagnostics. Exit 1 means an engine check failed; exit 2 means real technique grading has not been validated and should not be released as a validated grader. Currently exit 2 is expected. The diagnostic option does not change the conclusion or certify the model.

```sh
python3 scripts/validate-technique.py --predictions /path/to/frozen-predictions.json --reviews /path/to/blinded-reviews.json --criterion overall-technique --output exports/validation-report.json
```

The default local review path is `data/validation/independent-reviews.json`, excluded from Git. A missing file means zero reviews; there are no independent teacher labels in the project. Never populate it with model output, web teaching summaries, invented grades, or synthetic fixtures and call that teacher validation.

## Define exactly what is being evaluated

- `overall-technique`: a violin teacher's overall appropriate / needs-attention judgment for the stated task. Bowline currently abstains on this; coverage is zero rather than a passing accuracy score.
- `projected-elbow-reference`: agreement with a task-specific, teacher-approved image-space elbow reference. This is a narrower claim and must not be reported as overall technique grading.

**Overall technique grading is not implemented.** The current system produces movement observations and an optional single-measurement reference comparison; the overall-technique evaluation therefore cannot yield a binary accuracy score. The current optional reference comparator is limited to slow separate strokes on one open string in the middle of the bow, matching player, camera, string, and dynamic. Its pixel tolerance and policy thresholds have not been calibrated against independent landmark errors or teacher outcomes.

## Collect genuine independent evidence

Before seeing results, freeze the grading implementation, target criterion, reference/calibration data, evaluation recordings, cohort, error definitions, and release criteria. The report fingerprints code and input metadata. Use recordings not used to establish the reference or develop/tune the rules. Evaluate across players and relevant conditions; do not claim a personalized same-player comparison generalizes to unseen players.

Give each case to at least two qualified violin teachers independently. Show the original clip, intended exercise, and any agreed rubric, **without model predictions, overlays, suggestions, or another reviewer's labels**. A study coordinator must verify qualifications, blinding, independence, source identity, and the calibration/test separation outside this script. The Boolean fields record that verification; checking them is not a substitute for actually doing it.

Retain all disagreement and not-assessable labels. Do not silently remove difficult clips. Adjudication must be documented separately and must not be based on the model's preferred answer. Collect matched, independently marked shoulder/elbow/wrist locations to measure spatial error before treating any assumed pixel tolerance as a measured accuracy bound.

## Input records

Both files contain JSON arrays. Each frozen prediction needs:

- `caseId`, `sourceId`, `participantId`: stable nonempty identifiers. Source ID must identify exact file contents. Use the original report ID/content digest when applicable.
- `criterion`: one of the two names above.
- `prediction`: `acceptable`, `needs-attention`, or `abstain`. `not-assessable` is also treated as abstention.
- `split`: `test`.
- `developmentSourceIds`: calibration/development source IDs; the test source must not appear here. The CLI also merges the registered development-recording hashes from `development-sources.json`, so the two built-in demonstrations cannot be passed off as independent test footage. Missing provenance cannot prove separation. The script's default conversion of local reports is diagnostic and does not reconstruct unknown calibration history.

Each teacher-review record needs matching `caseId`, `sourceId`, `criterion`, a distinct `reviewerId`, and `label` (`acceptable`, `needs-attention`, or `not-assessable`). It also needs true coordinator attestations for `blindedToPrediction`, `independentOfReferenceAuthor`, and `qualificationVerifiedByCoordinator`. Do not send the prediction file to the reviewers.

For the reference criterion, acceptable / needs-attention labels refer only to the agreed reference criterion, not the whole performance. Overall labels cannot validate a reference-only comparator and vice versa; criterion/source mismatches are rejected.

## Interpret results

The evaluator reports cohort size, teacher-review coverage/agreement, disputes, teacher-not-assessable cases, abstentions, confusion counts, conditional accuracy, actual prediction coverage, false reassuring passes, false alarms, and fault recall including abstentions. It separately counts grades issued on disputed or teacher-unassessable clips so they are not hidden by the conditional accuracy calculation. No accuracy is invented when there are no graded consensus cases.

Descriptive Wilson intervals are suppressed for unknown/repeated participants because correlated clips are not independent trials. A real study needs participant-group uncertainty analysis, domain coverage, preregistered acceptance criteria, and independent review of results. Content hashes identify exact files only. Re-encoded/cropped copies of a development performance can have different hashes; a coordinator must additionally verify original-source groups and performer/calibration provenance. This parser does not prove that those external records are truthful. No sample count or high score automatically generates a validation certificate.

## Test the evaluator itself

```sh
python3 -m unittest discover -s tests -p test_validation.py
```

Those tests use explicitly synthetic label tables to verify arithmetic and rejection behavior. They are not validation data for violin teaching judgments.
