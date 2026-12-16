/* U2 compact: distinct QR version, same scoring, variable height. */
const ExamCompact=(()=>{
function geometry(n){const old=ExamOMR.layout(n),height=236+(Math.ceil(n/2)-1)*30;return {width:800,height,markers:[[20,20],[780,20],[780,height-20],[20,height-20]],layout:old.map(q=>({...q,y:q.y-80,options:q.options.map(o=>({...o,y:o.y-80}))}))}}
const code=n=>{geometry(n);return 'EDUQR:OMR:U2:'+n+':ABCDE'};
function draw(n){const f=geometry(n),c=document.createElement('canvas');c.width=f.width*2;c.height=f.height*2;const g=c.getContext('2d');g.scale(2,2);g.fillStyle='white';g.fillRect(0,0,f.width,f.height);g.fillStyle='black';for(const [x,y] of f.markers)g.fillRect(x-10,y-10,20,20);const qr=document.createElement('div');new QRCode(qr,{text:code(n),width:120,height:120,correctLevel:QRCode.CorrectLevel.M});g.drawImage(qr.querySelector('canvas'),340,20);g.font='18px Arial';for(const q of f.layout){if(q.q===1||q.q===Math.ceil(n/2)+1)q.options.forEach((o,j)=>g.fillText('ABCDE'[j],o.x-6,165));g.fillText(String(q.q).padStart(2,'0'),q.x-47,q.y+6);for(const o of q.options){g.beginPath();g.arc(o.x,o.y,o.r,0,Math.PI*2);g.lineWidth=1.8;g.stroke()}}return c}
/* Local registration from the printed circle outlines, not the filled answers.
 A shared displacement per row is accepted only when at least three outlines agree. */
function read(image,n){const f=geometry(n);if(image.width!==f.width||image.height!==f.height)throw Error('Formato compacto inválido.');const data=image.data,w=f.width,h=f.height;
 const gray=(x,y)=>{const i=(y*w+x)*4;return (data[i]+data[i+1]+data[i+2])/3};
 function density(x,y,r,threshold=128){let dark=0,count=0;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(i*i+j*j>r*r)continue;dark+=Number(gray(x+i,y+j)<threshold);count++}return dark/count}
 for(const [x,y] of f.markers)if(density(x,y,5)<.8)throw Error('Marcadores inválidos.');
 const angles=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
 function outline(o,dx,dy){let hits=0;for(const [c,s] of angles){const x=o.x+dx,y=o.y+dy;let ink=255;for(const r of [9,10,11])ink=Math.min(ink,gray(x+Math.round(c*r),y+Math.round(s*r)));const outside=gray(x+Math.round(c*14),y+Math.round(s*14));if(ink<Math.min(180,outside-35))hits++}return hits/24}
 function registration(q){let best=null;for(let dy=-8;dy<=8;dy+=2)for(let dx=-10;dx<=10;dx+=2){const votes=q.options.map(o=>outline(o,dx,dy)).sort((a,b)=>b-a),support=votes.filter(v=>v>=.625).length;if(support<3)continue;const score=(votes[0]+votes[1]+votes[2]+votes[3])/4-.004*Math.hypot(dx,dy);if(!best||score>best.score)best={dx,dy,score,support}}return best}
 return f.layout.map(q=>{const fit=registration(q);if(!fit)return {q:q.q,values:q.options.map(o=>density(o.x,o.y,6)),answer:'?'};const values=q.options.map(o=>density(o.x+fit.dx,o.y+fit.dy,6));return {q:q.q,values,answer:ExamOMR.classify(values),offset:[fit.dx,fit.dy]}})}

return {geometry,code,draw,read};
})();