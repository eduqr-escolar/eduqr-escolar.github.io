(()=>{'use strict';
const $=id=>document.getElementById(id),E=ExamOMR,U=UniversalCard,F=ExamFixture,say=t=>$('status').textContent=t;let exam=null,cards=new Map(),model=null,results=new Map(),current=null,reading=false,fixtureRows=[],fixtureContext=null,cloudMode=false,busy=false,examRevision=null,savedSignature=null,launchPending=new Set();
const node=(tag,t)=>{const x=document.createElement(tag);if(t!==undefined)x.textContent=t;return x};
function select(values,selected){const s=node('select');for(const [v,t] of values)s.append(new Option(t,v));s.value=selected;return s}
let keyChoicesLocked=false;
function lockSetup(v){keyChoicesLocked=v;for(const id of [...uiExamFields,'makeKey','createExam'])$(id).disabled=v;for(const row of $('keys').querySelectorAll('.key-question'))row.disabled=v}
let uiExamOwner=null,accountClasses=[],classState={};
function linkedExamSubject(){if(uiExamOwner)EduQRClasses.selectSubject($('subject'),classState,uiExamOwner,$('class').value,$('subject').value)}
$('class').addEventListener('change',linkedExamSubject);const uiExamFields=['class','subject','n','total','period','slot'];
let setupYear;

function resetExamPeriod(day=SchoolCalendar.date()){
 setupYear=Number(day.slice(0,4));
 $('period').value='1';
}
function keyValues(){return Array.from($('keys').querySelectorAll('.key-question'),row=>row.querySelector('.key-annul input').checked?'*':row.querySelector('.key-choice input:checked')?.value||'')}
function validLastKey(a){return Array.isArray(a)&&a.length>=1&&a.length<=50&&a.every(v=>['','A','B','C','D','E','*'].includes(v))}
let lastKeyMemory=[];
let savedKeys=[],keyLibraryBusy=false,loadedKey=null;
const keyStatus=message=>$('keyLibraryStatus').textContent=message;

function syncKeyEditor(){
 if(!$('keyEditor'))return;
 $('keyEditor').hidden=!cloudMode;
 $('keyLibrary').hidden=!cloudMode;
 $('keySave').textContent=loadedKey?'Salvar alterações':'Salvar gabarito';
 $('keyNew').hidden=!loadedKey&&!$('keyName').value.trim()&&!keyValues().some(Boolean);
 $('keyManagement').hidden=!loadedKey;
 $('savedKeys').disabled=keyLibraryBusy||!savedKeys.length;
 for(const id of ['keySave','keyNew','keyCopy','keyDelete','keyRefresh','keyName'])$(id).disabled=keyLibraryBusy;
}

function renderKeyLibrary(){
 const choices=$('savedKeys');
 const placeholder=new Option(savedKeys.length?'Selecione um gabarito':'Nenhum gabarito salvo','');
 placeholder.disabled=true;
 choices.replaceChildren(placeholder,...savedKeys.map(k=>new Option(k.name+' · '+k.answers.length+' questões',k.id)));
 const current=savedKeys.find(key=>key.id===loadedKey?.id&&key.revision===loadedKey.revision);
 choices.value=current?.id||'';
 syncKeyEditor();
}

async function refreshKeyLibrary(){
 try{
  savedKeys=await ExamCloud.listKeys();
  $('keyRefresh').hidden=true;
  renderKeyLibrary();
 }catch{
  $('keyRefresh').hidden=false;
  keyStatus('Não foi possível carregar os gabaritos salvos.');
 }
}

function keyHasChanges(){
 const name=$('keyName').value.trim(),answers=keyValues();
 return loadedKey
  ?name!==loadedKey.name||JSON.stringify(answers)!==JSON.stringify(loadedKey.answers)
  :!!name||answers.some(Boolean);
}

function setKeyEditor(key){
 loadedKey=key;
 if(key)$('n').value=String(key.answers.length);
 else if(!$('n').validity.valid)$('n').value='10';
 keyForm(key?.answers||[]);
 $('keyName').value=key?.name||'';
 keyStatus('');
 storeLastKey(keyValues());
 rememberExamUI();
 renderKeyLibrary();
}

function openSavedKey(){
 if(busy||reading||exam||keyLibraryBusy)return;
 const key=savedKeys.find(row=>row.id===$('savedKeys').value);
 if(key&&(!keyHasChanges()||confirm('Descartar as alterações e abrir este gabarito?')))setKeyEditor(key);
 else renderKeyLibrary();
}

async function keyAction(action){
 if(busy||reading||exam||!cloudMode||keyLibraryBusy)return;
 keyLibraryBusy=true;
 lockSetup(true);
 syncKeyEditor();
 keyStatus('');
 try{
  if(action==='refresh'){await refreshKeyLibrary();return}
  if(action==='delete'){
   if(!loadedKey||!confirm('Excluir o gabarito '+loadedKey.name+'? As avaliações corrigidas serão preservadas.'))return;
   await ExamCloud.deleteKey(loadedKey);
   savedKeys=savedKeys.filter(key=>key.id!==loadedKey.id);
   setKeyEditor(null);
   keyStatus('Gabarito excluído.');
   return;
  }
  const answers=keyValues();
  let name=$('keyName').value.trim();
  if(!name)throw Error('Informe o nome do gabarito.');
  if(!$('n').value||answers.length!==Number($('n').value)||answers.some(answer=>!answer))throw Error('Preencha a resposta de todas as questões.');
  const previous=action==='save'?loadedKey:null;
  if(previous&&!confirm('Salvar as alterações neste gabarito? As correções anteriores serão preservadas.'))return;
  if(action==='copy'&&name===loadedKey?.name)name=name.slice(0,112)+' (cópia)';
  const row=await ExamCloud.saveKey(name,answers,previous);
  savedKeys=[...savedKeys.filter(key=>key.id!==row.id),row]
   .sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.id.localeCompare(b.id));
  setKeyEditor(row);
  keyStatus('Gabarito salvo.');
 }catch(e){
  keyStatus(e.message||'Não foi possível concluir.');
  if(/Atualize a lista/.test(e.message||'')){
   await refreshKeyLibrary();
   $('keyLibrary').open=true;
   if($('keyRefresh').hidden)keyStatus('O gabarito mudou em outro aparelho. Abra a versão atual na lista.');
  }
 }finally{
  keyLibraryBusy=false;
  lockSetup(false);
  syncKeyEditor();
 }
}

if($('keyEditor')){
 $('savedKeys').onchange=openSavedKey;
 $('keyName').oninput=syncKeyEditor;
 $('keyNew').onclick=()=>{
  if(busy||reading||exam||keyLibraryBusy)return;
  if(keyHasChanges()&&!confirm('Descartar as alterações e começar um novo gabarito?'))return;
  setKeyEditor(null);
  $('keys').querySelector('input[type=radio]:not(:disabled)')?.focus();
 };
 for(const [id,action] of [['keyRefresh','refresh'],['keySave','save'],['keyCopy','copy'],['keyDelete','delete']])$(id).onclick=()=>keyAction(action);
}

function readLastKey(){try{const a=JSON.parse(localStorage.getItem('eduqr-last-key:'+uiExamOwner)||'null');if(validLastKey(a))return a}catch{}return lastKeyMemory.slice()}
function storeLastKey(a){if(!validLastKey(a))return;lastKeyMemory=a.slice();try{localStorage.setItem('eduqr-last-key:'+uiExamOwner,JSON.stringify(a))}catch{}}
async function recoverLastKey(){if(readLastKey().length)return;try{const history=await ExamCloud.history();const latest=history.find(x=>validLastKey(x.config?.key)&&x.config.key.every(Boolean));if(latest)storeLastKey(latest.config.key)}catch{}}
function saveLastKey(){if(!cloudMode||!uiExamOwner||exam)return;storeLastKey(keyValues())}
function resizeKey(a,n){return Array.from({length:n},(_,i)=>['A','B','C','D','E','*'].includes(a[i])?a[i]:'')}
function rememberExamUI(){if(!cloudMode||!uiExamOwner)return;try{const p={fields:Object.fromEntries(uiExamFields.map(id=>[id,$(id).value])),key:keyValues(),id:exam?.id||null,student:$('studentChoice').value,year:setupYear,bimestreDefault:1};sessionStorage.setItem('eduqr-provas-ui:'+uiExamOwner,JSON.stringify(p))}catch{}}
function readExamUI(){try{return JSON.parse(sessionStorage.getItem('eduqr-provas-ui:'+uiExamOwner)||'null')}catch{return null}}
function restoreExamFields(p){const last=readLastKey();if(!p){if(last.length){$('n').value=String(last.length);keyForm(last)}return;}for(const id of uiExamFields)if(typeof p.fields?.[id]==='string'&&(id!=='period'||((p.id||p.bimestreDefault===1)&&Number(p.year??p.fields.year)===setupYear&&['1','2','3','4'].includes(p.fields[id]))))$(id).value=p.fields[id];const saved=validLastKey(p.key)&&p.key.some(Boolean)?p.key:[];if(p.id&&saved.length)keyForm(saved);else if(last.length){if(!saved.length)$('n').value=String(last.length);keyForm(last)}else if(saved.length){keyForm(saved);storeLastKey(saved)}else keyForm([])}
$('keys').addEventListener('change',()=>{saveLastKey();syncKeyEditor();rememberExamUI()});document.addEventListener('change',rememberExamUI);document.addEventListener('input',rememberExamUI);window.addEventListener('pagehide',rememberExamUI);
function drawModel(n){return ExamCompact.draw(n)}
$('printFormat').onchange=()=>{if(!exam||busy)return;model=drawModel(exam.n);$('cards').replaceChildren(model)};
function updateKeyProgress(){const values=keyValues(),progress=$('keyProgress');if(progress)progress.textContent=values.filter(Boolean).length+' de '+values.length+' questões definidas'}
function keyForm(previous=keyValues()){
 const n=Number($('n').value);E.layout(n);const values=resizeKey(previous,n);$('keys').replaceChildren();
 for(let i=0;i<n;i++){
  const row=node('fieldset');row.className='key-question';row.disabled=keyChoicesLocked;
  const legend=node('legend','Questão '+(i+1));legend.className='key-question-legend';row.append(legend);
  const number=node('span',String(i+1).padStart(2,'0'));number.className='key-number';number.setAttribute('aria-hidden','true');row.append(number);
  const choices=node('div');choices.className='key-options';
  for(const letter of 'ABCDE'){
   const label=node('label');label.className='key-choice';
   const field=node('input');field.type='radio';field.name='official-key-q'+(i+1);field.value=letter;field.required=true;field.checked=values[i]===letter;field.disabled=values[i]==='*';field.setAttribute('aria-label','Questão '+(i+1)+', alternativa '+letter);
   const text=node('span',letter);text.setAttribute('aria-hidden','true');label.append(field,text);choices.append(label);
  }
  row.append(choices);
  const annulLabel=node('label');annulLabel.className='key-annul';const annul=node('input');annul.type='checkbox';annul.checked=values[i]==='*';annul.setAttribute('aria-label','Anular questão '+(i+1));annulLabel.append(annul,document.createTextNode('Anular'));row.append(annulLabel);
  annul.addEventListener('change',()=>{for(const field of choices.querySelectorAll('input'))field.disabled=annul.checked;});
  row.addEventListener('change',updateKeyProgress);$('keys').append(row);
 }
 const progress=node('p');progress.id='keyProgress';progress.setAttribute('role','status');$('keys').append(progress);updateKeyProgress();syncKeyEditor();
}
$('makeKey').onclick=()=>{if(busy||reading)return;try{keyForm();say('Preencha o gabarito.')}catch(e){say(e.message)}};
function examGradeCount(context,rows){
 const {year,turma,subject,period}=context;
 if(period==='annual'||GradeRules.usesEnteredGrades(year))return 3;

 const counts=new Set();
 for(const row of rows){
  const count=row.draft?.[period]?.count??row.stored?.published?.[period]?.count;
  if(count!==undefined)counts.add(count);
 }
 if(counts.size>1)throw Error('A planilha tem quantidades diferentes de avaliações neste bimestre. Confira os lançamentos em Notas.');
 const [savedCount]=counts;
 if([2,3].includes(savedCount))return savedCount;
 if(savedCount!==undefined)throw Error('Confira a configuração do bimestre em Notas.');

 try{
  const notes=JSON.parse(sessionStorage.getItem('eduqr-notas-ui:'+uiExamOwner)||'null');
  const fields=notes?.fields;
  if(notes?.loaded&&Number(fields?.year)===year&&fields.class===turma&&fields.subject===subject&&fields.period===period&&['2','3'].includes(fields.count)){
   return Number(fields.count);
  }
 }catch{}
 return 3;
}

$('createExam').onclick=async()=>{
 if(busy||reading||keyLibraryBusy)return;
 busy=true;
 lockSetup(true);
 try{
  const day=SchoolCalendar.date(),year=Number(day.slice(0,4));
  if(year!==setupYear){
   resetExamPeriod(day);
   throw Error('O ano letivo mudou. Confira o bimestre e inicie a correção novamente.');
  }

  const n=Number($('n').value),total=Number($('total').value),key=keyValues();
  if(key.length!==n||key.some(k=>!k))throw Error('Preencha o gabarito de todas as questões.');
  E.score(key,key.map(()=>''),total);

  const turma=$('class').value;
  const subject=(cloudMode?EduQRClasses.subject(classState,uiExamOwner,turma):'')||$('subject').value.trim();
  const period=$('period').value,slot=$('slot').value;
  if(!(cloudMode?accountClasses:F.classes).includes(turma)||!subject||subject.length>100)throw Error('Selecione a turma e a disciplina.');
  if(!['1','2','3','4'].includes(period)||!['1','2','3','r1','r2','r3','f'].includes(slot))throw Error('Selecione o bimestre e o destino da nota.');

  const ctx={year,turma,subject,period:slot==='f'?'annual':period};
  const rosterRows=cloudMode?await ExamCloud.load(ctx):[];
  ctx.count=examGradeCount(ctx,rosterRows);
  if(slot!=='f'&&Number(slot.replace('r',''))>ctx.count)throw Error('A planilha deste bimestre tem apenas duas avaliações. Selecione um destino de 1 ou 2.');
  const loaded=cloudMode?rosterRows:F.rows(ctx);
  const nextModel=drawModel(n);
  if(exam&&!confirm('Criar nova prova? Confira se as correções e notas desta avaliação foram salvas.'))return;

  const destination=$('slot').selectedOptions[0].textContent;
  const title=(slot==='f'?destination+' · '+subject:destination+' · '+period+'º bimestre · '+subject).slice(0,100);
  const nextExam={id:crypto.randomUUID(),n,total,year,key,title,turma,subject,period,slot,count:ctx.count};
  const nextResults=new Map();
  const revision=cloudMode?await ExamCloud.saveExam(nextExam,nextResults,null):null;

  storeLastKey(key);
  closeEdit();
  launchPending.clear();
  exam=nextExam;
  examRevision=revision;
  savedSignature=cloudMode?JSON.stringify([exam,[]]):null;
  stopCamera();
  resetSource();
  cards=new Map(loaded.map(r=>[r.s.id,r.s.nome]));
  model=nextModel;
  results=nextResults;
  fixtureContext=ctx;
  fixtureRows=loaded;
  clearTransfer();
  renderFixture();
  current=null;
  $('cards').replaceChildren(model);
  $('identity').textContent='';
  $('confirmScore').disabled=true;
  for(const id of ['print','scan','report'])$(id).hidden=false;
  report();
  $('setup').hidden=true;
  $('scan').scrollIntoView({block:'start'});
  say([...cards.keys()].some(isPendingStudent)?'Selecione o estudante e fotografe o gabarito.':'Nenhum estudante pendente de correção para o destino selecionado.');
  rememberExamUI();
 }catch(e){say(e.message)}
 finally{
  busy=false;
  lockSetup(false);
  pending();
  scorePreview();
 }
};
$('downloadPNG').onclick=()=>{if(!model||!exam)return;const filename='eduqr-universal-'+$('printFormat').value+'-'+exam.n+'-questoes.png';model.toBlob(blob=>{if(!blob)return;const u=URL.createObjectURL(blob),a=node('a');a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)},'image/png')};
$('printCards').onclick=()=>{if(!model||!exam){say('Gere o gabarito antes de imprimir.');return}$('printDetails').open=true;requestAnimationFrame(()=>requestAnimationFrame(()=>window.print()))};
// The correction queue is directly linked to the selected grade-sheet cell.
function hasRecordedGrade(id){
 if(!exam||!fixtureContext)return false;
 const draft=fixtureRows.find(r=>r.s.id===id)?.draft;
 if(!draft)return false;
 if(exam.slot==='f')return GradeRules.valid(draft.final);
 const rec=exam.slot.startsWith('r'),index=Number(exam.slot.replace('r',''))-1;
 return GradeRules.valid(draft[fixtureContext.period]?.ex?.[index]?.[rec?'r':'n']);
}
function isPendingStudent(id){return !!exam&&cards.has(id)&&!hasRecordedGrade(id);}
function pending(){
 const s=$('studentChoice'),previous=s.value,available=[...cards].filter(([id])=>isPendingStudent(id));
 s.replaceChildren(new Option(exam&&!available.length?'Nenhum estudante pendente':'Selecione o estudante',''),...available.map(([id,name])=>new Option(name+' · '+id,id)));
 if(available.some(([id])=>id===previous))s.value=previous;
 s.disabled=!exam||!available.length||reading||busy||!!sourceStudent||!!cameraStudent;
 $('cameraStart').disabled=!exam||busy||reading||!!cameraStudent||!isPendingStudent(s.value);
}
function setGradeRows(rows){
 // An intentionally cleared grade must never be reinserted by a stale retry.
 const recordedPending=[...launchPending].filter(hasRecordedGrade);
 fixtureRows=rows;
 cards=new Map(rows.map(r=>[r.s.id,r.s.nome]));
 for(const id of [...launchPending])if(!cards.has(id)||(recordedPending.includes(id)&&!hasRecordedGrade(id)))launchPending.delete(id);
 if(editingId&&(!cards.has(editingId)||!hasRecordedGrade(editingId)))closeEdit();
 renderFixture();
}
async function syncGradeSheet(){
 const eid=exam?.id,ctx=fixtureContext;
 if(!cloudMode||!eid||!ctx)return;
 const rows=await ExamCloud.load(ctx);
 if(exam?.id!==eid||fixtureContext!==ctx)throw Error('Avaliação alterada. Reabra a correção.');
 setGradeRows(rows);report();
}
async function refreshCorrectionQueue(){
 if(!cloudMode||!exam||busy||reading||stream||cameraStudent)return;
 busy=true;pending();
 try{await syncGradeSheet();if(sourceStudent&&!isPendingStudent(sourceStudent)){resetSource();say('O estudante já possui nota na planilha ou não está mais na turma. Lista atualizada.');}}
 catch(e){say('Não foi possível atualizar a lista de correção: '+(e.message||e));}
 finally{busy=false;pending();scorePreview();updateRecovery();rememberExamUI();}
}
window.addEventListener('focus',refreshCorrectionQueue);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshCorrectionQueue();});

