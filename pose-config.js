export const DEFAULT_POSE_MODEL = 'full';
export function poseModelInfo(variant = DEFAULT_POSE_MODEL) {
  if (!['lite','full'].includes(variant)) throw new Error('Unsupported pose model');
  return {library:'@mediapipe/tasks-vision', version:'0.10.21',
    name:`pose_landmarker_${variant}`, modelVersion:'float16/1', runningMode:'IMAGE'};
}
