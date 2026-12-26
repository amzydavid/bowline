import {pointIsUsable} from './pose-quality.js';

// MediaPipe's anatomical right shoulder, elbow and wrist (not screen-right).
export const RIGHT_ARM = [12, 14, 16];
export const MARKER_COLOR = '#d5ec8b'; // Try changing this color yourself.

export class VideoOverlay {
  constructor(video, canvas, report = () => {}) {
    this.video = video;
    this.canvas = canvas;
    this.report = report;
    this.detector = null;
    this.visible = true;
    this.points = null;
    this.lastTime = null;
    this.tick = this.tick.bind(this);
    video.addEventListener('loadeddata', () => this.update());
    video.addEventListener('seeked', () => this.update());
    video.addEventListener('seeking', () => this.clear());
    video.addEventListener('emptied', () => this.reset());
    video.addEventListener('error', () => this.reset());
    video.addEventListener('pause', () => this.update());
    this.resize = new ResizeObserver(() => this.draw());
    this.resize.observe(video);
    this.tick();
  }
  tick(now, metadata) {
    // Presented-frame callbacks also run after a paused seek.
    if (this.video.requestVideoFrameCallback) {
      this.callback = this.video.requestVideoFrameCallback(this.tick);
    } else {
      this.callback = requestAnimationFrame(this.tick);
    }
    // A presented frame can arrive after seeked has already fired. Always
    // inspect that frame, even if its playback time was just processed.
    if (!this.video.seeking && (metadata || this.video.currentTime !== this.lastTime)) this.update();
  }
  setDetector(detector) { this.detector = detector; this.update(); }
  reset() { this.lastTime = null; this.clear(); }
  clear() { this.points = null; this.draw(); }
  update() {
    if (this.video.readyState < 2 || this.video.seeking) return;
    this.lastTime = this.video.currentTime;
    if (!this.detector) return;
    try {
      // IMAGE mode deliberately treats each displayed frame independently.
      // It supports arbitrary backward seeks without VIDEO-mode timestamp history.
      const result = this.detector.detect(this.video);
      if((result.landmarks?.length||0)>1){this.points=null;this.draw();this.report('More than one person detected. Use a view with one player; arm estimates withheld.');return;}
      this.points = result.landmarks?.[0] ?? null;
      this.draw();
      const count = RIGHT_ARM.filter(i => this.reliable(this.points?.[i])).length;
      this.report(count === 3 ? 'Tracking your right arm. Review the AI-estimated markers.' : `Showing ${count}/3 arm points. Uncertain estimates withheld; try a clearer view.`);
    } catch (error) {
      this.clear();
      this.report('Tracking failed. Disable and re-enable tracking to retry.');
      console.error(error);
      this.detector = null;
    }
  }
  reliable(p) { return pointIsUsable(p); }
  draw() {
    const {canvas, video} = this;
    // Canvas and video share an exact rectangle with no cropping or letterboxing.
    const width = video.videoWidth || 1, height = video.videoHeight || 1;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    if (!this.visible || !this.points) return;
    const scale = width / Math.max(video.clientWidth, 1);
    ctx.strokeStyle = MARKER_COLOR;
    ctx.fillStyle = MARKER_COLOR;
    ctx.lineWidth = 3 * scale;
    for (let j = 0; j < RIGHT_ARM.length - 1; j++) {
      const a = this.points[RIGHT_ARM[j]], b = this.points[RIGHT_ARM[j + 1]];
      if (!this.reliable(a) || !this.reliable(b)) continue;
      ctx.beginPath(); ctx.moveTo(a.x * width, a.y * height); ctx.lineTo(b.x * width, b.y * height); ctx.stroke();
    }
    RIGHT_ARM.forEach((i, j) => {
      const p = this.points[i];
      if (!this.reliable(p)) return;
      const x = p.x * width, y = p.y * height;
      ctx.beginPath(); ctx.arc(x, y, 6 * scale, 0, 2 * Math.PI); ctx.fill();
      ctx.font = `${12 * scale}px monospace`;
      ctx.lineWidth = 3 * scale; ctx.strokeStyle = '#18271f';
      const label = ['Shoulder', 'Elbow', 'Wrist'][j];
      ctx.strokeText(label, x + 11 * scale, y - 9 * scale);
      ctx.fillText(label, x + 11 * scale, y - 9 * scale);
      ctx.strokeStyle = MARKER_COLOR;
    });
  }
}
