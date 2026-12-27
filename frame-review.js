import {instrumentTeachingFeedback} from './teacher-coaching.js';
import {identifyVideo} from './video-identity.js';
import {REVIEW_POINTS,inImage,pointFromClient,measureInstrument,compareToTargets,armReferenceErrors} from './review-geometry.js';

const STORAGE_KEY='bowline.reviewed-frames.v1';
const clone=value=>JSON.parse(JSON.stringify(value));
export function setupFrameReview(video,overlay) {
  const $=id=>document.getElementById(id);
  const canvas=$('review-canvas'),form=$('review-form'),pointSelect=$('review-point');
  const begin=$('review-begin'),save=$('review-save'),exportButton=$('review-export');
  const message=$('review-status'),list=$('review-list');
  let records=[],storageAvailable=true,source=null,sourceVersion=0,draft=null,editing=false,history=[];
  let cursor={x:.5,y:.5};
  try {
    const text=localStorage.getItem(STORAGE_KEY);
    if (text) {
      const parsed=JSON.parse(text);
      if (parsed.schemaVersion!==1 || !Array.isArray(parsed.annotations) || parsed.annotations.some(r=>!r || typeof r.id!=='string' || typeof r.source?.id!=='string' || !Number.isFinite(r.timestampSeconds) || r.timestampSeconds<0 || !r.points || !(r.dimensions?.width>0 && r.dimensions?.height>0) || typeof r.context?.exercise!=='string' || !r.targets || !r.positionReview || !r.reviewerAssessment)) throw new Error('Unreadable stored reviews');
      records=parsed.annotations;
    }
  } catch {storageAvailable=false;}
  const field=name=>form.elements.namedItem(name);
  const number=name=>field(name).value.trim()===''?null:Number(field(name).value);
  const context=()=>({exercise:field('exercise').value.trim(),string:field('string').value,bowDirection:field('direction').value,cameraView:field('camera').value});
  const targets=()=>({maxAngleDegrees:number('maxAngle'),contactMin:number('contactMin')===null?null:number('contactMin')/100,contactMax:number('contactMax')===null?null:number('contactMax')/100,source:field('targetSource').value.trim(),sameView:field('sameView').checked});
  const locked=()=>draft && source && draft.source.id===source.id && video.paused && !video.seeking && Math.abs(video.currentTime-draft.timestampSeconds)<.0005;
  const geometry=()=>measureInstrument(draft?.points,video.videoWidth,video.videoHeight);
  function controls() {
    begin.disabled=!source || video.readyState<2 || !!video.error || video.seeking;
    pointSelect.disabled=!editing;
    $('review-undo').disabled=!editing || !history.length;
    $('review-clear').disabled=!editing || !Object.keys(draft?.points || {}).length;
    save.disabled=!editing || !locked() || REVIEW_POINTS.slice(0,6).some(([key])=>!inImage(draft.points[key]));
    exportButton.disabled=!records.length;
    $('review-zoom').disabled=!locked();
    canvas.classList.toggle('is-editing',editing);
    canvas.tabIndex=editing?0:-1;
  }
  function draw() {
    canvas.width=video.videoWidth||1;canvas.height=video.videoHeight||1;
    const ctx=canvas.getContext('2d'),width=canvas.width,height=canvas.height;
    ctx.clearRect(0,0,width,height);
    if (!locked()) return;
    const scale=width/Math.max(video.clientWidth,1);
    const line=(a,b,color)=>{
      if (!inImage(a) || !inImage(b)) return;
      ctx.strokeStyle=color;ctx.lineWidth=2*scale;ctx.beginPath();ctx.moveTo(a.x*width,a.y*height);ctx.lineTo(b.x*width,b.y*height);ctx.stroke();
    };
    const p=draft.points;
    line(p.bow1,p.bow2,'#71dcff');line(p.bridge1,p.bridge2,'#d0a3ff');line(p.stringBridge,p.stringFingerboard,'#ffc987');
    REVIEW_POINTS.forEach(([key,label],index)=>{
      const point=p[key];if(!inImage(point))return;
      const x=point.x*width,y=point.y*height;
      ctx.fillStyle='#71dcff';ctx.strokeStyle='#071118';ctx.lineWidth=2*scale;
      ctx.beginPath();ctx.arc(x,y,5*scale,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.font=`${11*scale}px monospace`;
      ctx.strokeText(String(index+1),x+8*scale,y-8*scale);ctx.fillText(String(index+1),x+8*scale,y-8*scale);
    });
    const measured=geometry();
    if (measured.crossing) {
      ctx.strokeStyle='#ffc987';ctx.lineWidth=2*scale;ctx.beginPath();ctx.arc(measured.crossing.x*width,measured.crossing.y*height,9*scale,0,Math.PI*2);ctx.stroke();
    }
    if(editing){ctx.strokeStyle='#ffffff88';ctx.lineWidth=scale;ctx.beginPath();ctx.moveTo(cursor.x*width-8*scale,cursor.y*height);ctx.lineTo(cursor.x*width+8*scale,cursor.y*height);ctx.moveTo(cursor.x*width,cursor.y*height-8*scale);ctx.lineTo(cursor.x*width,cursor.y*height+8*scale);ctx.stroke();}
  }
  function report() {
    const measured=geometry();
    $('review-angle').textContent=measured.bowBridgeAngleDegrees===null?'—':`${measured.bowBridgeAngleDegrees.toFixed(1)}°`;
    $('review-contact').textContent=measured.contactFraction===null?'—':`${(measured.contactFraction*100).toFixed(1)}%`;
    $('review-geometry-status').textContent=measured.status==='measured'?'Apparent image crossing measured. This does not prove physical contact.':measured.issues.join(' ');
    const teaching=instrumentTeachingFeedback(measured,context());
    const teachingText=$('review-teaching-feedback');teachingText.replaceChildren();
    if(measured.status==='measured'){teachingText.append(document.createTextNode(`${teaching.observation} ${teaching.principle} ${teaching.nextStep} Teaching sources: `));teaching.sources.forEach((source,index)=>{if(index)teachingText.append(document.createTextNode(' · '));const a=document.createElement('a');a.textContent=source.title;a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';teachingText.append(a);});}
    const comparison=compareToTargets(measured,targets(),context());
    $('review-comparison').textContent=comparison.checks.length?`${comparison.status==='within-supplied-targets'?'Within':'Outside'} the supplied targets. ${comparison.reason}`:comparison.reason;
    const differences=draft?armReferenceErrors(draft.points,draft.ai,video.videoWidth,video.videoHeight):[];
    $('review-arm-error').textContent=differences.length?differences.map(d=>`${d.joint.replace('right','')}: ${d.errorPixels.toFixed(1)} px`).join(' · '):'Add optional shoulder, elbow, and wrist references to compare AI positions with your marks.';
    controls();draw();
  }
  function invalidate(reason) {
    const hadDraft=!!draft;draft=null;editing=false;history=[];
    $('review-zoom').value='1';$('frame').style.width='';$('stage').classList.remove('is-review-zoomed');
    if(hadDraft)message.textContent=reason;
    report();
  }
  function renderList() {
    list.replaceChildren();
    const matching=source?records.filter(record=>record.source.id===source.id):[];
    $('review-count').textContent=`${matching.length} frame review${matching.length===1?'':'s'} for this clip · ${records.length} total. ${storageAvailable?'Saved in this browser.':'Storage unavailable/unreadable; export before leaving.'}`;
    matching.slice(-20).reverse().forEach(record=>{
      const item=document.createElement('li'),open=document.createElement('button'),detail=document.createElement('span');
      open.type='button';open.textContent=`Open ${record.timestampSeconds.toFixed(3)}s`;
      detail.textContent=`${record.context.exercise} · positions ${record.positionReview.status} · technique: ${record.reviewerAssessment.label}`;
      open.addEventListener('click',()=>{
        if(record.source.id!==source?.id)return;
        const version=sourceVersion;
        video.pause();invalidate('Opening saved marks…');
        const show=()=>{
          if(version!==sourceVersion || record.source.id!==source?.id || !video.paused || Math.abs(video.currentTime-record.timestampSeconds)>.0005)return;
          draft=clone(record);editing=false;history=[];
          for(const name of ['exercise','string'])field(name).value=record.context[name]||'';
          field('direction').value=record.context.bowDirection||'unknown';field('camera').value=record.context.cameraView||'unknown';
          field('positionReview').value=record.positionReview.status;field('reviewer').value=record.positionReview.reviewer||'';
          field('teacher').checked=!!record.positionReview.teacherAttested;
          field('technique').value=record.reviewerAssessment.label;field('reviewNote').value=record.reviewerAssessment.note||'';
          field('attestation').checked=false;
          const t=record.targets;
          field('maxAngle').value=t.maxAngleDegrees??'';field('contactMin').value=t.contactMin===null?'':t.contactMin*100;field('contactMax').value=t.contactMax===null?'':t.contactMax*100;
          field('targetSource').value=t.source||'';field('sameView').checked=!!t.sameView;
          message.textContent='Saved marks displayed on their original frame. Choose Mark this paused frame to edit a new revision.';report();
        };
        if(Math.abs(video.currentTime-record.timestampSeconds)<.0005)show();
        else {video.addEventListener('seeked',show,{once:true});video.currentTime=record.timestampSeconds;}
      });
      item.append(open,detail);list.append(item);
    });
    controls();
  }
  $('upload').addEventListener('change',async()=>{
    const file=$('upload').files[0];if(!file)return;
    const version=++sourceVersion;source=null;invalidate('Video changed. Start a new frame review.');form.reset();renderList();
    message.textContent='Identifying this video locally…';
    try{
      const identity=await identifyVideo(file);
      if(version!==sourceVersion)return;
      source=identity;
      message.textContent='Pause on a clear frame, then mark the bow and instrument. Video identification stays local.';renderList();
    }catch{if(version===sourceVersion)message.textContent='Could not identify this video; frame review is unavailable for this selection.';}
  });
  video.addEventListener('loadeddata',controls);video.addEventListener('seeked',controls);
  video.addEventListener('play',()=>invalidate('Playback started. Saved reviews are retained; unsaved frame marks were cleared.'));
  video.addEventListener('seeking',()=>invalidate('Frame changed. Saved reviews are retained; start marking this frame again.'));
  video.addEventListener('emptied',()=>invalidate('Video cleared.'));video.addEventListener('error',()=>invalidate('Video unavailable.'));
  new ResizeObserver(draw).observe(video);
  begin.addEventListener('click',()=>{
    if(!source || video.readyState<2 || video.seeking)return;
    video.pause();overlay.update();
    const prior=locked()?draft:null;
    const ai=overlay.detector && overlay.points && overlay.lastTime===video.currentTime?{
      timestampSeconds:video.currentTime,model:overlay.detector.bowlineModelInfo||null,
      joints:Object.fromEntries([['rightShoulder',12],['rightElbow',14],['rightWrist',16]].map(([name,index])=>{
        const p=overlay.points[index];return [name,p?{x:p.x,y:p.y,visibility:p.visibility??null,presence:p.presence??null,passesOverlayThreshold:!!overlay.reliable(p)}:null];
      })),
    }:null;
    draft={id:crypto.randomUUID(),source:clone(source),timestampSeconds:video.currentTime,dimensions:{width:video.videoWidth,height:video.videoHeight},points:clone(prior?.points||{}),ai};
    field('attestation').checked=false;field('teacher').checked=false;
    field('positionReview').value='unreviewed';field('technique').value='not-assessed';field('reviewNote').value='';
    editing=true;history=[];pointSelect.value=REVIEW_POINTS.find(([key])=>!draft.points[key])?.[0]||'bow1';
    cursor=draft.points[pointSelect.value]||{x:.5,y:.5};
    message.textContent='Place the selected point on the video. The first six marks define the instrument geometry; arm references are optional.';report();canvas.focus();
  });
  const place=point=>{
    if(!editing || !locked() || !inImage(point))return;
    const key=pointSelect.value;history.push({key,previous:draft.points[key]||null});draft.points[key]={...point};cursor={...point};
    const missing=REVIEW_POINTS.find(([name])=>!draft.points[name]);if(missing)pointSelect.value=missing[0];
    message.textContent=`Placed ${REVIEW_POINTS.find(([name])=>name===key)[1]}. ${missing?`Next: ${missing[1]}.`:'All nine points placed. Review the geometry and context below.'}`;report();
  };
  canvas.addEventListener('pointerdown',event=>{const p=pointFromClient(event.clientX,event.clientY,canvas.getBoundingClientRect());if(p){place(p);canvas.focus();}});
  canvas.addEventListener('keydown',event=>{
    if(!editing)return;
    const step=event.altKey ? .001 : event.shiftKey ? .02 : .005;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();cursor={x:Math.max(0,Math.min(1,cursor.x+(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0))),y:Math.max(0,Math.min(1,cursor.y+(event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0)))};draw();
    }else if(event.key==='Enter'){event.preventDefault();place(cursor);}
  });
  pointSelect.addEventListener('change',()=>{if(draft?.points[pointSelect.value])cursor={...draft.points[pointSelect.value]};draw();});
  $('review-zoom').addEventListener('input',()=>{
    const zoom=Number($('review-zoom').value);$('frame').style.width=`${zoom*100}%`;
    $('stage').classList.toggle('is-review-zoomed',zoom>1);draw();
  });
  $('review-undo').addEventListener('click',()=>{const last=history.pop();if(!last||!draft)return;if(last.previous)draft.points[last.key]=last.previous;else delete draft.points[last.key];pointSelect.value=last.key;report();});
  $('review-clear').addEventListener('click',()=>{if(!draft)return;draft.points={};history=[];pointSelect.value='bow1';report();});
  form.addEventListener('input',()=>{if(draft)report();});form.addEventListener('change',()=>{if(draft)report();});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    try{
      if(!locked() || REVIEW_POINTS.slice(0,6).some(([key])=>!inImage(draft.points[key])))throw new Error('Mark the six instrument points on this paused frame first.');
      const ctx=context(),target=targets(),measured=geometry(),comparison=compareToTargets(measured,target,ctx);
      if(comparison.status==='invalid-target')throw new Error(comparison.reason);
      const reviewer=field('reviewer').value.trim(),positionStatus=field('positionReview').value,label=field('technique').value;
      if(positionStatus==='confirmed' && (!reviewer || !field('attestation').checked))throw new Error('Name the reviewer and confirm that the marks and context were reviewed.');
      if(field('teacher').checked && (!reviewer || !field('attestation').checked || positionStatus!=='confirmed'))throw new Error('A teacher-reviewed label needs a named reviewer, confirmed positions, and review confirmation.');
      if(label!=='not-assessed' && (!reviewer || !field('attestation').checked || !ctx.string))throw new Error('A technique assessment needs a named reviewer, selected string, and review confirmation.');
      if(['appropriate-for-exercise','needs-attention'].includes(label) && (positionStatus!=='confirmed' || measured.status!=='measured'))throw new Error('Confirm the positions and use measurable geometry before recording that technique assessment; otherwise choose Cannot assess.');
      const record={...clone(draft),createdAt:new Date().toISOString(),context:ctx,targets:target,measurement:measured,targetComparison:comparison,
        teachingFeedback:instrumentTeachingFeedback(measured,ctx),
        armReferenceDifferences:armReferenceErrors(draft.points,draft.ai,video.videoWidth,video.videoHeight),
        positionReview:{status:positionStatus,reviewer,teacherAttested:field('teacher').checked},
        reviewerAssessment:{label,note:field('reviewNote').value.trim(),origin:'user-entered reviewer assessment; not an AI verdict'},
      };
      records.push(record);
      if(storageAvailable){try{localStorage.setItem(STORAGE_KEY,JSON.stringify({schemaVersion:1,annotations:records}));}catch{storageAvailable=false;}}
      draft=clone(record);editing=false;history=[];renderList();report();
      message.textContent=`Saved frame ${record.timestampSeconds.toFixed(3)}s. Positions: ${positionStatus}. Technique: ${label}. ${storageAvailable?'':'Export before leaving; browser storage is unavailable.'}`;
    }catch(error){message.textContent=error.message;}
  });
  exportButton.addEventListener('click',()=>{
    const data={schemaVersion:1,type:'bowline-reviewed-frames',exportedAt:new Date().toISOString(),coordinates:'Normalized image x/y; origin top-left. Manual marks and AI predictions are separate.',annotations:records};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='bowline-reviewed-frames.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  renderList();report();
}