function paintRecognition(answers){if(!current?.image||!exam)return;const c=$('normalized'),g=c.getContext('2d'),im=current.image;g.putImageData(im,0,0);const geometry=im.height===E.H?E.layout(exam.n):ExamCompact.geometry(exam.n).layout;g.save();try{g.lineWidth=3.5;g.lineJoin='round';g.font='bold 15px Arial';g.textAlign='center';g.textBaseline='middle';for(let i=0;i<geometry.length;i++){const q=geometry[i],f=E.feedback(exam.key[i],answers[i],current.marks[i]?.values);g.strokeStyle=f.color;g.fillStyle=f.color;for(const j of f.indices){const p=q.options[j];g.beginPath();g.arc(p.x,p.y,p.r+3.5,0,Math.PI*2);g.stroke()}g.fillText(f.label,q.x-19,q.y)}}finally{g.restore()}}
function scorePreview(){$('markAnswer').disabled=busy||reading;try{if(!current)throw Error('Leia o gabarito.');const a=current.answers;paintRecognition(a);const v=E.score(exam.key,a,exam.total);$('scorePreview').textContent=v.hits+'/'+exam.n+' acertos · '+v.misses+' erros · Nota '+v.grade.toLocaleString('pt-BR');$('confirmScore').disabled=busy||reading||current.studentId!==$('studentChoice').value||!isPendingStudent(current.studentId)}catch(e){$('scorePreview').textContent=current?'Resolva as marcações duvidosas na foto para confirmar.':'';$('confirmScore').disabled=true}}
$('studentChoice').onchange=()=>{pending();scorePreview();rememberExamUI()};
let source=null,points=[],stream=null,sourceExam=null,sourceStudent=null,cameraStudent=null,guideBounds=null,autoTimer=null,autoLast=null,autoSince=0,autoCanvas=null,autoFrameTime=-1,autoAttempt=0,autoQRAt=-Infinity,autoFullAt=-Infinity,autoQRFound=null,autoRecovery=false,cameraGeneration=0;const markerNames=['superior esquerdo','superior direito','inferior direito','inferior esquerdo'];
function resetRead(){current=null;closeMarkAdjustment();$('confirmScore').disabled=true;$('identity').textContent='';$('normalized').hidden=true;const legend=$('correctionLegend');if(legend)legend.hidden=true;pending();scorePreview()}
function stopCamera(){cameraGeneration++;stopAuto();guideBounds=null;$('cameraFrame').hidden=true;$('cameraGuide').replaceChildren();cameraStudent=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('camera').srcObject=null;$('camera').hidden=true;$('cameraStart').hidden=false;$('cameraCapture').hidden=true;$('cameraStop').hidden=true;pending()}
function resetSource(){source=null;points=[];$('alignHint').textContent='Toque no centro do quadrado '+markerNames[0]+'.';sourceExam=null;sourceStudent=null;$('discardPhoto').hidden=true;$('alignment').hidden=true;resetRead()}
/* Live alignment checks only small regions near the four expected fiducials. */
// QR corners locate the printed U2 model; real fiducials remain mandatory.
function qrMarkerPrediction(qr,f,w,h,code){
 if(qr?.data!==code||!qr.location)return null;
 const l=qr.location, corners=['topLeftCorner','topRightCorner','bottomRightCorner','bottomLeftCorner'].map(k=>[l[k]?.x,l[k]?.y]);
 if(corners.some(p=>!p.every(Number.isFinite)))return null;
 const size=Math.min(...corners.map((p,i)=>Math.hypot(p[0]-corners[(i+1)%4][0],p[1]-corners[(i+1)%4][1])));
 if(size<28)return null;
 try{const map=ExamAlign.transform([[340,20],[460,20],[460,140],[340,140]],corners),expected=f.markers.map(p=>map(...p)),scales=f.markers.map(([x,y],i)=>{const q=map(x+20,y);return Math.hypot(q[0]-expected[i][0],q[1]-expected[i][1])});
 if(expected.some(([x,y],i)=>!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(scales[i])||scales[i]<5||x<scales[i]/2||y<scales[i]/2||x>=w-scales[i]/2||y>=h-scales[i]/2))return null;
 return {expected,scales};}catch{return null}
}
// Decode a small native-resolution region first; retain a periodic full-frame search.
function qrRegion(image,cx,cy,radius){
 const x=Math.max(0,Math.floor(cx-radius)),y=Math.max(0,Math.floor(cy-radius)),right=Math.min(image.width,Math.ceil(cx+radius)),bottom=Math.min(image.height,Math.ceil(cy+radius)),w=right-x,h=bottom-y;
 if(w<28||h<28)return null;
 const data=new Uint8ClampedArray(w*h*4);
 for(let j=0;j<h;j++){const start=((y+j)*image.width+x)*4;data.set(image.data.subarray(start,start+w*4),j*w*4)}
 return {data,width:w,height:h,x,y};
}
function contrastQR(region){
 const histogram=new Uint32Array(256),data=region.data,n=region.width*region.height;
 for(let i=0;i<data.length;i+=4)histogram[(data[i]*77+data[i+1]*150+data[i+2]*29)>>8]++;
 let lo=0,hi=255,a=0,b=0;const cut=Math.max(1,Math.floor(n*.04));
 while(lo<255&&(a+=histogram[lo])<cut)lo++;
 while(hi>0&&(b+=histogram[hi])<cut)hi--;
 if(hi-lo<12||hi-lo>180)return null;
 const out=new Uint8ClampedArray(data.length),gain=255/(hi-lo);
 for(let i=0;i<data.length;i+=4){const v=(((data[i]*77+data[i+1]*150+data[i+2]*29)>>8)-lo)*gain;out[i]=out[i+1]=out[i+2]=v;out[i+3]=255}
 return out;
}
function decodeQRRegion(image,region,code,enhance=false){
 let q=jsQR(region.data,region.width,region.height,{inversionAttempts:'dontInvert'});
 if(q?.data!==code&&enhance){const adjusted=contrastQR(region);if(adjusted)q=jsQR(adjusted,region.width,region.height,{inversionAttempts:'dontInvert'})}
if(q?.data!==code||!q.location)return null;
 const location={};for(const [key,p] of Object.entries(q.location))location[key]=p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x+(region.x||0),y:p.y+(region.y||0)}:p;
 return {...q,location};
}
function locateExamQR(image,code,hint=null,previous=null,full=true){
 const regions=[];
 if(previous?.length===4&&previous.every(p=>p.every(Number.isFinite))){const xs=previous.map(p=>p[0]),ys=previous.map(p=>p[1]);regions.push(qrRegion(image,(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2,Math.max(40,Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))*1.15)))}
 if(hint)regions.push(qrRegion(image,hint.x,hint.y,Math.max(48,hint.size*1.35)));
 for(const region of regions){if(!region)continue;const q=decodeQRRegion(image,region,code,full);if(q)return q}
 return full?decodeQRRegion(image,image,code):null;
}
function findQRMarkers(image,f,code,hint=null,previous=null,full=true){
 const qr=locateExamQR(image,code,hint,previous,full);if(qr?.data!==code)return {found:null,identified:false};
 const corners=['topLeftCorner','topRightCorner','bottomRightCorner','bottomLeftCorner'].map(key=>[qr.location?.[key]?.x,qr.location?.[key]?.y]);const outline=corners.every(p=>p.every(Number.isFinite))?corners:null;const p=qrMarkerPrediction(qr,f,image.width,image.height,code);if(!p)return {found:null,identified:true,outline};
 const found=p.expected.map((q,i)=>{const size=p.scales[i],tolerance=Math.max(12,size*3.2);const normal=alignedMarkers(image,[q],size,tolerance)?.[0]||alignedMarkers(image,[q],size,tolerance,markerThreshold(image,q,size))?.[0];if(normal)return normal;const wide=Math.min(Math.max(tolerance,size*5),Math.min(image.width,image.height)*.16);return alignedMarkers(image,[q],size,wide,markerThreshold(image,q,size))?.[0]});
 return {found:found.every(Boolean)&&new Set(found.map(p=>p.join(','))).size===4?found:null,identified:true,outline};
}
function markerThreshold(image,point,size){
 const r=qrRegion(image,point[0],point[1],Math.max(12,size*3));if(!r)return 330;
 let min=765,max=0;for(let i=0;i<r.data.length;i+=4){const v=r.data[i]+r.data[i+1]+r.data[i+2];min=Math.min(min,v);max=Math.max(max,v)}
 return max-min<75?330:Math.max(180,Math.min(570,min+(max-min)*.40));
}
function alignedMarkers(image,expected,size,tolerance,threshold=330){
 const {width:w,height:h,data}=image;if(!Number.isFinite(size)||size<5||![1,4].includes(expected.length))return null;
 const out=[];for(const [cx,cy] of expected){const reach=Math.ceil(tolerance+size*.9),x0=Math.max(0,Math.floor(cx-reach)),y0=Math.max(0,Math.floor(cy-reach)),x1=Math.min(w,Math.ceil(cx+reach+1)),y1=Math.min(h,Math.ceil(cy+reach+1)),rw=x1-x0,rh=y1-y0;if(rw<1||rh<1)return null;
 const seen=new Uint8Array(rw*rh),q=new Int32Array(rw*rh);let best=null,dist=Infinity;const dark=i=>{const p=((y0+Math.floor(i/rw))*w+x0+i%rw)*4;return data[p]+data[p+1]+data[p+2]<threshold};
 for(let i=0;i<seen.length;i++){if(seen[i]||!dark(i))continue;seen[i]=1;q[0]=i;let a=0,b=1,l=rw,t=rh,r=0,bot=0,sx=0,sy=0;while(a<b){const k=q[a++],x=k%rw,y=Math.floor(k/rw);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);bot=Math.max(bot,y);sx+=x;sy+=y;for(const j of [x?k-1:-1,x<rw-1?k+1:-1,y?k-rw:-1,y<rh-1?k+rw:-1])if(j>=0&&!seen[j]&&dark(j)){seen[j]=1;q[b++]=j}}
 const bw=r-l+1,bh=bot-t+1,px=x0+sx/b,py=y0+sy/b,d=Math.hypot(px-cx,py-cy);if(l===0||t===0||r===rw-1||bot===rh-1||bw<size*.45||bh<size*.45||bw>size*1.9||bh>size*1.9||bw/bh<.65||bw/bh>1.5||b/(bw*bh)<.65||d>tolerance)continue;if(d<dist){best=[px,py];dist=d}}
 if(!best)return null;out.push(best)}return out
}
function stableAlignment(prev,next,tolerance){return !!prev&&!!next&&prev.length===4&&next.length===4&&next.every((p,i)=>Math.hypot(p[0]-prev[i][0],p[1]-prev[i][1])<=tolerance)}
function stopAuto(){if(autoTimer!==null)clearInterval(autoTimer);autoTimer=null;autoLast=null;autoSince=0;autoFrameTime=-1;autoAttempt=0;autoQRAt=-Infinity;autoFullAt=-Infinity;autoQRFound=null;autoRecovery=false;autoCanvas=null}
function startAuto(){stopAuto();autoCanvas=node('canvas');autoTimer=setInterval(autoTick,140)}
function cameraMessage(text){const el=$('cameraHint');if(el.textContent!==text)el.textContent=text}
function cameraOverlay(state,qrPoints=null,markers=null,k=1){
 const svg=$('cameraGuide');svg.dataset.state=state;
 svg.classList.toggle('aligned',state==='ready'||state==='capture');
 const polygon=svg.querySelector('#detectedQR'),border=svg.querySelector('#detectedCard');
 const valid=p=>Array.isArray(p)&&p.length===4&&p.every(q=>q.length===2&&q.every(Number.isFinite))&&Number.isFinite(k)&&k>0;
 for(const [el,p] of [[polygon,qrPoints],[border,markers]]){if(!el)continue;el.setAttribute('points',valid(p)?p.map(([x,y])=>(x/k)+','+(y/k)).join(' '):'');}
}
// Live ROI uses the same pixel scale as the old full-frame canvas. All tracked
// positions stay in scaled video coordinates; only the image being read is cropped.
function liveRect(w,h,left,top,right,bottom){
 const x=Math.max(0,Math.min(w-1,Math.floor(left))),y=Math.max(0,Math.min(h-1,Math.floor(top))),r=Math.min(w,Math.max(x+1,Math.ceil(right))),b=Math.min(h,Math.max(y+1,Math.ceil(bottom)));
 return {x,y,width:r-x,height:b-y};
}
function liveCardRegion(w,h,guide,k,tracked=null){
 if(tracked?.length===4&&tracked.every(p=>p.length===2&&p.every(Number.isFinite))){
  const xs=tracked.map(p=>p[0]),ys=tracked.map(p=>p[1]),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const marker=Math.hypot(tracked[0][0]-tracked[1][0],tracked[0][1]-tracked[1][1])*20/760,pad=Math.max(24,marker*3,Math.min(right-left,bottom-top)*.12);
  if(right>left&&bottom>top)return liveRect(w,h,left-pad,top-pad,right+pad,bottom+pad);
 }
 const pad=Math.max(24,guide.width*k*20/800*2.5);
 return liveRect(w,h,guide.left*k-pad,guide.top*k-pad,(guide.left+guide.width)*k+pad,(guide.top+guide.height)*k+pad);
}
function livePoints(points,region,direction=1){return points?.map(([x,y])=>[x+direction*region.x,y+direction*region.y])||null}
function liveCameraImage(v,canvas,region,w,h){
 if(canvas.width!==region.width||canvas.height!==region.height){canvas.width=region.width;canvas.height=region.height}
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),sx=v.videoWidth/w,sy=v.videoHeight/h;
 ctx.drawImage(v,region.x*sx,region.y*sy,region.width*sx,region.height*sy,0,0,region.width,region.height);
 return ctx.getImageData(0,0,region.width,region.height);
}
function liveSearch(image,region,f,code,hint,expected,size,tol,now,force=false){
 const local=p=>livePoints(p,region,-1),global=p=>livePoints(p,region);
 const fresh=force||now-autoQRAt>=(autoQRFound?.found?280:140);
 if(fresh){
  autoQRAt=now;
  const found=findQRMarkers(image,f,code,{x:hint.x-region.x,y:hint.y-region.y,size:hint.size},local(autoQRFound?.outline),true);
  autoQRFound={identified:found.identified,outline:global(found.outline),found:global(found.found)};
 }
 let found=null;
 if(autoQRFound?.found){
  if(fresh)found=autoQRFound.found;
  else{
   const previous=autoLast||autoQRFound.found,localSize=Math.hypot(previous[0][0]-previous[1][0],previous[0][1]-previous[1][1])*20/760;
   found=global(alignedMarkers(image,local(previous),localSize,Math.max(8,localSize*1.5)));
  }
 }
 if(!found)found=global(alignedMarkers(image,local(expected),size,tol));
 return found;
}
function liveCropCoversCard(found,region,f,w,h){
 // A crop must not truncate any portion of the card that is visible in the
 // full video. A small perspective-projected margin covers the printed edges.
 try{
  const map=ExamAlign.transform(f.markers,found),corners=[[0,0],[f.width-1,0],[f.width-1,f.height-1],[0,f.height-1]].map(p=>map(...p));
  return corners.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&(region.x===0||x>=region.x-.01)&&(region.y===0||y>=region.y-.01)&&(region.x+region.width===w||x<region.x+region.width+.01)&&(region.y+region.height===h||y<region.y+region.height+.01));
 }catch{return false}
}
function autoTick(){
 const v=$('camera'),g=guideBounds;if(!stream||busy||reading||!exam||!g||!v.videoWidth||v.readyState<2||document.hidden||!autoCanvas)return;
 if(v.currentTime===autoFrameTime)return;autoFrameTime=v.currentTime;
 try{
  const f=ExamCompact.geometry(exam.n),code=ExamCompact.code(exam.n),k=Math.min(1,2000/Math.max(v.videoWidth,v.videoHeight)),aw=Math.round(v.videoWidth*k),ah=Math.round(v.videoHeight*k);
  const sx=g.width/f.width,sy=g.height/f.height,expected=f.markers.map(([x,y])=>[(g.left+x*sx)*k,(g.top+y*sy)*k]),size=20*sx*k,tol=Math.max(8,size*1.8),hint={x:(g.left+400*sx)*k,y:(g.top+80*sy)*k,size:120*sx*k},now=performance.now();
  let region=liveCardRegion(aw,ah,g,k,autoLast||autoQRFound?.found),image=liveCameraImage(v,autoCanvas,region,aw,ah),found=liveSearch(image,region,f,code,hint,expected,size,tol,now);
  const whole=region.x===0&&region.y===0&&region.width===aw&&region.height===ah;
  if(whole){autoFullAt=now;autoRecovery=false}
  // Escaped crop / lost tracking: throttle full-frame recovery, never crop the video preview.
  if(found&&!liveCropCoversCard(found,region,f,aw,ah))found=null;
  if((!found||!autoQRFound?.identified||autoRecovery)&&!whole&&now-autoFullAt>=650){
   autoFullAt=now;autoRecovery=false;region=liveRect(aw,ah,0,0,aw,ah);image=liveCameraImage(v,autoCanvas,region,aw,ah);
   found=liveSearch(image,region,f,code,hint,expected,size,tol,now,true);
   if(found&&!liveCropCoversCard(found,region,f,aw,ah))found=null;
  }
  if(!found){
   autoLast=null;autoSince=0;if(autoQRFound)autoQRFound.found=null;
   cameraOverlay(autoQRFound?.identified?'found':'search',autoQRFound?.outline,null,k);cameraMessage(autoQRFound?.identified?'QR Code localizado. Mostre o gabarito inteiro, incluindo as bordas.':'Aponte para o QR Code central, mantendo todo o gabarito visível.');return;
  }
  if(!stableAlignment(autoLast,found,Math.max(3,size*.40)))autoSince=now;
  autoLast=found;cameraOverlay('ready',autoQRFound?.outline,found,k);cameraMessage('Gabarito localizado. Mantenha o celular firme.');if(now-autoSince<160||now-autoAttempt<280)return;autoAttempt=now;
  // Preserve the old full-frame minimum side test as well as warp's local checks.
  if(found.some((p,i)=>Math.hypot(p[0]-found[(i+1)%4][0],p[1]-found[(i+1)%4][1])<Math.min(aw,ah)*.25))return;
  const local=livePoints(found,region,-1),normalized=ExamAlign.warp(image,local,f),qr=locateExamQR(normalized,code,{x:400,y:80,size:120},null,true);
  if(qr?.data!==ExamCompact.code(exam.n)){cameraMessage('Alinhado. Melhore a iluminação ou a nitidez do QR Code.');autoQRFound=null;autoQRAt=-Infinity;autoLast=null;autoSince=0;autoRecovery=true;return}
  const marks=ExamCompact.read(normalized,exam.n);cameraOverlay('capture',autoQRFound?.outline,found,k);if(!isPendingStudent(cameraStudent)||$('studentChoice').value!==cameraStudent)throw Error('Estudante alterado.');$('cameraHint').textContent='Capturando automaticamente...';const sid=cameraStudent;resetSource();source=image;points=local;sourceExam=exam.id;sourceStudent=sid;$('discardPhoto').hidden=false;showRecognition(normalized,marks);stopCamera();scorePreview();
 }catch(e){autoLast=null;autoSince=0;autoQRFound=null;autoQRAt=-Infinity;autoRecovery=true;$('cameraHint').textContent='Ajuste a posição ou use Capturar manualmente.';cameraOverlay('search')}
}
function drawGuide(){const v=$('camera'),w=v.videoWidth,h=v.videoHeight;if(!w||!h||!exam)return;const f=ExamCompact.geometry(exam.n),scale=Math.min(w*.92/f.width,h*.88/f.height),left=(w-f.width*scale)/2,top=(h-f.height*scale)/2;guideBounds={left,top,width:f.width*scale,height:f.height*scale,frameW:w,frameH:h};const svg=$('cameraGuide');svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.replaceChildren();svg.dataset.state='search';autoQRFound=null;autoRecovery=false;autoQRAt=-Infinity;autoFullAt=-Infinity;autoLast=null;autoSince=0;const add=(tag,attrs)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));svg.append(el)};const r=Math.max(8,Math.min(w,h)*.018);add('rect',{class:'card-guide',x:left,y:top,width:f.width*scale,height:f.height*scale,fill:'none',stroke:'#cbd5e1','stroke-width':Math.max(2,r*.18),'stroke-dasharray':r+' '+r*.5});for(const [x,y] of [[400,80]]){const cx=left+x*scale,cy=top+y*scale;add('path',{class:'guide-shade',d:'M0 0H'+w+'V'+h+'H0Z M'+(cx-70*scale)+' '+(cy-70*scale)+'h'+(140*scale)+'v'+(140*scale)+'h-'+(140*scale)+'Z',fill:'#000','fill-opacity':'.19','fill-rule':'evenodd'});add('rect',{class:'qr-target',x:cx-70*scale,y:cy-70*scale,width:140*scale,height:140*scale,rx:r*.18,fill:'none',stroke:'#fff','stroke-width':Math.max(3,r*.25)});add('path',{d:'M'+(cx-r*.4)+' '+cy+'H'+(cx+r*.4)+'M'+cx+' '+(cy-r*.4)+'V'+(cy+r*.4),stroke:'#fff','stroke-width':Math.max(1,r*.1)})}add('polygon',{id:'detectedQR',fill:'none','stroke-width':Math.max(3,r*.3)});add('polygon',{id:'detectedCard',fill:'none','stroke-width':Math.max(2,r*.22),'stroke-dasharray':r+' '+r*.5})};
$('camera').addEventListener('loadedmetadata',drawGuide);$('camera').addEventListener('resize',drawGuide);
function drawSource(){const c=$('sourcePreview');if(!source)return;c.width=source.width;c.height=source.height;const g=c.getContext('2d');g.putImageData(source,0,0);g.fillStyle='#e12d39';g.font='bold 24px Arial';points.forEach(([x,y],i)=>{g.beginPath();g.arc(x,y,7,0,Math.PI*2);g.fill();g.fillText(String(i+1),x+12,y-8)})}
function readPoints(){if(busy)throw Error('Aguarde a operação atual.');resetRead();if(!source||sourceExam!==exam?.id||!isPendingStudent(sourceStudent))throw Error('Capture novamente para esta prova.');let d,marks;const candidates=[{code:ExamCompact.code(exam.n),geometry:ExamCompact.geometry(exam.n),read:im=>ExamCompact.read(im,exam.n)},{code:U.code(exam.n),geometry:undefined,read:im=>E.readAligned(im,exam.n)}];for(const f of candidates){try{const im=ExamAlign.warp(source,points,f.geometry),qr=f.geometry?locateExamQR(im,f.code,{x:400,y:80,size:120},null,true):jsQR(im.data,im.width,im.height,{inversionAttempts:'dontInvert'});if(qr?.data!==f.code)continue;marks=f.read(im);d=im;break}catch(e){continue}}if(!d||!marks)throw Error('Modelo U1/U2 incompatível ou marcadores inválidos. Confira quantidade e alinhamento.');showRecognition(d,marks)}
let markIndex=-1;
function closeMarkAdjustment(){markIndex=-1;$('markAdjustment').hidden=true;}
function openMarkAdjustment(index){if(!current||index<0||index>=current.answers.length)return;markIndex=index;$('markQuestion').textContent='Questão '+(index+1)+' — ajuste a marcação na foto';$('markAnswer').value=current.answers[index];$('markCancel').hidden=current.answers.includes('?');$('markAdjustment').hidden=false;}
function nextUncertain(){const index=current?.answers.indexOf('?')??-1;if(index>=0)openMarkAdjustment(index);else closeMarkAdjustment();}
$('markAnswer').onchange=()=>{if(busy||reading||!current||markIndex<0)return;current.answers[markIndex]=$('markAnswer').value;scorePreview();nextUncertain();};
$('markCancel').onclick=()=>{if(!current?.answers.includes('?'))closeMarkAdjustment();};
$('normalized').onclick=e=>{if(busy||reading||!current||!exam)return;const canvas=$('normalized'),r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height,geometry=current.image.height===E.H?E.layout(exam.n):ExamCompact.geometry(exam.n).layout;const index=geometry.findIndex(q=>Math.abs(q.y-y)<=15&&x>=q.x-35&&x<=q.options[q.options.length-1].x+20);if(index>=0)openMarkAdjustment(index);};
function showRecognition(d,marks){const c=$('normalized');c.width=d.width;c.height=d.height;const g=c.getContext('2d');g.putImageData(new ImageData(d.data,d.width,d.height),0,0);c.hidden=false;const legend=$('correctionLegend');if(legend)legend.hidden=false;current={examId:exam.id,studentId:sourceStudent,image:new ImageData(d.data,d.width,d.height),marks,answers:marks.map(m=>m.answer)};$('identity').textContent='Modelo universal reconhecido · '+exam.turma+' · '+exam.subject+' · '+(exam.slot==='f'?'Prova final':exam.period+'º bimestre')+' · '+exam.n+' questões';$('alignment').hidden=true;nextUncertain();pending();scorePreview();say('Cartão alinhado. '+(current.answers.includes('?')?'Resolva as questões duvidosas na foto.':'Confira a foto e confirme a correção.'))}
function captureSource(im,w,h,examId,studentId,guide=null,exact=null){if(!isPendingStudent(studentId)||$('studentChoice').value!==studentId)throw Error('Estudante alterado. Fotografe novamente.');if(exam?.id!==examId)throw Error('Prova alterada durante leitura.');if(!w||!h)throw Error('Imagem indisponível.');resetSource();const factor=Math.min(1,2000/Math.max(w,h)),c=node('canvas');c.width=Math.round(w*factor);c.height=Math.round(h*factor);const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,c.width,c.height);source=g.getImageData(0,0,c.width,c.height);sourceExam=examId;sourceStudent=studentId;$('discardPhoto').hidden=false;pending();$('alignment').hidden=false;try{let last;const attempts=[];if(exact)attempts.push(()=>exact.map(([x,y])=>[x*factor,y*factor]));attempts.push(()=>{const f=ExamCompact.geometry(exam.n),p=findQRMarkers(source,f,ExamCompact.code(exam.n));if(!p.found)throw Error('QR ou marcadores não localizados.');return p.found});if(guide&&guide.frameW===w&&guide.frameH===h){const pad=Math.min(guide.width,guide.height)*.10,x=Math.max(0,Math.floor((guide.left-pad)*factor)),y=Math.max(0,Math.floor((guide.top-pad)*factor)),right=Math.min(c.width,Math.ceil((guide.left+guide.width+pad)*factor)),bottom=Math.min(c.height,Math.ceil((guide.top+guide.height+pad)*factor));if(right>x&&bottom>y)attempts.push(()=>ExamAlign.detect(g.getImageData(x,y,right-x,bottom-y)).map(([u,v])=>[u+x,v+y]))}attempts.push(()=>ExamAlign.detect(source));for(const attempt of attempts){try{points=attempt();readPoints();return}catch(e){last=e}}throw last||Error('Não foi possível reconhecer o cartão.')}catch(e){points=[];drawSource();$('alignment').hidden=false;$('alignHint').textContent='1 de 4: toque no centro do quadrado superior esquerdo.';$('alignment').scrollIntoView({block:'nearest'});say(e.message+' Ajuste os quatro marcadores na foto abaixo.')}}
$('discardPhoto').onclick=()=>{if(busy||reading)return;stopCamera();resetSource();say('Fotografia descartada. Selecione o estudante ou fotografe novamente.')};
$('sourcePreview').onclick=e=>{if(!source||busy||reading)return;if(points.length===4)points=[];resetRead();const c=$('sourcePreview'),r=c.getBoundingClientRect();points.push([(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]);drawSource();if(points.length===4){$('alignHint').textContent='Quatro pontos selecionados. Verificando...';try{readPoints()}catch(e){$('alignHint').textContent='Não reconhecido. Selecione novamente os quatro quadrados ou descarte a foto.';say(e.message)}}else $('alignHint').textContent=(points.length+1)+' de 4: toque no centro do quadrado '+markerNames[points.length]+'.'};
$('manualReset').onclick=()=>{if(busy||reading)return;points=[];resetRead();drawSource();$('alignHint').textContent='1 de 4: toque no centro do quadrado superior esquerdo.'};
$('manualRead').onclick=()=>{try{readPoints()}catch(e){say(e.message)}};
async function openExamCamera(devices){try{return await devices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:24,max:30}},audio:false})}catch(e){if(!['OverconstrainedError','NotFoundError','TypeError'].includes(e?.name))throw e;return devices.getUserMedia({video:{facingMode:'environment'},audio:false})}}
function configureExamCamera(s){const t=s.getVideoTracks()[0];if(!t)return;try{const c=t.getCapabilities?.()||{},a={};for(const k of ['focusMode','exposureMode','whiteBalanceMode'])if(Array.isArray(c[k])&&c[k].includes('continuous'))a[k]='continuous';if(Object.keys(a).length)t.applyConstraints({advanced:[a]}).catch(()=>{})}catch{}}
$('cameraStart').onclick=async()=>{if(busy||!exam||stream||reading)return;if(!isPendingStudent($('studentChoice').value)){say('Selecione o estudante antes de abrir a câmera.');return}reading=true;$('cameraStart').disabled=true;const eid=exam.id,generation=++cameraGeneration;resetSource();cameraStudent=$('studentChoice').value;pending();try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Câmera indisponível. Verifique a permissão de acesso e utilize um navegador compatível.');const s=await openExamCamera(navigator.mediaDevices);if(exam?.id!==eid||generation!==cameraGeneration||document.hidden){s.getTracks().forEach(t=>t.stop());throw Error('Prova alterada.')}stream=s;const v=$('camera');v.srcObject=s;v.hidden=false;$('cameraFrame').hidden=false;await v.play();if(generation!==cameraGeneration||stream!==s){s.getTracks().forEach(t=>t.stop());return}configureExamCamera(s);drawGuide();startAuto();$('cameraFrame').scrollIntoView({block:'nearest'});$('cameraStart').hidden=true;$('cameraCapture').hidden=false;$('cameraStop').hidden=false;say('Aponte para o QR Code central e mantenha todo o gabarito visível. A captura será automática.')}catch(e){stopCamera();say(e.message)}finally{reading=false;pending();scorePreview()}};
$('cameraCapture').onclick=()=>{try{const v=$('camera');if(busy||reading||!stream||!v.videoWidth)throw Error('Aguarde a câmera.');captureSource(v,v.videoWidth,v.videoHeight,exam.id,cameraStudent,guideBounds);stopCamera();scorePreview()}catch(e){say(e.message)}};
$('cameraStop').onclick=stopCamera;window.addEventListener('pagehide',stopCamera);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera()});
// Each confirmed correction is saved first, then its grade is launched as a draft.
function confirmedResult(score,previous){return {...score,launch:{confirmed:true,...(GradeRules.valid(previous)?{previous}: {})}};}
function resultPacket(ids){const p=packet();return {...p,results:p.results.filter(r=>ids.has(r.student_id))};}
function applyStatus(out,ids){
 const messages=[];
 for(const x of out.plan){
  if(!ids.has(x.id))continue;
  const saved=out.done.includes(x.id)||x.status==='Nota já igual';
  if((saved&&out.counterError)||(x.draft&&!out.done.includes(x.id)))launchPending.add(x.id);
  else launchPending.delete(x.id);
  if(!saved&&!x.draft)messages.push((x.name||'Estudante')+' · '+x.status);
 }
 if(out.error)messages.push('Lançamento pendente: '+out.error);
 if(out.counterError)messages.push('Confirmação do contador pendente: '+out.counterError);
 $('transferPreview').replaceChildren(...messages.map(x=>node('p',x)));
 if(out.rows)setGradeRows(out.rows);
 else renderFixture();
 const equal=out.plan.filter(x=>x.status==='Nota já igual').length;
 return out.done.length+' nota(s) salva(s) como rascunho.'+(equal?' '+equal+' nota(s) já registrada(s).':'')+(messages.length?' '+messages.join(' · '):'');
}
async function launchConfirmed(ids){
 for(const id of ids)launchPending.add(id);
 try{return applyStatus(await ExamCloud.apply(resultPacket(ids),fixtureContext,true),ids);}
 catch(e){const message='Lançamento pendente: '+(e.message||e);$('transferPreview').replaceChildren(node('p',message));return message;}
 finally{updateRecovery();}
}
async function saveCorrection(id,score,previous){
 const next=new Map(results);next.set(id,confirmedResult(score,previous));
 if(cloudMode){
  examRevision=await ExamCloud.saveExam(exam,next,examRevision);
  results=next;savedSignature=JSON.stringify([exam,[...results]]);
  return 'Correção salva. '+await launchConfirmed(new Set([id]));
 }
 results=next;fixtureRows=F.apply(resultPacket(new Set([id])),fixtureContext,fixtureRows).rows;renderFixture();
 return 'Correção registrada na demonstração.';
}
$('confirmScore').onclick=async()=>{
 if(busy||reading||!current||current.examId!==exam?.id)return;
 const sid=current.studentId;
 if(sid!==$('studentChoice').value||!isPendingStudent(sid)){say('Estudante não corresponde à fotografia. Capture novamente.');return}
 let score;try{score=E.score(exam.key,current.answers,exam.total)}catch(e){say(e.message);return}
 if(!confirm('Confirmar nota '+score.grade.toLocaleString('pt-BR')+' para '+cards.get(sid)+'? A nota será lançada automaticamente como rascunho; notas existentes serão preservadas.'))return;
 busy=true;pending();$('confirmScore').disabled=true;clearTransfer();
 try{
  if(cloudMode){await syncGradeSheet();if(!isPendingStudent(sid)){resetSource();say('O estudante já possui nota na planilha ou não está mais disponível para correção. Nenhuma nota foi alterada.');return;}}
  const message=await saveCorrection(sid,score);resetSource();$('studentChoice').value='';report();say(message)}
 catch(e){say('Não foi possível salvar: '+(e.message||e)+'. Confira a conexão antes de tentar novamente.')}
 finally{busy=false;pending();scorePreview();updateRecovery();rememberExamUI()}
};
function updateRecovery(){$('retryLaunch').hidden=!cloudMode||!launchPending.size;$('retryLaunch').disabled=busy||reading;$('retryLaunch').textContent='Tentar novamente '+launchPending.size+' lançamento(s) pendente(s)';}
$('retryLaunch').onclick=async()=>{
 if(busy||reading||!cloudMode||!exam||!launchPending.size)return;
 busy=true;pending();updateRecovery();clearTransfer();
 try{
  await syncGradeSheet();
  if(!launchPending.size){say('A lista foi atualizada. Notas apagadas permanecem pendentes de correção.');return;}
  say(await launchConfirmed(new Set(launchPending)));if(sourceStudent&&!isPendingStudent(sourceStudent))resetSource();report();
 }catch(e){say('Não foi possível atualizar os lançamentos: '+(e.message||e));}
 finally{busy=false;pending();scorePreview();updateRecovery();rememberExamUI();}
};
function report(){
 updateRecovery();
 const done=[...cards.keys()].filter(id=>!isPendingStudent(id)).length;
 $('correctionProgress').max=Math.max(1,cards.size);$('correctionProgress').value=done;$('progressText').textContent=done+' de '+cards.size+' com nota lançada';
 $('sessionContext').textContent=exam.turma+' · '+exam.subject+' · '+(exam.slot==='f'?'Prova final':exam.period+'º bimestre · '+(exam.slot.startsWith('r')?'Recuperação '+exam.slot.slice(1):'Avaliação '+exam.slot))+' · '+exam.n+' questões';
 pending();$('results').replaceChildren();
 // Preserve historical answers in storage, but show review only for a grade still present in the sheet.
 const corrected=[...results].filter(([id])=>!cards.has(id)||hasRecordedGrade(id));
 $('correctedTable').hidden=!corrected.length;$('noResults').hidden=!!corrected.length;
 for(const [id,score] of corrected){const tr=node('tr');for(const t of [cards.get(id)||'Estudante fora da turma atual',score.hits+'/'+exam.n,GradeRules.fmt(score.grade)])tr.append(node('td',t));const td=node('td'),b=node('button','Revisar');b.type='button';b.disabled=!cards.has(id);b.onclick=()=>editResult(id);td.append(b);tr.append(td);$('results').append(tr);}
}
let editingId=null;
function closeEdit(){editingId=null;$('editPanel').hidden=true;$('editAnswers').replaceChildren()}
function editResult(id){if(busy||reading||!exam||!cards.has(id)||!results.has(id)||!hasRecordedGrade(id))return;if(launchPending.has(id)){say('Tente novamente o lançamento pendente deste estudante antes de revisar.');return;}editingId=id;$('editTitle').textContent='Revisar correção: '+cards.get(id);$('editAnswers').replaceChildren();for(const d of results.get(id).details){const l=node('label','Q'+d.q+' ');l.append(select([['','Em branco'],['X','Anulada (múltiplas marcas)'],...Array.from('ABCDE',x=>[x,x])],d.answer));$('editAnswers').append(l)}$('editPanel').hidden=false;updateEdit();$('editPanel').scrollIntoView({block:'nearest'})}
function updateEdit(){if(!editingId||!exam)return;try{const s=E.score(exam.key,Array.from($('editAnswers').querySelectorAll('select'),x=>x.value),exam.total);$('editPreview').textContent=s.hits+'/'+exam.n+' acertos · Nota '+s.grade.toLocaleString('pt-BR')}catch(e){$('editPreview').textContent=e.message}}
$('editAnswers').onchange=updateEdit;$('cancelEdit').onclick=()=>{if(!busy)closeEdit();};
$('confirmEdit').onclick=async()=>{
 if(busy||reading||!editingId||!exam||!results.has(editingId)||!hasRecordedGrade(editingId)||launchPending.has(editingId))return;
 const id=editingId,previous=results.get(id).grade;
 let score;try{score=E.score(exam.key,Array.from($('editAnswers').querySelectorAll('select'),x=>x.value),exam.total)}catch(e){say(e.message);return}
 if(!confirm('Atualizar a correção de '+cards.get(id)+' para nota '+score.grade.toLocaleString('pt-BR')+'? A planilha será atualizada se a nota estiver vazia ou igual à nota anterior desta correção.'))return;
 busy=true;pending();$('confirmEdit').disabled=true;clearTransfer();
 try{
  if(cloudMode){await syncGradeSheet();if(!cards.has(id)||!hasRecordedGrade(id)){closeEdit();say('A nota não está mais na planilha. O estudante voltou à fila de correção.');return;}}
  const message=await saveCorrection(id,score,previous);closeEdit();report();say(message);
 }
 catch(e){say('Não foi possível salvar a revisão: '+(e.message||e));}
 finally{busy=false;$('confirmEdit').disabled=false;pending();scorePreview();updateRecovery();rememberExamUI();}
};

