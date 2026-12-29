import {VideoOverlay} from './video-overlay.js';
import {getPoseDetector} from './pose-model.js';
import {setupHeroScore} from './hero-score.js';
import {analyzeMotion} from './motion-analysis.js';
import {checkOpticalFlow,grayFrame} from './optical-flow.js';
import {pointIsUsable} from './pose-quality.js';
import {makeDecoder,releaseDecoder,seekFrame,instrumentFrames,aborted} from './video-frames.js';
const $=id=>document.getElementById(id),video=$('video');
setupHeroScore($('hero-score'));
let source=null,url=null,version=0,detector=null,analysisController=null,detectionController=null,currentReport=null,savedId=null,detection=null,flowSummary=null,pathProjection=null,queuedDetection=null;
const status=text=>{$('status').textContent=text;};
const overlay=new VideoOverlay(video,$('overlay'),()=>{});
const format=n=>`${Math.floor(Math.max(0,n||0)/60)}:${String(Math.floor(Math.max(0,n||0)%60)).padStart(2,'0')}`;
function controls(){const ready=video.readyState>=2&&source&&!video.error;$('play').disabled=$('seek').disabled=!ready;$('analyze').disabled=!ready||!!analysisController;$('cancel').hidden=!analysisController;$('sample').disabled=!!analysisController;}
function progress(){$('scope').textContent=Number.isFinite(video.duration)?`Next ${Math.min(12,Math.max(0,video.duration-video.currentTime)).toFixed(1)} seconds`:'Next 12 seconds';$('time').textContent=`${format(video.currentTime)} / ${format(video.duration)}`;$('seek').value=video.currentTime;if(currentReport)cursor(video.currentTime);}
video.addEventListener('loadedmetadata',()=>{$('seek').max=Number.isFinite(video.duration)?video.duration:0;document.querySelector('.video-stage').style.setProperty('--video-ratio',video.videoWidth/Math.max(1,video.videoHeight));progress();controls();});
video.addEventListener('loadeddata',controls);video.addEventListener('timeupdate',progress);video.addEventListener('seeked',progress);
video.addEventListener('play',()=>{$('play').textContent='Pause';});video.addEventListener('pause',()=>{$('play').textContent='Play';});
video.addEventListener('error',()=>{analysisController?.abort();detectionController?.abort();source=null;currentReport=null;$('results').hidden=true;overlay.reset();controls();status('This browser cannot play that encoding. Choose another video file.');});
$('play').addEventListener('click',async()=>{if(video.paused){try{await video.play();}catch{status('Could not start playback. Try again.');}}else video.pause();});
$('seek').addEventListener('input',()=>{video.currentTime=Number($('seek').value);});
$('speed').addEventListener('change',()=>{video.playbackRate=Number($('speed').value);});
$('upload').addEventListener('change',()=>{const file=$('upload').files[0];if(file)load(file,file.name);});
async function load(file,name){
 const run=++version;analysisController?.abort();analysisController=null;detectionController?.abort();detectionController=null;video.pause();overlay.reset();source=null;currentReport=null;savedId=null;detection=null;queuedDetection=null;$('results').hidden=true;$('delete-report').disabled=true;
 if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(file);$('empty').hidden=true;$('filename').textContent=name;status('Opening video…');$('instrument-status').textContent='Waiting for video…';$('retry-detection').hidden=true;video.src=url;video.load();controls();
 try{
  await new Promise((resolve,reject)=>{const timer=setTimeout(fail,20000);function clean(){clearTimeout(timer);video.removeEventListener('loadeddata',ok);video.removeEventListener('error',fail);}function ok(){clean();resolve();}function fail(){clean();reject(Error('Could not decode this video.'));}video.addEventListener('loadeddata',ok,{once:true});video.addEventListener('error',fail,{once:true});if(video.readyState>=2)ok();});
  if(run!==version)return;if(!Number.isFinite(video.duration)||video.duration<=0)throw Error('The video has no usable duration.');
  source={id:crypto.randomUUID(),name:name.slice(0,300),width:video.videoWidth,height:video.videoHeight,duration:video.duration};controls();status('Ready. Play the clip or analyze a passage.');
  detect(run,url);
  try{detector=await getPoseDetector();if(run===version)overlay.setDetector(detector);}catch{if(run===version)status('Video ready. Tracking could not load; Analyze movement will retry.');}
 }catch(error){if(run===version){source=null;controls();status(error.message);}}
}
function keepDetection(value){
 detection=value;
 if(currentReport?.source.id===source?.id&&(value.status!=='complete'||(value.range&&value.range.start>=currentReport.range.start-.1&&value.range.end<=currentReport.range.end+.1))){currentReport.instrument=value;if(savedId)fetch('/api/motion-reports/'+savedId,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(currentReport)}).catch(()=>{});}
}
async function detect(run,src,start=0){
 if(detectionController){queuedDetection={run,src,start};return;}
 detectionController?.abort();const controller=new AbortController();detectionController=controller;$('retry-detection').hidden=true;$('instrument-status').textContent='Checking for a violin…';
 try{
  const frames=await instrumentFrames(src,controller.signal,start);if(run!==version)throw aborted();
  const response=await fetch('/api/instrument-detection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({frames,label:(source?.name||'Uploaded clip').slice(0,160)}),signal:controller.signal});
  const data=await response.json();if(!response.ok){const error=Error(data.error||'AI check unavailable.');error.code=data.code;throw error;}if(run!==version)return;keepDetection(data);
  const labels={yes:'Violin visible in sampled frames',no:'No violin detected in sampled frames',uncertain:'Violin presence uncertain'};
  $('instrument-status').textContent=`${labels[data.violinPresent]||'Instrument uncertain'}${data.visuallyBowing==='yes'?' · possible bowing motion':data.visuallyBowing==='no'?' · no bowing evidence in sampled frames':''}.`;
 }catch(error){if(run===version&&error.name!=='AbortError'){keepDetection({status:'unavailable',reason:error.message,code:error.code});$('instrument-status').textContent=error.code==='credit-unavailable'?'AI instrument check needs API credit. Motion analysis is ready.':error.code==='missing-key'?'AI instrument check is not configured. Motion analysis is ready.':'AI instrument check unavailable. Motion analysis is ready.';$('retry-detection').hidden=false;}}
 finally{if(detectionController===controller)detectionController=null;if(queuedDetection){const next=queuedDetection;queuedDetection=null;if(next.run===version&&detection?.code!=='credit-unavailable'&&detection?.code!=='missing-key')detect(next.run,next.src,next.start);}}
}
$('retry-detection').addEventListener('click',()=>{if(source)detect(version,url,video.currentTime);});
$('sample').addEventListener('click',async()=>{const run=version;status('Opening sample…');try{const r=await fetch('./media/jig-performance.mp4');if(!r.ok)throw Error('Sample unavailable. Upload your own video.');const blob=await r.blob();if(run!==version)return;load(blob,'Swallowtail Jig · Katy Adelson');}catch(e){status(e.message);}});
$('cancel').addEventListener('click',()=>analysisController?.abort());
$('analyze').addEventListener('click',async()=>{
 if(!source||analysisController)return;video.pause();const run=version,src=url,metadata={...source},controller=new AbortController();analysisController=controller;controls();let decoder;
 try{
  if(!detector)detector=await getPoseDetector();if(controller.signal.aborted)throw aborted();overlay.setDetector(detector);
  decoder=await makeDecoder(src,controller.signal);const start=Math.min(video.currentTime,Math.max(0,decoder.duration-.05)),end=Math.max(start,Math.min(start+12,Math.max(0,decoder.duration-.025))),span=Math.max(0,end-start),intervals=Math.max(1,Math.ceil(span*12)),samples=[],flow=[],grayCanvas=document.createElement('canvas');let previous=null;
  if(detectionController||(detection?.status==='complete'&&(!detection.range||detection.range.start<start-.1||detection.range.end>end+.1))){detection=null;detect(run,src,start);}
  for(let i=0;i<=intervals;i++){
   if(controller.signal.aborted||run!==version)throw aborted();const time=await seekFrame(decoder,start+span*i/intervals,controller.signal),result=detector.detect(decoder),landmarks=result.landmarks||[],points=Array(33).fill(null);
   if(landmarks.length===1)for(const index of [11,12,14,16]){const p=landmarks[0][index];points[index]=p?{x:p.x,y:p.y,visibility:p.visibility,presence:p.presence}:null;}
   const image=grayFrame(decoder,grayCanvas),wrist=pointIsUsable(points[16])?points[16]:null;
   if(previous&&time>previous.time&&time-previous.time<=.5){const check=checkOpticalFlow(previous.image,image,previous.wrist,wrist);flow.push({time,...check});}
   samples.push({timestampSeconds:time,points,personCount:landmarks.length});previous={image,wrist,time};status(`Analyzing movement… ${Math.round(100*i/intervals)}%`);if(i%4===0)await new Promise(r=>setTimeout(r,0));
  }
  if(run!==version||controller.signal.aborted)throw aborted();
  const analysis=analyzeMotion(samples,metadata.width,metadata.height),measured=flow.filter(f=>f.status!=='unavailable');flowSummary={checked:measured.length,consistent:measured.filter(f=>f.status==='consistent').length,disagrees:measured.filter(f=>f.status==='disagrees').length,unavailable:flow.length-measured.length,method:'pyramidal Lucas–Kanade with forward/backward check',analysisWidth:previous?.image.width||Math.min(320,metadata.width),events:measured.filter(f=>f.status==='disagrees').slice(0,30).map(f=>({time:f.time,errorPixels:f.errorPixels}))};
  currentReport={schemaVersion:1,type:'bowline-motion-analysis',source:metadata,range:{start,end},analysis,samples,opticalFlow:flowSummary,instrument:detection||{status:'pending'},model:detector.bowlineModelInfo||{name:'MediaPipe Pose Full'},createdAt:new Date().toISOString()};savedId=null;render(currentReport);status('Analysis ready. Scrub the timeline to inspect a moment.');
  const report=currentReport;
  try{const r=await fetch('/api/motion-reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report)}),data=await r.json();if(!r.ok)throw Error(data.error||'Could not save report');if(currentReport===report&&run===version){savedId=data.id;$('storage-status').textContent='Analysis saved to the server. No video or images stored.';$('delete-report').disabled=false;}}
  catch(error){if(currentReport===report)$('storage-status').textContent='Server save unavailable. Download data still works.';}
 }catch(error){if(run===version)status(error.name==='AbortError'?'Analysis cancelled.':`Analysis failed: ${error.message}`);}
 finally{if(decoder)releaseDecoder(decoder);if(analysisController===controller)analysisController=null;controls();}
});
function node(tag,attrs={},text){const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,v);if(text)el.textContent=text;return el;}
function addLine(svg,rows,x,y,color){let d='',lastSegment=null,lastTime=null,drawing=false;for(const row of rows){const a=x(row),b=y(row);if(!Number.isFinite(a)||!Number.isFinite(b)){drawing=false;continue;}const connected=drawing&&lastSegment===row.segment&&row.time>lastTime&&row.time-lastTime<=.5;d+=`${connected?'L':'M'}${a.toFixed(2)},${b.toFixed(2)} `;lastSegment=row.segment;lastTime=row.time;drawing=true;}svg.append(node('path',{d,fill:'none',stroke:color,'stroke-width':2,'stroke-linejoin':'round'}));}
function render(report){
 const a=report.analysis,range=a.summary.elbowRangeDegrees;$('angle-range').textContent=range?`${Math.round(range.min)}–${Math.round(range.max)}°`:'—';$('mean-speed').textContent=a.summary.averageSpeed===null?'—':a.summary.averageSpeed.toFixed(2);$('reversals').textContent=a.cycles.directionChanges;
 $('quality').textContent=`${a.quality.usable}/${a.quality.total} sampled arm poses usable · ${a.quality.normalizedFrames} frames with a shoulder baseline. ${report.range.start.toFixed(1)}–${report.range.end.toFixed(1)}s analyzed.`;
 $('flow-status').textContent=flowSummary.checked?`Optical flow: ${flowSummary.consistent}/${flowSummary.checked} local pixel-motion checks agree with the wrist estimate; ${flowSummary.disagrees} differ. ${flowSummary.unavailable} checks withheld.`:'Optical flow could not verify enough textured, consecutive wrist patches.';
 $('flow-events').replaceChildren();for(const event of (report.opticalFlow.events||[]).slice(0,6)){const button=document.createElement('button');button.type='button';button.textContent=`Check tracking ${event.time.toFixed(1)}s`;button.addEventListener('click',()=>seekTo(event.time));$('flow-events').append(button);}
 const chart=$('motion-chart');chart.replaceChildren();const times=a.timeline.filter(p=>Number.isFinite(p.time)),start=report.range.start,end=report.range.end,span=Math.max(end-start,.001),maxSpeed=Math.max(.1,...times.map(p=>p.speed||0)),x=p=>30+(p.time-start)/span*740;
 for(let i=0;i<4;i++)chart.append(node('line',{x1:30,x2:770,y1:20+i*50,y2:20+i*50,stroke:'#2a2233','stroke-width':1}));
 addLine(chart,times,x,p=>p.speed===null?NaN:170-p.speed/maxSpeed*140,'#bba1f3');addLine(chart,times,x,p=>p.angle===null?NaN:170-p.angle/180*140,'#a4dc86');
 chart.append(node('text',{x:30,y:200,fill:'#94859f','font-size':10},`${start.toFixed(1)}s`),node('text',{x:735,y:200,fill:'#94859f','font-size':10},`${end.toFixed(1)}s`),node('line',{id:'chart-cursor',x1:30,x2:30,y1:12,y2:176,stroke:'#eee','stroke-width':1}));
 chart.onclick=event=>{const r=chart.getBoundingClientRect(),t=start+Math.min(1,Math.max(0,((event.clientX-r.left)/r.width*800-30)/740))*span;seekTo(t);};
 const path=$('path-chart');path.replaceChildren();pathProjection=null;const normalized=times.filter(p=>p.normalized&&p.pathX!==null);if(normalized.length){const minX=Math.min(0,...normalized.map(p=>p.pathX)),maxX=Math.max(0,...normalized.map(p=>p.pathX)),minY=Math.min(0,...normalized.map(p=>p.pathY)),maxY=Math.max(0,...normalized.map(p=>p.pathY)),scale=Math.min(300/Math.max(.5,maxX-minX),200/Math.max(.5,maxY-minY)),px=p=>180+(p.pathX-(minX+maxX)/2)*scale,py=p=>130+(p.pathY-(minY+maxY)/2)*scale;
  pathProjection=p=>({x:px(p),y:py(p)});path.append(node('circle',{cx:px({pathX:0}),cy:py({pathY:0}),r:4,fill:'#a4dc86'}),node('text',{x:px({pathX:0})+8,y:py({pathY:0})+3,fill:'#8c9d82','font-size':9},'shoulder'));addLine(path,normalized,px,py,'#bba1f3');path.append(node('circle',{id:'path-current',cx:px(normalized[0]),cy:py(normalized[0]),r:4,fill:'#fff',stroke:'#bba1f3','stroke-width':2}));
 }else path.append(node('text',{x:20,y:120,fill:'#94859f','font-size':11},'Shoulder baseline unavailable'));
 $('cycle-events').replaceChildren();for(const e of a.cycles.events.slice(0,16)){const b=document.createElement('button');b.type='button';b.textContent=`↔ ${e.time.toFixed(1)}s`;b.addEventListener('click',()=>seekTo(e.time));$('cycle-events').append(b);}
 $('chart-seek').min=start;$('chart-seek').max=end;$('chart-seek').value=start;$('results').hidden=false;$('delete-report').disabled=true;cursor(video.currentTime);
}
function seekTo(t){if(!source||currentReport?.source.id!==source.id)return;video.pause();video.currentTime=t;cursor(t);}
function cursor(t){const report=currentReport;if(!report)return;const ratio=Math.max(0,Math.min(1,(t-report.range.start)/Math.max(.001,report.range.end-report.range.start))),line=$('chart-cursor');if(line){line.setAttribute('x1',30+ratio*740);line.setAttribute('x2',30+ratio*740);}$('chart-seek').value=t;const row=report.analysis.timeline.reduce((best,p)=>Number.isFinite(p.time)&&(!best||Math.abs(p.time-t)<Math.abs(best.time-t))?p:best,null),inside=t>=report.range.start-.05&&t<=report.range.end+.05;$('moment-readout').textContent=inside&&row?`${row.time.toFixed(2)}s · speed ${row.speed===null?'—':row.speed.toFixed(2)} · elbow ${row.angle===null?'—':Math.round(row.angle)+'°'}`:'Outside analyzed passage';const marker=$('path-current');if(marker){if(inside&&row?.normalized&&pathProjection){const p=pathProjection(row);marker.setAttribute('cx',p.x);marker.setAttribute('cy',p.y);marker.style.display='';}else marker.style.display='none';}}
$('chart-seek').addEventListener('input',()=>seekTo(Number($('chart-seek').value)));
$('download').addEventListener('click',async()=>{if(!currentReport)return;let report=currentReport;if(savedId){try{const r=await fetch('/api/motion-reports/'+savedId);if(r.ok)report=(await r.json()).report;}catch{}}
 const href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=href;a.download='bowline-motion-analysis.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
});
$('delete-report').addEventListener('click',async()=>{if(!savedId)return;try{const r=await fetch('/api/motion-reports/'+savedId,{method:'DELETE'});if(!r.ok)throw Error();savedId=null;$('delete-report').disabled=true;$('storage-status').textContent='Saved data deleted. The current browser view remains available.';}catch{$('storage-status').textContent='Could not delete saved data. Try again.';}});
window.addEventListener('pagehide',()=>{analysisController?.abort();detectionController?.abort();if(url)URL.revokeObjectURL(url);});
// Open the authorized example without requiring an upload or any subject filter.
$('sample').click();
