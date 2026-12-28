import { DEMO_CLIPS } from './demo-clips.js';
const labels={'looks-consistent':'Looks consistent','review':'Worth reviewing','not-assessable':'Can’t assess'};
const titles={'arm-coordination':'Bowing arm','bow-path':'Bow direction','sounding-lane':'Contact lane'};
function line(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}
export function renderCloudReview(container,result,video){
 container.replaceChildren(line('h3',result.label),line('p',result.summary));
 container.append(line('p',`${result.range.start.toFixed(1)}–${result.range.end.toFixed(1)}s · Cloud AI snapshot review`));
 for(const check of result.checks){
  const card=document.createElement('article');card.className='cloud-check';card.dataset.status=check.status;
  card.append(line('h4',`${titles[check.criterion]} · ${labels[check.status]}`),line('p',check.observation));
  const detail=document.createElement('details');detail.append(line('summary','Practice tip'),line('p',check.nextStep));card.append(detail);
  if(video)for(const time of [...new Set(check.timestamps)].slice(0,2)){
   const jump=line('button',`View ${time.toFixed(1)}s`);jump.type='button';jump.addEventListener('click',()=>{video.pause();video.currentTime=time;video.scrollIntoView({block:'center',behavior:'auto'});});card.append(jump);
  }
  container.append(card);
 }
 const detail=document.createElement('details');detail.append(line('summary','Review details'),line('p',`${result.model} · ${new Date(result.createdAt).toLocaleDateString()} · ${result.sampledTimestamps.length} still frames. Practice observations, not validated technique grades. Sparse frames cannot establish continuous motion or tone.`));
 for(const source of result.sources){const a=line('a',source.teacher);a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';detail.append(a,document.createTextNode(' · '));}
 container.append(detail);
}
function event(video,type,action){return new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{cleanup();reject(new Error('Video could not be decoded.'));},15000);
 const done=()=>{cleanup();resolve();},error=()=>{cleanup();reject(new Error('Video could not be decoded.'));};
 const cleanup=()=>{clearTimeout(timer);video.removeEventListener(type,done);video.removeEventListener('error',error);};
 video.addEventListener(type,done,{once:true});video.addEventListener('error',error,{once:true});action();
});}
export async function captureFrames(src,start=0){
 const decoder=document.createElement('video');decoder.muted=true;decoder.preload='auto';decoder.playsInline=true;
 try{
  await event(decoder,'loadeddata',()=>{decoder.src=src;decoder.load();});
  if(!Number.isFinite(decoder.duration)||decoder.duration<2.1)throw new Error('Choose a clip at least three seconds long.');
  const first=Math.min(Math.max(0,start),decoder.duration-2.05),end=Math.min(first+5,decoder.duration-.05);
  const canvas=document.createElement('canvas');canvas.width=Math.min(960,decoder.videoWidth);canvas.height=Math.round(canvas.width*decoder.videoHeight/decoder.videoWidth);
  const ctx=canvas.getContext('2d'),frames=[];
  for(let i=0;i<8;i++){
   const time=Number((first+(end-first)*i/7).toFixed(3));
   if(Math.abs(decoder.currentTime-time)>.0001)await event(decoder,'seeked',()=>{decoder.currentTime=time;});
   ctx.drawImage(decoder,0,0,canvas.width,canvas.height);frames.push({time,image:canvas.toDataURL('image/jpeg',.72)});
  }
  return frames;
 }finally{decoder.removeAttribute('src');decoder.load();}
}
export function setupCloudReview(video){
 let busy=false,version=0;
 const upload=document.getElementById('upload'),status=document.getElementById('cloud-status'),output=document.getElementById('cloud-result'),button=document.getElementById('cloud-analyze');
 upload.addEventListener('change',()=>{version++;output.replaceChildren();button.disabled=busy||!upload.files.length;});
 async function run(src,label,context,target,message,start,playback){
  if(busy)return;busy=true;button.disabled=true;document.querySelectorAll('[data-cloud-demo]').forEach(b=>b.disabled=true);
  const current=version;
  try{
   message.textContent='Preparing 8 frames…';const frames=await captureFrames(src,start);
   message.textContent='Cloud AI is reviewing this passage…';
   const response=await fetch('/api/cloud/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({frames,label,context})});
   const result=await response.json();if(!response.ok)throw new Error(result.error||'Cloud review failed.');
   if(target===output&&current!==version)return;
   renderCloudReview(target,result,playback);message.textContent='Review ready.';
  }catch(error){message.textContent=error.message;}
  finally{busy=false;button.disabled=!upload.files.length;document.querySelectorAll('[data-cloud-demo]').forEach(b=>b.disabled=false);}
 }
 button.addEventListener('click',()=>{
  const form=document.getElementById('analysis-context'),context=Object.fromEntries(['string','exercise','dynamic','bowRegion'].map(k=>[k,form.elements.namedItem(k).value]));
  run(video.currentSrc,upload.files[0]?.name||'Your clip',context,output,status,video.currentTime,video);
 });
 for(const clip of DEMO_CLIPS){
  const article=document.querySelector(`[data-inline-demo="${clip.id}"]`),demoVideo=article.querySelector('video');
  const action=line('button','Review this clip');action.type='button';action.dataset.cloudDemo=clip.id;
  const message=line('p','8 frames sent to OpenAI when you review.'),result=document.createElement('div');result.className='cloud-result';article.append(action,message,result);
  action.addEventListener('click',()=>run(clip.path,clip.title,{exercise:'performance',instrument:clip.id==='stroh'?'Stroh violin':'fiddle'},result,message,10,demoVideo));
  fetch(`./demo-reviews/${clip.id}.json`).then(r=>r.ok?r.json():null).then(saved=>{if(saved){renderCloudReview(result,saved,demoVideo);message.textContent='Saved cloud review · 10–15s';}}).catch(()=>{});
 }
 fetch('/api/cloud/status').then(r=>r.json()).then(c=>{status.textContent=c.configured?'Cloud review ready. Sends 8 still frames to OpenAI.':'Cloud review is not configured.';}).catch(()=>{status.textContent='Cloud server unavailable.';});
}