function packet(){if(!exam||!results.size)throw Error('Nenhum resultado disponível.');return ExamTransfer.validate({format:'eduqr-omr-transfer',version:1,examId:exam.id,year:exam.year,turma:exam.turma,subject:exam.subject,period:exam.slot==='f'?'annual':exam.period,slot:exam.slot,results:[...results].map(([student_id,s])=>({student_id,grade:s.grade,...(s.launch?.confirmed&&GradeRules.valid(s.launch.previous)?{previous_grade:s.launch.previous}:{})})),test:!cloudMode})}
function clearTransfer(){$('transferPreview').replaceChildren();}
function renderFixture(){const c=fixtureContext;if(!c)return;const h=node('tr'),labels=c.period==='annual'?['Estudante','Média anual','Prova final']:['Estudante',...Array.from({length:c.count},(_,i)=>['Av. '+(i+1),'Rec. '+(i+1)]).flat(),'Média'];labels.forEach(t=>h.append(node('th',t)));$('fixtureHead').replaceChildren(h);$('fixtureBody').replaceChildren();for(const r of fixtureRows){const tr=node('tr'),b=r.draft[c.period];const values=c.period==='annual'?[GradeRules.annual(r.draft,c.year),r.draft.final]:[...Array.from({length:c.count},(_,i)=>[b?.ex?.[i]?.n,b?.ex?.[i]?.r]).flat(),GradeRules.bim(b,c.year)];tr.append(node('td',r.s.nome));values.forEach(v=>tr.append(node('td',GradeRules.fmt(v))));$('fixtureBody').append(tr)}}
$('class').replaceChildren(...F.classes.map(t=>new Option(t,t)));


