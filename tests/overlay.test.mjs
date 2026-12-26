// Run with: node tests/overlay.test.mjs (no packages required).
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const quality = await readFile(new URL('../pose-quality.js', import.meta.url), 'utf8');
const overlayModule = await readFile(new URL('../video-overlay.js', import.meta.url), 'utf8');
const source = quality + overlayModule.replace(/^import .*;$/gm, '');
const { VideoOverlay } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
let onResize;
globalThis.ResizeObserver = class { constructor(fn) { onResize = fn; } observe() {} };
const events = {};
let frameCallback;
const video = {
  readyState: 2, seeking: false, paused: true, currentTime: 0,
  videoWidth: 1280, videoHeight: 720, clientWidth: 640,
  addEventListener: (name, fn) => { events[name] = fn; },
  requestVideoFrameCallback: fn => { frameCallback = fn; },
};
let dots = [];
const ctx = {
  clearRect() { dots = []; }, beginPath() {}, moveTo() {}, lineTo() {},
  stroke() {}, fill() {}, strokeText() {}, fillText() {},
  arc(x, y, radius) { dots.push({x, y, radius}); },
};
const canvas = { width: 0, height: 0, getContext: () => ctx };
let detections = 0;
const detector = { detect() {
  detections++;
  const landmarks = Array.from({length: 33}, () => ({x: .25 + video.currentTime / 20, y: .5, visibility: 1}));
  return {landmarks: [landmarks]};
} };
const overlay = new VideoOverlay(video, canvas);
overlay.setDetector(detector);
assert.equal(dots.length, 3);
assert.equal(dots[0].x, 320);
events.pause();
assert.equal(dots[0].x, 320, 'pause retains alignment');
video.seeking = true; events.seeking();
assert.equal(dots.length, 0, 'old markers disappear during seek');
video.currentTime = 6; video.seeking = false; events.seeked();
assert.equal(dots[0].x, 704, 'forward seek detects current frame');
video.currentTime = 1; events.seeked();
assert.equal(dots[0].x, 384, 'backward seek detects current frame');
const pausedDetections = detections;
frameCallback(0, {mediaTime:video.currentTime});
assert.equal(detections, pausedDetections + 1, 'presented frame refreshes even after seeked processed the same time');
const before = detections;
video.clientWidth = 320; onResize();
assert.equal(detections, before, 'resize reuses current landmarks');
assert.equal(dots[0].x / canvas.width * video.clientWidth, 96, 'normalized point scales with displayed video');
assert.equal(dots[0].radius, 24, 'marker retains CSS size');
video.paused = false; video.currentTime = 2; frameCallback();
assert.equal(dots[0].x, 448, 'playback processes next frame');
overlay.visible = false; overlay.draw(); assert.equal(dots.length, 0);
overlay.visible = true;
overlay.setDetector({detect: () => ({landmarks: []})});
assert.equal(dots.length, 0, 'missing pose removes stale markers');
overlay.setDetector({detect:()=>({landmarks:[Array.from({length:33},()=>({x:.4,y:.4,visibility:1})),Array.from({length:33},()=>({x:.6,y:.4,visibility:1}))]})});assert.equal(dots.length,0,'multiple people withhold arm overlay rather than pick an identity');
overlay.setDetector(detector); events.emptied(); assert.equal(dots.length, 0);
console.log('PASS: pause, forward/backward seek, resize, playback, visibility, missing pose, source reset');
