// Decode presented frames independently of the inspection player's position.
export const aborted=()=>new DOMException('Analysis cancelled','AbortError');
export function waitForVideo(video,signal){return new Promise((resolve,reject)=>{
 const clean=()=>{clearTimeout(timer);video.removeEventListener('loadeddata',ready);video.removeEventListener('error',failed);signal?.removeEventListener('abort',cancel);};
 const ready=()=>{clean();resolve();},failed=()=>{clean();reject(Error('This browser cannot decode the video. Try another encoding.'));},cancel=()=>{clean();reject(aborted());};
 const timer=setTimeout(failed,20000);video.addEventListener('loadeddata',ready);video.addEventListener('error',failed);signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();else if(video.readyState>=2)ready();
});}
export function seekFrame(video,time,signal){return new Promise((resolve,reject)=>{
 if(signal?.aborted){reject(aborted());return;}
 if(Math.abs(video.currentTime-time)<.00001&&video.readyState>=2){resolve(video.currentTime);return;}
 let callback,seen=false,stamp=null;
 const clean=()=>{clearTimeout(timer);video.removeEventListener('seeked',seeked);video.removeEventListener('error',failed);signal?.removeEventListener('abort',cancel);if(callback!==undefined)video.cancelVideoFrameCallback(callback);};
 const finish=()=>{if(seen&&stamp!==null){clean();resolve(stamp);}},seeked=()=>{seen=true;if(!video.requestVideoFrameCallback)stamp=video.currentTime;finish();},failed=()=>{clean();reject(Error('A frame could not be decoded.'));},cancel=()=>{clean();reject(aborted());};
 const timer=setTimeout(failed,10000);video.addEventListener('seeked',seeked);video.addEventListener('error',failed);signal?.addEventListener('abort',cancel,{once:true});
 if(video.requestVideoFrameCallback)callback=video.requestVideoFrameCallback((now,meta)=>{stamp=meta.mediaTime;finish();});video.currentTime=time;
});}
export async function makeDecoder(src,signal){const video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';video.src=src;video.load();try{await waitForVideo(video,signal);return video;}catch(error){releaseDecoder(video);throw error;}}
export function releaseDecoder(video){video.removeAttribute('src');video.load();}
export async function instrumentFrames(src,signal,start=0){const video=await makeDecoder(src,signal);try{
 const canvas=document.createElement('canvas');const scale=Math.min(1,960/video.videoWidth,960/video.videoHeight);canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));const ctx=canvas.getContext('2d'),frames=[],first=Math.min(Math.max(0,start),Math.max(0,video.duration-.04)),end=Math.max(first,Math.min(first+8,video.duration-.04));
 for(let i=0;i<4;i++){const time=await seekFrame(video,first+(end-first)*i/3,signal);ctx.drawImage(video,0,0,canvas.width,canvas.height);let image=canvas.toDataURL('image/jpeg',.65);while(image.length>240000&&canvas.width>120){canvas.width=Math.round(canvas.width*.75);canvas.height=Math.max(1,Math.round(canvas.height*.75));ctx.drawImage(video,0,0,canvas.width,canvas.height);image=canvas.toDataURL('image/jpeg',.6);}const stamp=Number(time.toFixed(4));if(!frames.some(f=>f.time===stamp))frames.push({time:stamp,image});}return frames;
 }finally{releaseDecoder(video);}}
