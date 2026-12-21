// All players share one model download and one IMAGE-mode detector.
let pending;
export function getPoseDetector() {
  if (!pending) {
    pending = (async () => {
      const {FilesetResolver, PoseLandmarker} = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
      const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
      return PoseLandmarker.createFromOptions(vision, {
        baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'},
        runningMode:'IMAGE', numPoses:1,
      });
    })().catch(error => { pending = null; throw error; });
  }
  return pending;
}
