/* Read-only account-wide pedagogical overview. */
const EduQRSummary=(()=>{
 function calculate(state,classes){
  const students=Array.isArray(state.students)?state.students:[],activities=Array.isArray(state.activities)?state.activities:[],records=state.records||{},lessons=Array.isArray(state.lessons)?state.lessons:[];
  const byClass=new Map();for(const s of students){if(!byClass.has(s.turma))byClass.set(s.turma,new Set());byClass.get(s.turma).add(s.id)}
  let expected=0,done=0;for(const a of activities){const ids=byClass.get(a.turma);if(!ids)continue;expected+=ids.size;for(const id of ids)if(Object.hasOwn(records,a.id+'|'+id)&&records[a.id+'|'+id])done++}
  const lessonDone=lessons.reduce((n,r)=>n+(Array.isArray(r.classes)?r.classes.filter(c=>Object.hasOwn(r.checks||{},c)).length:0),0);
  return {classes:new Set(classes).size,students:new Set(students.map(s=>s.id)).size,activities:activities.length,expected,done,percent:expected?Math.round(100*done/expected):null,lessonDone};
 }
 async function correctedExams(client,owner){
  const auth=await client.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error('Sessão indisponível');
  const q=await client.from('eduqr_exams').select('id',{count:'exact',head:true}).eq('owner',owner).not('notes_launched_at','is',null);
  if(q.error)throw q.error;if(!Number.isInteger(q.count)||q.count<0)throw Error('Contagem não confirmada');
  const check=await client.auth.getUser();if(check.error||check.data.user?.id!==owner)throw Error('Sessão alterada');return q.count;
 }
 function studentGroups(students,classes){
  const names=new Set((Array.isArray(classes)?classes:[]).map(String)),rows=new Map(),all=new Set();
  for(const student of Array.isArray(students)?students:[]){const name=String(student.turma||'Sem turma');names.add(name);if(!rows.has(name))rows.set(name,new Set());rows.get(name).add(student.id);all.add(student.id)}
  const groups=new Map(),compare=(a,b)=>a.localeCompare(b,'pt-BR',{numeric:true,sensitivity:'base'});
  for(const name of [...names].sort(compare)){
   const match=name.match(/^\s*(\d{1,2})\s*(?:[ªº°]\s*)?(?:(?:s[eé]rie|ano)\b|(?:[-–]\s*)?[a-z]\b)/iu),key=match?String(Number(match[1])):'other';
   if(!groups.has(key))groups.set(key,{key,label:match?Number(match[1])+'ª série':'Outras turmas',ids:new Set(),classes:[]});
   const group=groups.get(key),ids=rows.get(name)||new Set();for(const id of ids)group.ids.add(id);group.classes.push({name,count:ids.size});
  }
  return {total:all.size,groups:[...groups.values()].sort((a,b)=>a.key==='other'?1:b.key==='other'?-1:Number(a.key)-Number(b.key)).map(g=>({key:g.key,label:g.label,count:g.ids.size,classes:g.classes}))};
 }
 return {calculate,correctedExams,studentGroups};
})();
if(typeof module!=='undefined')module.exports=EduQRSummary;
let summaryExamRequest=0;
function summaryMarkup(){return '<section id="pedagogicalSummary" class="noprint" aria-label="Resumo pedagógico"><h2>Resumo pedagógico</h2><p class="summary-scope">Todos os registros da sua conta · todas as turmas e períodos</p><div class="summary-grid">'+[['classes','Turmas cadastradas','Painel'],['students','Estudantes cadastrados','Turmas'],['activities','Atividades cadastradas','Atividades'],['percent','Conclusão de atividades','Atividades'],['lessonDone','Aulas e registros realizados','Painel'],['exams','Avaliações com correção','Correção de provas']].map(([k,label,icon])=>'<div class="summary-tile summary-'+k+'">'+(k==='students'?'<div class="summary-student-tools">'+eduqrMenuIcon(icon)+'<select id="summary-student-series" aria-label="Filtrar estudantes por série"><option value="">Todas as séries</option></select></div><button type="button" id="summary-student-open" class="summary-student-open" aria-haspopup="dialog"><strong id="summary-students">—</strong><span id="summary-student-caption">Estudantes cadastrados</span></button>':eduqrMenuIcon(icon)+'<strong id="summary-'+k+'">—</strong><span>'+label+'</span>')+(k==='percent'?'<small id="summary-detail"></small>':k==='lessonDone'?'<small>Marcações por turma</small>':k==='exams'?'<small id="summary-exam-status" role="status">Consultando...</small>':'')+'</div>').join('')+'</div></section>'}
function refreshPedagogicalSummary(){if(!user||!$('pedagogicalSummary'))return;const v=EduQRSummary.calculate({...db,students:schoolRoster(),activities:schoolActivities()},EduQRClasses.list(db,user.id));for(const k of ['classes','students','activities','lessonDone'])$('summary-'+k).textContent=String(v[k]);refreshSummaryStudents();$('summary-percent').textContent=v.percent===null?'—':v.percent+'%';$('summary-detail').textContent=v.expected?v.done+' de '+v.expected+' entregas esperadas':'Sem entregas esperadas'}
async function loadSummaryExams(){const root=$('pedagogicalSummary');if(!root||!user)return;const owner=user.id,request=++summaryExamRequest;const active=()=>user?.id===owner&&$('pedagogicalSummary')===root&&request===summaryExamRequest;try{if(!client||!navigator.onLine)throw Error('Offline');const n=await EduQRSummary.correctedExams(client,owner);if(active()){$('summary-exams').textContent=String(n);$('summary-exam-status').textContent='Com lançamento confirmado na planilha de notas'}}catch{if(active()){$('summary-exams').textContent='—';$('summary-exam-status').textContent='Consulta indisponível'}}}
function mountPedagogicalSummary(){if(!user||page!=='Painel'||['lessons','siage'].includes(uiPrefs.panelMode))return;const view=$('view');if(!$('pedagogicalSummary'))view.insertAdjacentHTML('afterbegin',summaryMarkup());refreshPedagogicalSummary();loadSummaryExams()}