window.addEventListener('beforeunload',e=>{if(results.size&&savedSignature!==JSON.stringify([exam,[...results]])){e.preventDefault();e.returnValue=''}});
const LOCAL_KEY='eduqr-omr-alpha61-fixtures';
function localHistory(){try{const v=JSON.parse(localStorage.getItem(LOCAL_KEY)||'[]');return Array.isArray(v)?v:[]}catch{return []}}
function clearSession(){loadedKey=null;if($('keyEditor')){$('keyName').value='';keyStatus('');renderKeyLibrary()}launchPending.clear();updateRecovery();$('setup').hidden=false;closeEdit();examRevision=null;savedSignature=null;stopCamera();resetSource();$('fixtureHead').replaceChildren();$('fixtureBody').replaceChildren();$('results').replaceChildren();$('cards').replaceChildren();$('sourcePreview').width=1;$('normalized').width=1;exam=null;cards.clear();results.clear();model=null;fixtureRows=[];fixtureContext=null;clearTransfer();for(const id of ['print','scan','report'])$(id).hidden=true;rememberExamUI()}
async function restoreEvaluation(id){if(busy||reading)return;if(!id)return;if(exam&&!confirm('Abrir outra avaliação e encerrar a sessão atual?'))return;busy=true;try{const entry=cloudMode?await ExamCloud.restore(id):localHistory().find(x=>x.config.id===id);if(!entry)throw Error('Avaliação não encontrada.');const e=entry.config;E.layout(e.n);if(!Array.isArray(e.key)||e.key.length!==e.n||!(cloudMode?accountClasses:F.classes).includes(e.turma)||![2,3].includes(e.count)||!Number.isInteger(e.year)||!['1','2','3','4'].includes(e.period)||!['1','2','3','r1','r2','r3','f'].includes(e.slot))throw Error('Configuração inválida.');E.score(e.key,e.key.map(()=>''),e.total);const ctx={year:e.year,turma:e.turma,subject:e.subject,period:e.slot==='f'?'annual':e.period,count:GradeRules.usesEnteredGrades(e.year)?3:e.count},loaded=cloudMode?await ExamCloud.load(ctx):F.rows(ctx),nextModel=drawModel(e.n),nextResults=new Map();for(const [sid,v] of Object.entries(entry.results||{})){const answers=v.details?.map(x=>x.answer);if(!Array.isArray(answers))throw Error('Resultado inválido.');const score=E.score(e.key,answers,e.total);nextResults.set(sid,v.launch?.confirmed===true?confirmedResult(score,v.launch.previous):score)}closeEdit();launchPending.clear();stopCamera();resetSource();exam=e;examRevision=cloudMode?entry.revision:null;savedSignature=JSON.stringify([e,[...nextResults]]);fixtureContext=ctx;fixtureRows=loaded;cards=new Map(loaded.map(r=>[r.s.id,r.s.nome]));results=nextResults;if(cloudMode&&results.size){for(const x of ExamTransfer.plan(packet(),ctx,loaded))if(hasRecordedGrade(x.id)&&(x.draft||(!entry.notes_launched_at&&nextResults.get(x.id)?.launch?.confirmed&&x.status==='Nota já igual')))launchPending.add(x.id)}model=nextModel;EduQRSubjects.configure($('subject'),uiExamOwner,e.subject,false,true);for(const [key,field] of [['turma','class'],['subject','subject'],['period','period'],['slot','slot'],['n','n'],['total','total']])$(field).value=e[key];keyForm(e.key);$('cards').replaceChildren(model);for(const id of ['print','scan','report'])$(id).hidden=false;clearTransfer();renderFixture();report();$('setup').hidden=true;$('scan').scrollIntoView({block:'start'});say([...cards.keys()].some(isPendingStudent)?'Avaliação recuperada. Selecione o próximo estudante.':'Avaliação recuperada. Nenhum estudante pendente de correção.');rememberExamUI()}catch(e){say(e.message)}finally{busy=false;pending();scorePreview();updateRecovery()}};



