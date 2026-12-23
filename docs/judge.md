# Evidence-based technique review

`assessTechnique(samples,width,height,context)` in `technique-judge.js` turns the actual pose samples into timestamped checks. Each check includes a status, measured evidence, explanation, and next action. It identifies tracking gaps separately from playing faults, links the minimum/maximum elbow angles to their video moments, and explicitly abstains on bow contact, force, tension, and tone.

The verdict is `insufficient-evidence` or `review-needed`. Even complete tracking produces review-needed because contact and technique correctness remain unassessed. There is no correctness score or newly trained model. General teaching sources come from the shared, attributed knowledge module and are distinct from observations.

The module uses the same confidence and passage-adequacy gates as automatic analysis. Gaps between valid samples over half a second are review cues about missing evidence, not physiological thresholds. Four-Hz sampling misses fast events. Body landmarks cannot establish which string is sounding or the physical bow contact point. See `technique-evidence.md` for sources and the labeled data/evaluation required before a genuine correctness classifier can be claimed.

Run `node tests/technique-judge.test.mjs` in a modern Node environment that treats the project JavaScript as ES modules, or adapt imports to the existing VM test runner. No footage is uploaded or stored by this pure assessment module.
