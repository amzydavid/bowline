import {DEFAULT_POSE_MODEL, poseModelInfo} from './pose-config.js';
// Production players share the Full model. Lite remains available to the
// comparison harness so we can measure tradeoffs instead of assuming gains.
const pending = new Map();
export function getPoseDetector(variant = DEFAULT_POSE_MODEL) {
  const info = poseModelInfo(variant);
  if (!pending.has(variant)) {
    const loading = (async () => {
      const {FilesetResolver, PoseLandmarker} = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
      const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
      const detector = await PoseLandmarker.createFromOptions(vision, {
        baseOptions:{modelAssetPath:`https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${variant}/float16/1/pose_landmarker_${variant}.task`},
        runningMode:'IMAGE', numPoses:2,
      });
      detector.bowlineModelInfo = Object.freeze({...info,maxPeople:2});
      return detector;
    })().catch(error => { pending.delete(variant); throw error; });
    pending.set(variant,loading);
  }
  return pending.get(variant);
}
