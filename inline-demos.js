import {VideoOverlay} from './video-overlay.js';
import {getPoseDetector} from './pose-model.js';
import {armMetrics} from './arm-metrics.js';

// These are real, continuously playing videos. Every overlay comes from
// inference on its own video, rather than from an animated preview image.
export function setupInlineDemos() {
  const players = [...document.querySelectorAll('[data-inline-demo]')].map(card => {
    const video = card.querySelector('video');
    const canvas = card.querySelector('canvas');
    const message = card.querySelector('[data-inline-status]');
    video.muted = true;
    video.loop = true;
    const overlay = new VideoOverlay(video,canvas,() => {
      const metrics = armMetrics(overlay.points,video.videoWidth,video.videoHeight);
      message.textContent = `${video.paused ? 'Paused' : 'Live tracking'} · ${metrics.visibleCount}/3 points shown${metrics.elbowAngle === null ? '' : ` · elbow ${Math.round(metrics.elbowAngle)}°`}`;
    });
    return {video,canvas,message,overlay};
  });
  players.forEach(async player => {
    let objectURL;
    try {
      player.message.textContent = 'Loading the arm-tracking model…';
      // Fetch once into a local blob: seeks then work even on simple local
      // servers that do not implement HTTP byte-range video requests.
      const [detector,response] = await Promise.all([getPoseDetector(),fetch(player.video.dataset.source)]);
      if (!response.ok) throw new Error('Video unavailable');
      objectURL = URL.createObjectURL(await response.blob());
      player.video.src = objectURL;
      window.addEventListener('pagehide',() => URL.revokeObjectURL(objectURL),{once:true});
      const ready = () => {
        if (player.video.error) return Promise.reject(new Error('Video unavailable'));
        if (player.video.readyState >= 2) return Promise.resolve();
        return new Promise((resolve,reject) => {
          const clean = () => { player.video.removeEventListener('loadeddata',loaded); player.video.removeEventListener('error',failed); };
          const loaded = () => { clean(); resolve(); };
          const failed = () => { clean(); reject(new Error('Video unavailable')); };
          player.video.addEventListener('loadeddata',loaded); player.video.addEventListener('error',failed);
        });
      };
      await ready();
      player.overlay.setDetector(detector);
      if (!player.overlay.detector) throw new Error('Tracking could not start');
      try { await player.video.play(); }
      catch { player.message.textContent = 'Tracking ready. Use the video’s Play control to start.'; }
    } catch {
      if (objectURL) URL.revokeObjectURL(objectURL);
      player.message.textContent = 'Tracking unavailable. Check your connection, then refresh. Video controls remain available.';
    }
  });
}
