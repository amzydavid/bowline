// A record is a plain JavaScript object: named fields describing one clip.
const STORAGE_KEY = 'violin-motion-lab.catalogue.v1';
const EXERCISES = ['open-strings', 'scale-one-octave', 'scale-multiple-octaves', 'octave-double-stops', 'other'];
const CAMERAS = ['unknown', 'front', 'angled', 'side'];

export function createRecord(fields, video = null) {
  const record = {};
  for (const [key, max] of Object.entries({title:160, source:500, creator:200, license:300, notes:2000})) {
    record[key] = String(fields[key] ?? '').trim().slice(0, max);
  }
  if (!record.title || !record.source || !record.license) throw new Error('Enter a title, source, and usage terms. Use “Unknown” if terms need checking.');
  record.exercise = EXERCISES.includes(fields.exercise) ? fields.exercise : 'other';
  record.camera = CAMERAS.includes(fields.camera) ? fields.camera : 'unknown';
  record.id = crypto.randomUUID();
  record.createdAt = new Date().toISOString();
  record.reviewStatus = 'unreviewed';
  // Metadata only: never include the video bytes or temporary blob URL.
  record.video = video;
  return record;
}

export function serializeCatalogue(records) {
  return JSON.stringify({schemaVersion:1, exportedAt:new Date().toISOString(), records}, null, 2);
}

export function setupCatalogue() {
  const form = document.getElementById('clip-form');
  const list = document.getElementById('clip-list');
  const message = document.getElementById('catalogue-status');
  const exportButton = document.getElementById('export-records');
  let records = [];
  let storageAvailable = true;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.records) || parsed.records.some(r => !r || typeof r.title !== 'string' || typeof r.source !== 'string' || typeof r.exercise !== 'string')) {
        throw new Error('Unsupported saved catalogue');
      }
      records = parsed.records;
    }
  } catch {
    // Preserve unreadable storage instead of overwriting it with an empty list.
    storageAvailable = false;
  }
  const render = () => {
    list.replaceChildren();
    for (const record of [...records].reverse()) {
      const item = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = record.title;
      const detail = document.createElement('p');
      // textContent renders user input as text, never as executable HTML.
      detail.textContent = `${record.exercise.replaceAll('-', ' ')} · ${record.source} · Unreviewed`;
      item.append(heading, detail); list.append(item);
    }
    exportButton.disabled = records.length === 0;
    message.textContent = `${records.length} clip record${records.length === 1 ? '' : 's'}. ${storageAvailable ? 'Saved in this browser.' : 'Browser storage unavailable or unreadable. New records are temporary; export before closing.'}`;
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const fields = Object.fromEntries(new FormData(form));
      const video = document.getElementById('video');
      const file = document.getElementById('upload').files[0];
      const metadata = file && video.readyState >= 1 && !video.error && Number.isFinite(video.duration) && video.duration > 0
        ? {filename:file.name, durationSeconds:video.duration, width:video.videoWidth, height:video.videoHeight}
        : null;
      records.push(createRecord(fields, metadata));
      if (storageAvailable) {
        try { localStorage.setItem(STORAGE_KEY, serializeCatalogue(records)); }
        catch { storageAvailable = false; }
      }
      render(); form.reset();
    } catch (error) { message.textContent = error.message; }
  });
  exportButton.addEventListener('click', () => {
    const blob = new Blob([serializeCatalogue(records)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'bowline-catalogue.json';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  render();
}
