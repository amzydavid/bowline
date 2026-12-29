// Sparse pyramidal Lucas–Kanade flow with a forward/backward consistency check.
// Pixel agreement cross-checks pose movement; it does not establish ground truth.
function pyramid(image){const levels=[image];for(let k=1;k<3;k++){const prev=levels[k-1],w=Math.floor(prev.width/2),h=Math.floor(prev.height/2),data=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)data[y*w+x]=(prev.data[2*y*prev.width+2*x]+prev.data[2*y*prev.width+2*x+1]+prev.data[(2*y+1)*prev.width+2*x]+prev.data[(2*y+1)*prev.width+2*x+1])/4;levels.push({width:w,height:h,data});}return levels;}
function pixel(im,x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,w=im.width;return im.data[iy*w+ix]*(1-fx)*(1-fy)+im.data[iy*w+ix+1]*fx*(1-fy)+im.data[(iy+1)*w+ix]*(1-fx)*fy+im.data[(iy+1)*w+ix+1]*fx*fy;}
function inside(im,x,y,r=5){return x>=r&&y>=r&&x<im.width-r-1&&y<im.height-r-1;}
function track(from,to,point){let dx=0,dy=0;for(let level=2;level>=0;level--){if(level<2){dx*=2;dy*=2;}const a=from[level],b=to[level],x=point.x/2**level,y=point.y/2**level;if(!inside(a,x,y))return null;
 for(let it=0;it<12;it++){if(!inside(b,x+dx,y+dy))return null;let xx=0,xy=0,yy=0,xt=0,yt=0;
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const u=x+i+dx,v=y+j+dy,gx=(pixel(b,u+1,v)-pixel(b,u-1,v))/2,gy=(pixel(b,u,v+1)-pixel(b,u,v-1))/2,diff=pixel(b,u,v)-pixel(a,x+i,y+j);xx+=gx*gx;xy+=gx*gy;yy+=gy*gy;xt+=gx*diff;yt+=gy*diff;}
 const det=xx*yy-xy*xy;if(det<1||det/Math.max(xx+yy,1)<15)return null;const ux=(-yy*xt+xy*yt)/det,uy=(xy*xt-xx*yt)/det;if(!Number.isFinite(ux)||Math.hypot(ux,uy)>8)return null;dx+=ux;dy+=uy;if(Math.hypot(ux,uy)<.02)break;
 }}return {x:point.x+dx,y:point.y+dy};}
export function checkOpticalFlow(previous,current,priorWrist,currentWrist){
 const unavailable=reason=>({status:'unavailable',reason});
 if(!previous||!current||previous.width!==current.width||previous.height!==current.height||!priorWrist||!currentWrist)return unavailable('Missing consecutive wrist/image evidence');
 const a=pyramid(previous),b=pyramid(current),start={x:priorWrist.x*previous.width,y:priorWrist.y*previous.height},end=track(a,b,start);if(!end)return unavailable('Low texture or local motion could not be tracked');
 const reverse=track(b,a,end);if(!reverse)return unavailable('Reverse tracking failed');const fb=Math.hypot(reverse.x-start.x,reverse.y-start.y);if(fb>1.5)return unavailable('Pixel tracking was inconsistent');
 const error=Math.hypot(end.x-currentWrist.x*current.width,end.y-currentWrist.y*current.height);return {status:error<=4?'consistent':'disagrees',errorPixels:error,forwardBackwardError:fb,analysisWidth:current.width};
}
export function grayFrame(video,canvas){const scale=Math.min(1,320/video.videoWidth,320/video.videoHeight);canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(video,0,0,canvas.width,canvas.height);const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data,data=new Float32Array(canvas.width*canvas.height);for(let i=0;i<data.length;i++)data[i]=.299*rgba[4*i]+.587*rgba[4*i+1]+.114*rgba[4*i+2];return {width:canvas.width,height:canvas.height,data};}
