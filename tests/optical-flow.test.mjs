import assert from 'node:assert/strict';
import {checkOpticalFlow} from '../optical-flow.js';
const w=160,h=160;
function image(dx=0,dy=0,flat=false){const data=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=x-dx,b=y-dy;data[y*w+x]=flat?128:128+35*Math.sin(a*.17)+30*Math.cos(b*.13)+20*Math.sin((a+b)*.11)+15*Math.cos((a-b)*.23);}return {width:w,height:h,data};}
const a=image(),b=image(2,1),p={x:.5,y:.5},q={x:(80+2)/160,y:(80+1)/160};
assert.equal(checkOpticalFlow(a,b,p,q).status,'consistent');
assert.equal(checkOpticalFlow(a,b,p,{x:q.x+.12,y:q.y}).status,'disagrees');
assert.equal(checkOpticalFlow(image(0,0,true),image(0,0,true),p,p).status,'unavailable');
assert.equal(checkOpticalFlow(a,b,null,q).status,'unavailable');
assert.equal(checkOpticalFlow(a,{width:10,height:10,data:new Float32Array(100)},p,q).status,'unavailable');
console.log('Optical flow checks passed: known displacement, disagreement, low texture and missing evidence');
