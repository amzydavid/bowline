export const DEMO_CLIPS = [
  {id:'jig', title:'Swallowtail Jig', creator:'Katy Adelson', filename:'jig-performance.mp4', type:'video/mp4',
    path:'./media/jig-performance.mp4',
    source:'https://commons.wikimedia.org/wiki/File:Swallowtail_Jig_-_Irish_Fiddle_Tune!.webm'},
  {id:'stroh', title:'Stroh violin at St Cecilia’s Hall', creator:'St Cecilia’s Hall; performer Luisa Brown', filename:'stroh-performance.mp4', type:'video/mp4',
    path:'./media/stroh-performance.mp4',
    source:"https://commons.wikimedia.org/wiki/File:Stroh_violin_-_St_Cecilia%27s_Hall.webm"},
];

export function setupDemoClips(loadFile, enableTracking, video) {
  const buttons = [...document.querySelectorAll('[data-demo]')];
  const info = document.getElementById('demo-status');
  let sourceVersion = 0;
  document.getElementById('upload').addEventListener('change', () => { sourceVersion++; });
  buttons.forEach(button => button.addEventListener('click', async () => {
    buttons.forEach(b => { b.disabled = true; });
    let version = ++sourceVersion;
    const clip = DEMO_CLIPS.find(c => c.id === button.dataset.demo);
    try {
      info.textContent = 'Loading the local demo clip…';
      const response = await fetch(clip.path);
      if (!response.ok) throw new Error('Demo video is missing. Use the source link or choose a local video.');
      const blob = await response.blob();
      if (version !== sourceVersion) return;
      const ready = new Promise((resolve, reject) => {
        const cleanup = () => { video.removeEventListener('loadeddata', loaded); video.removeEventListener('error', failed); };
        const loaded = () => { cleanup(); resolve(); };
        const failed = () => { cleanup(); reject(new Error('This browser could not decode the demo video. Try Chrome.')); };
        video.addEventListener('loadeddata', loaded); video.addEventListener('error', failed);
      });
      loadFile(new File([blob], clip.filename, {type:clip.type || 'video/webm'}));
      version = sourceVersion;
      await ready;
      if (version !== sourceVersion) return;
      document.querySelector('.workspace').scrollIntoView({
        behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start',
      });
      info.textContent = `${clip.title} — loading live tracking…`;
      await enableTracking();
      if (version !== sourceVersion) return;
      video.muted = true;
      video.loop = true;
      try { await video.play(); }
      catch { info.textContent = 'Demo loaded. Press Play to start.'; return; }
      info.textContent = `${clip.title} — playing muted. The overlay is computed live; use Pause and the timeline to inspect a moment.`;
    } catch(error) { info.textContent = error.message; }
    finally { buttons.forEach(b => { b.disabled = false; }); }
  }));
}