function summaryStudentData(){return EduQRSummary.studentGroups(schoolRoster(),EduQRClasses.list(db,user.id))}
function refreshSummaryStudents(){
 const filter=$('summary-student-series');if(!filter)return;
 const data=summaryStudentData(),selected=filter.value;
 filter.replaceChildren(new Option('Todas as séries',''),...data.groups.map(g=>new Option(g.label,g.key)));
 filter.value=data.groups.some(g=>g.key===selected)?selected:'';
 const render=()=>{
  const group=data.groups.find(g=>g.key===filter.value),caption=$('summary-student-caption'),button=$('summary-student-open');
  $('summary-students').textContent=String(group?group.count:data.total);
  caption.textContent=group?group.classes.map(c=>c.name+': '+c.count).join(' · '):'Estudantes cadastrados';caption.title=caption.textContent;
  button.setAttribute('aria-label',(group?group.label:'Todas as séries')+': '+(group?group.count:data.total)+' estudantes. Ver quantidades por turma');
 };
 filter.onchange=render;$('summary-student-open').onclick=openSummaryStudents;render();
}
function openSummaryStudents(){
 const root=$('pedagogicalSummary');if(!root||!user)return;
 const existing=$('summary-student-dialog');if(existing)existing.remove();
 const data=summaryStudentData(),doc=root.ownerDocument,tag=(name,text)=>{const el=doc.createElement(name);if(text!==undefined)el.textContent=text;return el;};
 const dialog=tag('dialog');dialog.id='summary-student-dialog';dialog.className='summary-student-dialog';dialog.setAttribute('aria-labelledby','summary-student-dialog-title');
 const header=tag('div');header.className='summary-student-dialog-header';const title=tag('h2','Estudantes por série e turma');title.id='summary-student-dialog-title';
 const close=tag('button','Fechar');close.type='button';close.className='alt';close.onclick=()=>dialog.close();header.append(title,close);dialog.append(header,tag('p',data.total+' estudantes cadastrados · todas as turmas'));
 const selected=$('summary-student-series')?.value,groups=[...data.groups];if(selected)groups.sort((a,b)=>a.key===selected?-1:b.key===selected?1:0);
 for(const group of groups){
  const section=tag('section'),heading=tag('h3',group.label+' · '+group.count+' estudantes'),table=tag('table'),thead=tag('thead'),head=tag('tr');
  for(const label of ['Turma','Estudantes']){const th=tag('th',label);th.scope='col';head.append(th)}thead.append(head);table.append(thead);const body=tag('tbody');
  for(const row of group.classes){const tr=tag('tr'),name=tag('th',row.name);name.scope='row';tr.append(name,tag('td',String(row.count)));body.append(tr)}table.append(body);section.append(heading,table);dialog.append(section);
 }
 if(!groups.length)dialog.append(tag('p','Nenhuma turma cadastrada.'));
 dialog.addEventListener('close',()=>{$('summary-student-open')?.focus();dialog.remove()});dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()}});
 root.append(dialog);dialog.showModal();
}

/* Returning from the correction page refreshes the confirmed-launch count. */
if(typeof window!=='undefined'&&typeof document!=='undefined'){
 const refreshExamCounter=()=>{if(typeof user!=='undefined'&&user&&!document.hidden&&$('pedagogicalSummary'))void loadSummaryExams();};
 window.addEventListener('pageshow',refreshExamCounter);
 document.addEventListener('visibilitychange',refreshExamCounter);
}
