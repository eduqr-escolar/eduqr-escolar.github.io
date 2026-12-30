const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('exam-demo.js');
const defs=['exam-omr.js','exam-align.js','exam-compact.js'].map(read).join('\n')+'\n'+src.slice(src.indexOf('function qrMarkerPrediction'),src.indexOf('function drawGuide'))+'\nthis.geometry=ExamCompact.geometry;this.code=ExamCompact.code;';
const W=1080,H=1920,N=10,answers='ABCDEABCDE';
const pointKeys=['topLeftCorner','topRightCorner','bottomRightCorner','bottomLeftCorner'];
function harness({realQR=null}={}){
 const calls=[],overlays=[],captures=[],nodes={cameraHint:{textContent:''},studentChoice:{value:'s1'},discardPhoto:{hidden:true},cameraGuide:{dataset:{},classList:{toggle(){}},querySelector(){return {setAttribute(){}}}}};
 let imageData,clock=1000,frame=0,wrongCode=false,qrDecodes=0;
 const video={videoWidth:W,videoHeight:H,readyState:4,currentTime:0},canvas={width:0,height:0,getContext(){return {drawImage(v,sx,sy,sw,sh,dx,dy,dw,dh){assert.equal(v,video);assert.equal(dx,0);assert.equal(dy,0);calls.push({sx,sy,sw,sh,dw,dh});const out=new Uint8ClampedArray(dw*dh*4);for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const xx=Math.min(W-1,Math.floor(sx+x*sw/dw)),yy=Math.min(H-1,Math.floor(sy+y*sh/dh)),a=(yy*W+xx)*4,i=(y*dw+x)*4;out.set(imageData.subarray(a,a+4),i)}this.image={data:out,width:dw,height:dh}},getImageData(x,y,w,h){assert.equal(x,0);assert.equal(y,0);assert.equal(w,this.image.width);assert.equal(h,this.image.height);return this.image}}}};
 const c=vm.createContext({$:id=>id==='camera'?video:nodes[id],document:{hidden:false},performance:{now:()=>clock},stream:{},busy:false,reading:false,exam:{id:'test',n:N},guideBounds:null,autoFrameTime:-1,autoCanvas:canvas,autoQRFound:null,autoRecovery:false,autoQRAt:-Infinity,autoFullAt:-Infinity,autoLast:null,autoSince:0,autoAttempt:0,cameraStudent:'s1',source:null,points:null,sourceExam:null,sourceStudent:null,clearInterval(){},setInterval(){},node:()=>canvas,isPendingStudent:id=>id==='s1',resetSource(){},showRecognition(im,marks){captures.push({im,marks,source:c.source,points:c.points,student:c.sourceStudent})},stopCamera(){c.stream=null},scorePreview(){},jsQR(data,w,h){qrDecodes++;if(realQR){const result=realQR.decode(data,w,h,{inversionAttempts:'dontInvert'});return result&&wrongCode?{...result,data:'wrong'}:result}let left=w,top=h,right=-1,bottom=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(data[i]===11&&data[i+1]===99&&data[i+2]===177){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)}}if(right-left<105||bottom-top<105)return null;const location={};pointKeys.forEach((key,i)=>{const p=[[left,top],[right+1,top],[right+1,bottom+1],[left,bottom+1]][i];location[key]={x:p[0],y:p[1]}});return {data:wrongCode?'wrong':c.code(N),location}}});
 vm.runInContext(defs,c);c.cameraOverlay=(...args)=>overlays.push(args);
 const f=c.geometry(N),scale=Math.min(W*.92/f.width,H*.88/f.height);c.guideBounds={left:(W-f.width*scale)/2,top:(H-f.height*scale)/2,width:f.width*scale,height:f.height*scale,frameW:W,frameH:H};
 function paint(x0,y0,{missing=false,blank=false}={}){
  imageData=new Uint8ClampedArray(W*H*4).fill(255);if(blank)return;
  const pixel=(x,y,r=0,g=0,b=0)=>{x+=x0;y+=y0;if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;imageData[i]=r;imageData[i+1]=g;imageData[i+2]=b};
  f.markers.forEach(([x,y],k)=>{if(missing&&k===3)return;for(let j=-10;j<10;j++)for(let i=-10;i<10;i++)pixel(x+i,y+j)});
  for(const q of f.layout)for(const [i,o] of q.options.entries())for(let y=-10;y<=10;y++)for(let x=-10;x<=10;x++){const dis=x*x+y*y;if(dis>=81&&dis<=100||answers[q.q-1]==='ABCDE'[i]&&dis<=81)pixel(o.x+x,o.y+y)}
  if(realQR){const matrix=realQR.create(c.code(N),{errorCorrectionLevel:'M'}).modules;for(let y=0;y<120;y++)for(let x=0;x<120;x++)if(matrix.get(Math.floor(y*matrix.size/120),Math.floor(x*matrix.size/120)))pixel(340+x,20+y)}
  else for(let y=20;y<140;y++)for(let x=340;x<460;x++)pixel(x,y,11,99,177);
 }
 function tick(dt=140){clock+=dt;video.currentTime=++frame;c.autoTick()}
 return {c,f,video,calls,overlays,captures,paint,tick,nodes,wrong:()=>{wrongCode=true},qrDecodes:()=>qrDecodes};
}
function successfulCapture(realQR){
 const h=harness({realQR}),{c,f}=h;h.paint(140,782);h.tick();assert.equal(h.overlays.at(-1)[0],'ready');assert.ok(h.calls[0].dw*h.calls[0].dh<W*H*.55);h.tick();assert.equal(h.captures.length,0);h.tick();assert.equal(h.captures.length,1);const cap=h.captures[0];assert.equal(cap.marks.map(m=>m.answer).join(''),answers);assert.equal(cap.student,'s1');assert.equal(cap.im.width,f.width);assert.equal(cap.im.height,f.height);assert.ok(cap.source.width*cap.source.height<W*H*.55);assert.ok(cap.points.every(([x,y])=>x>=0&&y>=0&&x<cap.source.width&&y<cap.source.height));assert.ok(h.calls.every(x=>x.dw*x.dh<W*H));assert.equal(h.overlays.at(-1)[0],'capture');const region=h.calls.at(-1);for(const [i,p] of h.overlays.at(-1)[2].entries()){assert.ok(Math.abs(p[0]-cap.points[i][0]-region.sx)<.01);assert.ok(Math.abs(p[1]-cap.points[i][1]-region.sy)<.01)}return h.calls.map(x=>x.dw*x.dh/(W*H));
}
const shares=successfulCapture();
{
 const h=harness();h.paint(140,782);h.tick();assert.equal(h.overlays.at(-1)[0],'ready');h.paint(140,150);h.tick();assert.ok(h.calls.some(x=>x.dw===W&&x.dh===H));assert.equal(h.overlays.at(-1)[0],'ready');assert.ok(h.overlays.at(-1)[2][0][1]<250);h.tick();assert.ok(h.calls.at(-1).dh<H);h.tick();assert.equal(h.captures[0].marks.map(m=>m.answer).join(''),answers);
}
{
 const h=harness();h.paint(140,782,{blank:true});h.tick();h.tick();h.tick();assert.equal(h.calls.filter(c=>c.dw===W&&c.dh===H).length,1);h.tick(650);assert.equal(h.calls.filter(c=>c.dw===W&&c.dh===H).length,2);assert.equal(h.captures.length,0);
}
for(const condition of ['missing','wrong','student']){
 const h=harness();h.paint(140,782,{missing:condition==='missing'});if(condition==='wrong')h.wrong();if(condition==='student')h.nodes.studentChoice.value='s2';for(let i=0;i<4;i++)h.tick();assert.equal(h.captures.length,0,condition);
}
{
 const h=harness(),r=h.c.liveRect(100,90,-9,-8,200,200);assert.equal(JSON.stringify(r),JSON.stringify({x:0,y:0,width:100,height:90}));const points=[[10,20],[90,20],[90,80],[10,80]],local=h.c.livePoints(points,{x:5,y:10},-1);assert.equal(JSON.stringify(h.c.livePoints(local,{x:5,y:10})),JSON.stringify(points));
 const f=h.f,global=f.markers.map(([x,y])=>[x+140,y+782]);assert.equal(h.c.liveCropCoversCard(global,{x:140,y:782,width:f.width,height:f.height},f,W,H),true);assert.equal(h.c.liveCropCoversCard(global,{x:155,y:782,width:f.width,height:f.height},f,W,H),false);
}
console.log('PASS: ROI crop, real marker detection and OMR, full-frame fallback, no stale capture, QR and student checks. Synthetic ROI uses '+shares.map(x=>Math.round(x*100)+'%').join(', ')+' of full-frame pixels.');
// Additional integration with the same production decoder, when installed.
let realQR;try{realQR={decode:require('jsqr'),create:require('qrcode').create}}catch{}
if(realQR){successfulCapture(realQR);console.log('PASS: actual QR matrix decoded from the cropped synthetic camera frame.');}
