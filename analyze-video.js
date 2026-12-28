import {assessTechnique} from './technique-judge.js';
import {setupAnalysisStore} from './analysis-store.js';
import {identifyVideo} from './video-identity.js';
import {getPoseDetector} from './pose-model.js';
import {PASSAGE_POLICY,summarizePassage} from './passage-analysis.js';
import {practiceChecks,TEACHING_SOURCES} from './technique-knowledge.js';

const abortError=()=>new DOMException('Analysis cancelled','AbortError');
function loaded(video,signal){return new Promise((resolve,reject)=>{
  let timer;
  const cleanup=()=>{clearTimeout(timer);video.removeEventListener('loadeddata',ok);video.removeEventListener('error',fail);signal.removeEventListener('abort',cancel);};
  const ok=()=>{cleanup();resolve();},fail=()=>{cleanup();reject(new Error('Could not decode this local video.'));},cancel=()=>{cleanup();reject(abortError());};
  video.addEventListener('loadeddata',ok,{once:true});video.addEventListener('error',fail,{once:true});signal.addEventListener('abort',cancel,{once:true});
  timer=setTimeout(fail,15000);if(signal.aborted)cancel();else if(video.readyState>=2)ok();
});}
export function seekDecodedFrame(video,time,signal){return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(abortError());return;}
  if(!video.requestVideoFrameCallback){reject(new Error('This browser cannot confirm decoded frames. Use a current Chrome browser.'));return;}
  // loadeddata already confirms the initial frame; no seek event is emitted at the same time.
  if(Math.abs(video.currentTime-time)<.00001&&video.readyState>=2){resolve(video.currentTime);return;}
  let timer,callback,seeked=false,presented=null;
  const cleanup=()=>{clearTimeout(timer);video.removeEventListener('seeked',onSeek);video.removeEventListener('error',fail);signal.removeEventListener('abort',cancel);if(callback!==undefined)video.cancelVideoFrameCallback(callback);};
  const done=()=>{if(seeked&&presented!==null){cleanup();resolve(presented);}};
  const onSeek=()=>{seeked=true;done();},fail=()=>{cleanup();reject(new Error('A video frame did not finish decoding. Try another passage.'));},cancel=()=>{cleanup();reject(abortError());};
  callback=video.requestVideoFrameCallback((now,metadata)=>{presented=metadata.mediaTime;done();});
  video.addEventListener('seeked',onSeek,{once:true});video.addEventListener('error',fail,{once:true});signal.addEventListener('abort',cancel,{once:true});timer=setTimeout(fail,8000);video.currentTime=time;
});}
export function setupPassageAnalysis(video,{enableTracking}={}){
  const $=id=>document.getElementById(id),form=$('analysis-context'),button=$('analyze-passage'),cancel=$('cancel-analysis'),exportButton=$('export-analysis');
  let controller=null,report=null,version=0;
  const store=setupAnalysisStore({getReport:()=>report,openReport:saved=>{
    version++;controller?.abort();controller=null;report=saved;
    for(const name of ['string','exercise','dynamic','bowRegion'])form.elements.namedItem(name).value=saved.context?.[name]||'';
    setReference(saved.context?.reference);resetReferenceApproval();guide(saved.context||{});renderReport();controls();
  }});
  function renderReport(){
    const judgment=report.judge||assessTechnique(report.samples,report.source.width,report.source.height,report.context);
    $('technique-verdict').textContent=judgment.verdict==='insufficient-evidence'?'Record a clearer passage':'Review these moments';
    const reference=judgment.referenceAssessment;
    $('reference-assessment').replaceChildren();$('reference-assessment').dataset.status=reference?.status||'not-configured';
    if(reference&&reference.status!=='not-configured'){
      const heading=document.createElement('h4'),reason=document.createElement('p');
      const labels={'not-configured':'Overall technique: not graded','not-assessed':'Reference comparison withheld','review-needed':'Reference comparison: needs review','outside-reference':'Outside the supplied elbow-angle range','within-reference':'Within the supplied elbow-angle range'};
      heading.textContent=labels[reference.status]||'Reference comparison unavailable';reason.textContent=reference.reason;$('reference-assessment').append(heading,reason);
      if(reference.reference){const provenance=document.createElement('p');provenance.textContent=`Reference: ${reference.reference.title||'not named'} · reviewer: ${reference.reference.reviewer||'not named'} · self-reported teacher approval. Supplied range: ${reference.reference.minDegrees}–${reference.reference.maxDegrees}°. Assumed coordinate tolerance: ${reference.reference.positionTolerancePixels} video pixels. Comparison covers elbow angle only.`;$('reference-assessment').append(provenance);}
    }
    $('teaching-provenance').textContent=judgment.teacherCoaching?'Practice guidance follows public lessons by Heather Kaye and Zlata Brouwer. Neither teacher reviewed this clip or validated Bowline.':'';
    $('technique-checks').replaceChildren();
    const referenceTimes=reference?.evidence?.timestampsSeconds||[];
    const coaching=judgment.teacherCoaching;
    const baseChecks=coaching?[...judgment.checks.filter(c=>['multiple-people','conflicting-evidence','temporal-gaps','tracking'].includes(c.id)&&c.status!=='observed'),...coaching.checks]:judgment.checks;
    const checks=referenceTimes.length?[{title:'Inspect the reference differences',status:'review',explanation:'These sampled moments contribute to the elbow-angle reference comparison.',nextStep:'Check the overlay and reference assumptions before treating a difference as a playing issue.',evidence:{timestampsSeconds:referenceTimes}},...baseChecks]:baseChecks;
    for(const check of checks){
      const card=document.createElement('article'),heading=document.createElement('h4'),explanation=document.createElement('p'),next=document.createElement('p');
      card.className='technique-check';card.dataset.status=check.status;heading.textContent=check.title;
      explanation.textContent=check.explanation;next.textContent=check.nextStep;card.append(heading);
      const detail=document.createElement('details'),detailLabel=document.createElement('summary');detailLabel.textContent='Why this matters';detail.append(detailLabel);
      if(check.principle){const p=document.createElement('p');p.className='coaching-principle';p.textContent=check.principle;detail.append(p);}
      card.append(next);detail.append(explanation);
      if(check.sources){const p=document.createElement('p');p.className='coaching-sources';p.append(document.createTextNode('Teaching sources: '));check.sources.map(source=>TEACHING_SOURCES.find(known=>known.id===source.id&&known.url===source.url)).filter(Boolean).forEach((source,index)=>{if(index)p.append(document.createTextNode(' · '));const a=document.createElement('a');a.textContent=source.title;a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';p.append(a);});detail.append(p);}
      card.append(detail);
      const times=[...(check.evidence?.timestampsSeconds||[]),...(check.evidence?.intervalsSeconds||[]).flat()].filter(Number.isFinite);
      for(const time of [...new Set(times)].slice(0,6)){
        const jump=document.createElement('button');jump.type='button';jump.textContent=`View ${time.toFixed(2)}s`;
        jump.addEventListener('click',async()=>{
          const selected=$('upload').files[0],currentReport=report,src=video.currentSrc;
          try{
            const identity=await identifyVideo(selected);
            if(report!==currentReport||src!==video.currentSrc)return;
            if(!currentReport.source.id||identity.id!==currentReport.source.id)throw new Error('Select the original video for this saved report to inspect its evidence.');
            video.pause();video.currentTime=Math.max(0,Math.min(time,video.duration));video.scrollIntoView({behavior:'auto',block:'center'});
          }catch(error){$('analysis-status').textContent=error.message;}
        });card.append(jump);
      }
      $('technique-checks').append(card);
    }
    $('analysis-summary').textContent=report.status==='measured'?'Motion measured — technique verdict not established':'Insufficient tracking evidence — motion conclusions withheld';
    $('analysis-range').textContent=`${report.range.startSeconds.toFixed(2)}–${report.range.endSeconds.toFixed(2)}s · intended ${report.context.string} string (your selection) · ${report.quality.usableArmFrames}/${report.quality.sampledFrames} usable arm frames. Sampling coverage is not a positioning-accuracy score.`;
    list($('analysis-observations'),report.observations);list($('analysis-unavailable'),report.notAssessed);$('analysis-report').hidden=false;
  }
  function setReference(reference){
    const f=name=>form.elements.namedItem(name);f('referenceEnabled').checked=!!reference;
    for(const [name,key] of [['referenceReviewer','reviewer'],['referenceTitle','title'],['referenceMin','minDegrees'],['referenceMax','maxDegrees'],['referencePixels','positionTolerancePixels']])f(name).value=reference?.[key]??'';
    f('referenceTeacher').checked=!!reference?.teacherAttested;f('referenceView').checked=!!reference?.samePlayerCamera;f('referenceSlow').checked=!!reference?.slowExerciseConfirmed;
  }
  function resetReferenceApproval(){for(const name of ['referenceEnabled','referenceTeacher','referenceView','referenceSlow'])form.elements.namedItem(name).checked=false;}
  const context=()=>{
    const result=Object.fromEntries(['string','exercise','dynamic','bowRegion'].map(name=>[name,form.elements.namedItem(name).value]));
    const f=name=>form.elements.namedItem(name),number=name=>f(name).value.trim()===''?null:Number(f(name).value);
    if(f('referenceEnabled').checked)result.reference={version:1,reviewer:f('referenceReviewer').value.trim(),title:f('referenceTitle').value.trim(),minDegrees:number('referenceMin'),maxDegrees:number('referenceMax'),positionTolerancePixels:number('referencePixels'),teacherAttested:f('referenceTeacher').checked,samePlayerCamera:f('referenceView').checked,slowExerciseConfirmed:f('referenceSlow').checked,context:{...result}};
    return result;
  };
  const controls=()=>{button.disabled=!!controller||video.readyState<2||!!video.error||!context().string;cancel.disabled=!controller;exportButton.disabled=!report;store.reportChanged();};
  function list(parent,items){parent.replaceChildren();for(const text of items){const li=document.createElement('li');li.textContent=text;parent.append(li);}}
  function guide(ctx){
    $('string-advice').replaceChildren();
    for(const check of practiceChecks(ctx)){
      const p=document.createElement('p'),a=document.createElement('a'),source=TEACHING_SOURCES.find(s=>s.id===check.source);
      p.append(document.createTextNode(check.text+' '));a.textContent='Teaching source';a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';p.append(a);$('string-advice').append(p);
    }
  }
  function clear(reason){version++;controller?.abort();controller=null;report=null;$('analysis-report').hidden=true;$('analysis-status').textContent=reason;controls();}
  form.addEventListener('submit',event=>event.preventDefault());
  const contextChanged=event=>{if(!['referenceEnabled','referenceTeacher','referenceView','referenceSlow'].includes(event.target.name)){form.elements.namedItem('referenceTeacher').checked=false;form.elements.namedItem('referenceView').checked=false;form.elements.namedItem('referenceSlow').checked=false;}clear('Context changed. Analyze again to use these choices.');guide(context());};
  form.addEventListener('change',contextChanged);form.addEventListener('input',contextChanged);
  $('upload').addEventListener('change',()=>{resetReferenceApproval();clear('Video changed. Choose the intended string, pause at a passage, and analyze.');});
  video.addEventListener('loadeddata',controls);video.addEventListener('error',()=>clear('This video is unavailable.'));video.addEventListener('emptied',controls);
  cancel.addEventListener('click',()=>clear('Analysis cancelled. No result was saved.'));
  button.addEventListener('click',async()=>{
    const ctx=context(),src=video.currentSrc,start=video.currentTime,end=Math.min(start+PASSAGE_POLICY.seconds,video.duration-.03);
    if(controller||!ctx.string||!src||video.readyState<2)return;
    if(end-start<PASSAGE_POLICY.minSpanSeconds){$('analysis-status').textContent='Choose a start point at least two seconds before the end of the video.';return;}
    video.pause();report=null;$('analysis-report').hidden=true;controller=new AbortController();const signal=controller.signal,run=++version;controls();
    const decoder=document.createElement('video');decoder.muted=true;decoder.playsInline=true;decoder.preload='auto';decoder.setAttribute('aria-hidden','true');decoder.className='analysis-decoder';document.body.append(decoder);
    try{
      $('analysis-status').textContent='Loading local analysis…';
      if(enableTracking)await enableTracking();if(signal.aborted)throw abortError();
      const detector=await getPoseDetector();if(signal.aborted)throw abortError();
      const identity=await identifyVideo($('upload').files[0]);if(signal.aborted)throw abortError();
      decoder.src=src;await loaded(decoder,signal);
      const canvas=document.createElement('canvas');canvas.width=decoder.videoWidth;canvas.height=decoder.videoHeight;const drawing=canvas.getContext('2d');
      const intervals=Math.floor((end-start)*PASSAGE_POLICY.samplesPerSecond),samples=[];
      for(let i=0;i<=intervals;i++){
        const requested=start+i/PASSAGE_POLICY.samplesPerSecond,timestamp=await seekDecodedFrame(decoder,requested,signal);
        if(signal.aborted)throw abortError();
        drawing.drawImage(decoder,0,0);const result=detector.detect(canvas),points=[],personCount=result.landmarks?.length||0;
        for(const index of [11,12,14,16]){const p=personCount===1?result.landmarks?.[0]?.[index]:null;if(p)points[index]={x:p.x,y:p.y,visibility:p.visibility,...(p.presence===undefined?{}:{presence:p.presence})};}
        samples.push({requestedTimeSeconds:requested,timestampSeconds:timestamp,personCount,points});
        $('analysis-status').textContent=`Analyzing decoded frame ${i+1}/${intervals+1} locally…`;
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(signal.aborted||run!==version)return;
      report={schemaVersion:1,type:'bowline-passage-analysis',createdAt:new Date().toISOString(),model:detector.bowlineModelInfo,source:{...identity,width:canvas.width,height:canvas.height,durationSeconds:video.duration},range:{requestedStartSeconds:start,requestedEndSeconds:start+intervals/PASSAGE_POLICY.samplesPerSecond,startSeconds:samples[0].timestampSeconds,endSeconds:samples.at(-1).timestampSeconds},...summarizePassage(samples,canvas.width,canvas.height,ctx),samples};
      report.judge=assessTechnique(samples,canvas.width,canvas.height,ctx);
      renderReport();
      $('analysis-status').textContent='Done. Review your feedback below.';
    }catch(error){if(run===version){report=null;$('analysis-status').textContent=error.name==='AbortError'?'Analysis cancelled.':`Analysis could not complete: ${error.message}`;}}
    finally{decoder.pause();decoder.removeAttribute('src');decoder.load();decoder.remove();if(run===version){controller=null;controls();}}
  });
  exportButton.addEventListener('click',()=>{
    if(!report)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='bowline-analysis.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  guide(context());controls();
}
