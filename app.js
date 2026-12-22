import { VideoOverlay } from './video-overlay.js';
import { setupCatalogue } from './clip-catalogue.js';
import { setupPoseSamples } from './pose-samples.js';
import { armMetrics } from './arm-metrics.js';
import { setupDemoClips } from './demo-clips.js';
import { setupHeroScore } from './hero-score.js';
import { getPoseDetector } from './pose-model.js';
import { setupInlineDemos } from './inline-demos.js';
import { setupFrameReview } from './frame-review.js';
import { setupPassageAnalysis } from './analyze-video.js';
setupCatalogue();
setupHeroScore(document.getElementById('hero-score'));
setupInlineDemos();
const $ = id => document.getElementById(id);
const video = $('video');
const status = text => {
  $('status').textContent = text;
  updateMetrics();
};
const overlay = new VideoOverlay(video, $('overlay'), status);
function updateMetrics() {
  const metrics = armMetrics(overlay.points, video.videoWidth, video.videoHeight);
  $('visible-joints').textContent = `${metrics.visibleCount} / 3`;
  $('elbow-angle').textContent = metrics.elbowAngle === null ? '—' : `${Math.round(metrics.elbowAngle)}°`;
  $('wrist-position').textContent = metrics.wrist ? `${Math.round(metrics.wrist.x * 100)}%, ${Math.round(metrics.wrist.y * 100)}%` : '—';
}
setupPoseSamples(video, overlay);
setupFrameReview(video, overlay);
setupPassageAnalysis(video);
let objectURL;
let detector;
let enabled = false;
const format = seconds => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, '0')}`;
const progress = () => {
  $('time').textContent = `${format(video.currentTime)} / ${format(video.duration)}`;
  $('seek').value = video.currentTime;
};
// Demo files enter the same local-video path as a file chosen by the user.
setupDemoClips(file => {
  const transfer = new DataTransfer(); transfer.items.add(file);
  $('upload').files = transfer.files;
  $('upload').dispatchEvent(new Event('change'));
}, enableTracking, video);
$('upload').addEventListener('change', () => {
  const file = $('upload').files[0];
  if (!file) return;
  video.pause(); overlay.reset();
  video.loop = false;
  if (objectURL) URL.revokeObjectURL(objectURL);
  objectURL = URL.createObjectURL(file); // Local browser reference; no server upload.
  $('play').disabled = $('seek').disabled = $('track').disabled = true;
  $('seek').value = 0;
  video.src = objectURL;
  $('frame').hidden = false; $('empty').hidden = true;
  $('filename').textContent = file.name;
  status('Loading local video…');
});
video.addEventListener('loadedmetadata', () => {
  if (!Number.isFinite(video.duration) || video.duration <= 0) {
    status('This clip has no usable duration. Choose another video.'); return;
  }
  $('seek').max = video.duration;
  $('play').disabled = $('seek').disabled = $('track').disabled = false;
  progress(); status('Video ready. Play or drag the timeline, then enable arm tracking.');
});
video.addEventListener('error', () => {
  $('play').disabled = $('seek').disabled = $('track').disabled = true;
  status('This video could not be played. Try an MP4 or WebM supported by your browser.');
});
$('play').addEventListener('click', async () => {
  if (video.paused) { try { await video.play(); } catch { status('Playback failed. Try another video.'); } }
  else video.pause();
});
video.addEventListener('play', () => { $('play').textContent = 'Pause'; });
video.addEventListener('pause', () => { $('play').textContent = 'Play'; });
video.addEventListener('timeupdate', progress);
$('seek').addEventListener('input', () => { video.currentTime = Number($('seek').value); progress(); });
$('show').addEventListener('change', () => { overlay.visible = $('show').checked; overlay.draw(); });
let trackingLoad;
async function enableTracking() {
  if (trackingLoad) return trackingLoad;
  trackingLoad = (async () => {
    $('track').disabled = true; status('Loading the Full AI pose model… Your video stays in this browser.');
    try {
      if (!detector) {
        detector = await getPoseDetector();
      }
      enabled = true; $('track').textContent = 'Disable arm tracking';
      overlay.visible = true; $('show').checked = true;
      overlay.setDetector(detector);
      if (!overlay.detector) throw new Error('Tracking could not process this video. Try again.');
    } catch (error) {
      status('Could not start tracking. Check your connection and try again.'); throw error;
    } finally { $('track').disabled = video.readyState < 2; }
  })();
  try { await trackingLoad; } finally { trackingLoad = null; }
}
$('track').addEventListener('click', async () => {
  if (enabled) {
    enabled = false; overlay.setDetector(null); overlay.clear();
    $('track').textContent = 'Enable arm tracking'; status('Tracking off. Your video stays local.'); return;
  }
  try { await enableTracking(); } catch (error) { console.error(error); }
});
video.addEventListener('seeking', updateMetrics);
video.addEventListener('emptied', updateMetrics);
window.addEventListener('pagehide', () => { if (objectURL) URL.revokeObjectURL(objectURL); });