$('presetTest').onclick=()=>{if(busy||reading||cloudMode){say('Utilize o modo demonstração para o teste.');return}$('n').value='10';$('total').value='10';keyForm(Array.from({length:10},(_,i)=>'ABCDE'[i%5]));say('Gabarito de teste preparado. Confirme a prova e leia a amostra preenchida. A nota esperada é 10.');};
$('newExam').onclick=()=>{if(busy||reading)return;if((launchPending.size||results.size&&savedSignature!==JSON.stringify([exam,[...results]]))&&!confirm('Há lançamentos pendentes ou alterações não salvas. Encerrar esta avaliação?'))return;const last=exam?.key||readLastKey();clearSession();linkedExamSubject();if(last.length){$('n').value=String(last.length);keyForm(last);storeLastKey(last)}resetExamPeriod();rememberExamUI();say('Configure uma nova avaliação.');$('setup').scrollIntoView({block:'start'})};
$('n').onchange=()=>{try{keyForm();saveLastKey();rememberExamUI()}catch(e){say(e.message)}};
resetExamPeriod();
keyForm();
(async()=>{let p=null;busy=true;lockSetup(true);$('setup').hidden=true;try{uiExamOwner=await ExamCloud.connect();classState=await ExamCloud.classState();accountClasses=EduQRClasses.list(classState,uiExamOwner);$('class').replaceChildren(new Option('Selecione',''),...accountClasses.map(t=>new Option(t,t)));EduQRSubjects.configure($('subject'),uiExamOwner);cloudMode=true;$('setup').hidden=false;p=readExamUI();await recoverLastKey();restoreExamFields(p);if($('keyLibrary')){renderKeyLibrary();await refreshKeyLibrary();}linkedExamSubject();say('Conta conectada. Configure a avaliação.')}catch(e){say('Entre no EduQR para corrigir provas reais.');}finally{busy=false;lockSetup(false)}if(cloudMode&&p?.id&&typeof p.id==='string'){try{await restoreEvaluation(p.id);if(exam?.id===p.id){pending();if(isPendingStudent(p.student))$('studentChoice').value=p.student;pending();scorePreview();rememberExamUI()}}catch(e){say('Não foi possível retomar a avaliação. Atualize a página e confira a conexão.')}}})();
})();