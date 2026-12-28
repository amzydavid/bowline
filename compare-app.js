import {VideoOverlay} from './video-overlay.js';
import {getPoseDetector} from './pose-model.js';
import {armMetrics} from './arm-metrics.js';
import {setupHeroScore} from './hero-score.js';
const $=id=>document.getElementById(id);
setupHeroScore($('hero-score'));
const message=text=>{$('status').textContent=text;};
let playing=false,detectorPromise;
class MotionOverlay extends VideoOverlay {
 constructor(video,canvas,report){super(video,canvas,report);this.path=[];video.addEventListener('seeking',()=>{this.path=[];this.draw();});}
 update(){
  super.update();
  const wrist=this.points?.[16],t=this.video.currentTime;
  if(!this.path)return;
  if(!this.reliable(wrist)){this.path=[];return;}
  if(this.path.length&&t<this.path.at(-1).time)this.path=[];
  if(!this.path.length||Math.abs(t-this.path.at(-1).time)>.015)this.path.push({x:wrist.x,y:wrist.y,time:t});
  this.path=this.path.filter(p=>t-p.time<=1.5).slice(-90);this.draw();
 }
 draw(){
  super.draw();if(!$('trail').checked||!this.path?.length||!this.points)return;
  const ctx=this.canvas.getContext('2d'),w=this.canvas.width,h=this.canvas.height;
  ctx.strokeStyle='#b7a1ff';ctx.lineWidth=3*w/Math.max(this.video.clientWidth,1);ctx.beginPath();this.path.forEach((p,i)=>{if(i)ctx.lineTo(p.x*w,p.y*h);else ctx.moveTo(p.x*w,p.y*h);});ctx.stroke();
 }
 reset(){this.path=[];super.reset();}
}
const clips=['a','b'].map(id=>{
 const video=$(`video-${id}`),canvas=$(`overlay-${id}`),clip={id,video,canvas,offset:0,url:null,version:0,ready:false};
 clip.overlay=new MotionOverlay(video,canvas,()=>{
  const m=armMetrics(clip.overlay.points,video.videoWidth,video.videoHeight);
  $(`angle-${id}`).textContent=m.elbowAngle===null?'Elbow —':`Elbow ${Math.round(m.elbowAngle)}°`;
  $(`points-${id}`).textContent=`${m.visibleCount}/3 points`;
 });
 video.addEventListener('timeupdate',()=>{$(`seek-${id}`).value=video.currentTime;if(id==='a')progress();});
 video.addEventListener('ended',pause);
 video.addEventListener('error',()=>{clip.ready=false;pause();$(`empty-${id}`).hidden=false;$(`empty-${id}`).textContent='Choose another video';message('This video could not be played.');controls();});
 $(`upload-${id}`).addEventListener('change',()=>{const file=$(`upload-${id}`).files[0];if(file){sampleVersion++;$('reset-samples').disabled=false;load(clip,file,file.name);}});
 $(`seek-${id}`).addEventListener('input',()=>{pause();video.currentTime=Number($(`seek-${id}`).value);});
 $(`start-${id}`).addEventListener('click',()=>{pause();clip.offset=video.currentTime;seekBoth(0);message('Start aligned. Press Play both.');});
 return clip;
});
function duration(){return clips.every(c=>c.ready)?Math.max(0,Math.min(...clips.map(c=>c.video.duration-c.offset))):0;}
function format(n){return `${Math.floor(Math.max(0,n)/60)}:${String(Math.floor(Math.max(0,n)%60)).padStart(2,'0')}`;}
function controls(){const ready=clips.every(c=>c.ready),span=duration();$('play').disabled=!ready||span<.05;$('timeline').disabled=!ready||span<.05;$('timeline').max=span;$('save-image').disabled=!ready;for(const c of clips){$(`seek-${c.id}`).disabled=$(`start-${c.id}`).disabled=!c.ready;$(`seek-${c.id}`).max=c.ready?c.video.duration:0;}progress();}
function progress(){const elapsed=Math.max(0,clips[0].video.currentTime-clips[0].offset);$('timeline').value=elapsed;$('time').textContent=`${format(elapsed)} / ${format(duration())}`;}
function pause(){playing=false;clips.forEach(c=>c.video.pause());$('play').textContent='Play both';}
function seekBoth(t){pause();const elapsed=Math.min(Math.max(t,0),duration());clips.forEach(c=>{if(c.ready)c.video.currentTime=Math.min(c.offset+elapsed,c.video.duration);});controls();}
async function tracking(){
 if(!detectorPromise)detectorPromise=getPoseDetector().catch(e=>{detectorPromise=null;throw e;});
 const detector=await detectorPromise;clips.forEach(c=>{c.overlay.setDetector($('markers').checked?detector:null);});return detector;
}
async function load(clip,file,name,credit=null){
 const version=++clip.version;pause();clip.ready=false;clip.offset=0;clip.credit=credit;clip.overlay.reset();controls();
 if(clip.url)URL.revokeObjectURL(clip.url);clip.url=URL.createObjectURL(file);$(`name-${clip.id}`).textContent=name;$(`empty-${clip.id}`).hidden=false;$(`empty-${clip.id}`).textContent='Loading video…';
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{clean();reject(Error('Video took too long to load.'));},20000);
   const clean=()=>{clearTimeout(timer);clip.video.removeEventListener('loadeddata',ready);clip.video.removeEventListener('error',failed);};
   const ready=()=>{clean();resolve();},failed=()=>{clean();reject(Error('Choose a playable MP4 or WebM.'));};
   clip.video.addEventListener('loadeddata',ready,{once:true});clip.video.addEventListener('error',failed,{once:true});clip.video.src=clip.url;clip.video.load();
  });
  if(version!==clip.version)return;
  if(!Number.isFinite(clip.video.duration)||clip.video.duration<=0)throw Error('This video has no usable duration.');
  clip.ready=true;$(`empty-${clip.id}`).hidden=true;controls();message('Ready. Play both or choose your own videos.');
  if($('markers').checked){message('Loading arm tracking…');try{await tracking();if(version===clip.version)message('Ready. Compare the movement.');}catch{message('Tracking unavailable. Videos still work; toggle Arm tracking to retry.');}}
 }catch(e){if(version!==clip.version)return;clip.ready=false;message(e.message);controls();}
}
$('play').addEventListener('click',async()=>{
 if(playing){pause();return;}
 if(Number($('timeline').value)>=duration()-.05)seekBoth(0);
 // Align both players to the same elapsed point before playback resumes.
 const elapsed=Math.max(0,clips[0].video.currentTime-clips[0].offset);clips.forEach(c=>{if(Math.abs(c.video.currentTime-c.offset-elapsed)>.04)c.video.currentTime=c.offset+elapsed;});
 try{await Promise.all(clips.map(c=>c.video.play()));playing=true;$('play').textContent='Pause both';}catch{pause();message('Playback blocked. Press Play both to retry.');}
});
$('timeline').addEventListener('input',()=>seekBoth(Number($('timeline').value)));
$('speed').addEventListener('change',()=>clips.forEach(c=>{c.video.playbackRate=Number($('speed').value);}));
$('markers').addEventListener('change',async()=>{if(!$('markers').checked){clips.forEach(c=>{c.overlay.setDetector(null);c.overlay.reset();});for(const c of clips){$(`angle-${c.id}`).textContent='Elbow —';$(`points-${c.id}`).textContent='0/3 points';}message('Tracking off.');}else{try{await tracking();message('Arm tracking ready.');}catch{message('Tracking unavailable. Check your connection and retry.');}}});
$('trail').addEventListener('change',()=>clips.forEach(c=>c.overlay.draw()));
// Correct meaningful drift while keeping slow-motion playback smooth.
setInterval(()=>{if(!playing)return;const a=clips[0],b=clips[1],elapsed=a.video.currentTime-a.offset;if(elapsed>=duration()-.03){pause();return;}if(!a.video.seeking&&!b.video.seeking&&Math.abs(b.video.currentTime-b.offset-elapsed)>.12)b.video.currentTime=b.offset+elapsed;},200);
$('save-image').addEventListener('click',()=>{
 pause();const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=710;const ctx=canvas.getContext('2d');ctx.fillStyle='#09090b';ctx.fillRect(0,0,1600,710);ctx.fillStyle='#ededf0';ctx.font='24px monospace';ctx.fillText('Bowline · Compare your movement',24,38);
 clips.forEach((c,i)=>{const x=i*800+24,w=752,h=480,scale=Math.min(w/c.video.videoWidth,h/c.video.videoHeight),dw=c.video.videoWidth*scale,dh=c.video.videoHeight*scale,y=76+(h-dh)/2;ctx.drawImage(c.video,x+(w-dw)/2,y,dw,dh);ctx.drawImage(c.canvas,x+(w-dw)/2,y,dw,dh);ctx.fillStyle='#ededf0';ctx.font='16px monospace';ctx.fillText($(`name-${c.id}`).textContent.slice(0,60),x,590);ctx.fillText(`${c.video.currentTime.toFixed(2)}s · ${$(`angle-${c.id}`).textContent}`,x,620);if(c.credit){ctx.font='10px monospace';ctx.fillStyle='#aaa0b8';ctx.fillText(c.credit.creator+' · CC BY 3.0 · Excerpt + tracking',x,646);ctx.fillText(c.credit.source,x,666);ctx.fillText('creativecommons.org/licenses/by/3.0/',x,686);}});
 canvas.toBlob(blob=>{if(!blob){message('Could not save image.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='bowline-comparison.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Comparison saved.');});
});
let sampleVersion=0;
async function samples(){const version=++sampleVersion;$('reset-samples').disabled=true;message('Loading samples…');try{await Promise.all(clips.map(async(c,i)=>{const response=await fetch(i?'./media/stroh-performance.mp4':'./media/jig-performance.mp4');if(!response.ok)throw Error('Sample unavailable. Choose your own video.');const blob=await response.blob();if(version!==sampleVersion)return;await load(c,blob,i?'Stroh violin':'Swallowtail Jig',i?{creator:'St Cecilia’s Hall · Luisa Brown',source:'commons.wikimedia.org/wiki/File:Stroh_violin_-_St_Cecilia%27s_Hall.webm'}:{creator:'Katy Adelson',source:'commons.wikimedia.org/wiki/File:Swallowtail_Jig_-_Irish_Fiddle_Tune!.webm'});}));}catch(e){message(e.message);}finally{if(version===sampleVersion)$('reset-samples').disabled=false;}}
$('reset-samples').addEventListener('click',samples);
window.addEventListener('pagehide',()=>{pause();clips.forEach(c=>{if(c.url)URL.revokeObjectURL(c.url);});});
samples();

// This control plays the product video; decorative score motion has no button.
const showcaseDialog=$('showcase-dialog'),showcaseVideo=$('showcase-video');
$('watch-demo').addEventListener('click',()=>{pause();showcaseDialog.showModal();showcaseVideo.currentTime=0;showcaseVideo.play().catch(()=>{});});
$('close-demo').addEventListener('click',()=>showcaseDialog.close());
showcaseDialog.addEventListener('close',()=>showcaseVideo.pause());
showcaseDialog.addEventListener('click',event=>{if(event.target===showcaseDialog){const r=showcaseDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)showcaseDialog.close();}});
