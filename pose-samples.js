import {poseModelInfo} from './pose-config.js';
import {POSE_QUALITY} from './pose-quality.js';

// Predictions are samples to review, not verified body-position labels.
export function createPoseSample(video, overlay) {
  if (!video.paused || video.seeking || video.readyState < 2 || video.error) {
    throw new Error('Pause on a loaded frame and wait for seeking to finish.');
  }
  if (!overlay.detector || overlay.lastTime !== video.currentTime || !overlay.points) {
    throw new Error('Enable tracking and wait for arm markers on this frame.');
  }
  const names = ['rightShoulder', 'rightElbow', 'rightWrist'];
  const indices = [12, 14, 16];
  const joints = {};
  indices.forEach((index, i) => {
    const point = overlay.points[index];
    // Preserve low-visibility predictions, but flag them for review.
    joints[names[i]] = point && Number.isFinite(point.x) && Number.isFinite(point.y)
      ? {landmarkIndex:index, x:point.x, y:point.y,
        visibility:Number.isFinite(point.visibility) ? point.visibility : null,
        presence:Number.isFinite(point.presence) ? point.presence : null,
        passesOverlayThreshold:overlay.reliable(point)}
      : null;
  });
  return {timestampSeconds:video.currentTime, reviewStatus:'unreviewed',
    model:overlay.detector.bowlineModelInfo || poseModelInfo(), joints};
}

export function serializePoseSamples(source, samples) {
  const model = samples[0]?.model || poseModelInfo();
  const sameModel = samples.every(sample => JSON.stringify(sample.model || poseModelInfo()) === JSON.stringify(model));
  return JSON.stringify({schemaVersion:1, exportedAt:new Date().toISOString(),
    source, model:sameModel ? model : null, qualityPolicy:POSE_QUALITY,
    coordinates:'normalized image x/y; origin top-left; x right, y down; not mirrored',
    sampling:'manually selected paused frames; not a continuous motion recording',
    samples}, null, 2);
}

export function setupPoseSamples(video, overlay) {
  const upload = document.getElementById('upload');
  const save = document.getElementById('save-pose');
  const download = document.getElementById('export-poses');
  const message = document.getElementById('pose-status');
  let source = null;
  let samples = [];
  upload.addEventListener('change', () => {
    const file = upload.files[0];
    if (!file) return;
    source = {sessionId:crypto.randomUUID(), filename:file.name, sizeBytes:file.size, lastModified:file.lastModified};
    samples = []; save.disabled = true; download.disabled = true;
    message.textContent = 'New video: 0 samples. Export before refreshing or changing videos.';
  });
  video.addEventListener('loadeddata', () => { save.disabled = !source; });
  video.addEventListener('error', () => { save.disabled = true; });
  save.addEventListener('click', () => {
    try {
      // Re-detect the paused frame so exported points match this timestamp.
      if (video.paused && !video.seeking) overlay.update();
      const sample = createPoseSample(video, overlay);
      if (samples.some(previous => Math.abs(previous.timestampSeconds - sample.timestampSeconds) < 0.001)) {
        throw new Error('This moment is already saved. Seek to another moment.');
      }
      samples.push(sample);
      download.disabled = false;
      message.textContent = `${samples.length} sample${samples.length === 1 ? '' : 's'} saved. Latest: ${sample.timestampSeconds.toFixed(3)}s. Unreviewed predictions; export before leaving.`;
    } catch (error) { message.textContent = error.message; }
  });
  download.addEventListener('click', () => {
    const metadata = {...source, durationSeconds:video.duration, width:video.videoWidth, height:video.videoHeight};
    const blob = new Blob([serializePoseSamples(metadata, samples)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'bowline-poses.json';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}
