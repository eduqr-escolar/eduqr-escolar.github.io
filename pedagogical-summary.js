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
 // Compare only saved drafts using exactly the grade sheet's bimestre rule.
 function gradeAlerts(students,grades,period,year,rules){
  const byId=new Map(grades.map(row=>[row.student_id,row.draft]));
  const classes=new Map(),seen=new Set();
  const order=(a,b)=>String(a).localeCompare(String(b),'pt-BR',{numeric:true,sensitivity:'base'});
  for(const student of students){
   if(!student.id||seen.has(student.id))continue;seen.add(student.id);
   if(!classes.has(student.turma))classes.set(student.turma,{total:0,evaluated:0,below:[]});
   const item=classes.get(student.turma);item.total++;
   const mean=rules.bim(byId.get(student.id)?.[period],year);
   if(!rules.valid(mean))continue;
   item.evaluated++;
   if(mean<6)item.below.push({id:student.id,name:String(student.nome||'Estudante'),mean});
  }
  for(const item of classes.values())item.below.sort((a,b)=>order(a.name,b.name));
  return classes;
 }
 async function readGradeAlerts(client,owner,students,subject,period,year,rules){
  if(!subject||!['1','2','3','4'].includes(period))throw Error('Selecione disciplina e bimestre');
  const auth=await client.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error('Sessão indisponível');
  const ids=[...new Set(students.map(s=>s.id).filter(Boolean))],grades=[];
  for(let i=0;i<ids.length;i+=100){
   const r=await client.from('eduqr_grades').select('student_id,draft').eq('owner',owner).eq('year',year).eq('subject',subject).in('student_id',ids.slice(i,i+100));
   if(r.error)throw r.error;if(!Array.isArray(r.data))throw Error('Consulta de notas não confirmada');grades.push(...r.data);
  }
  const check=await client.auth.getUser();if(check.error||check.data.user?.id!==owner)throw Error('Sessão alterada');
  return gradeAlerts(students,grades,period,year,rules);
 }
 return {calculate,correctedExams,studentGroups,gradeAlerts,readGradeAlerts};
})();
if(typeof module!=='undefined')module.exports=EduQRSummary;
let summaryExamRequest=0;
function summaryMarkup(){return '<section id="pedagogicalSummary" class="noprint" aria-label="Resumo pedagógico"><h2>Resumo pedagógico</h2><p class="summary-scope">Todos os registros da sua conta · todas as turmas e períodos</p><div class="summary-grid">'+[['classes','Turmas cadastradas','Painel'],['students','Estudantes cadastrados','Turmas'],['activities','Atividades cadastradas','Atividades'],['percent','Conclusão de atividades','Atividades'],['lessonDone','Aulas e registros realizados','Painel'],['exams','Avaliações com correção','Correção de provas']].map(([k,label,icon])=>'<div class="summary-tile summary-'+k+'">'+(k==='students'?'<div class="summary-student-tools">'+eduqrMenuIcon(icon)+'<select id="summary-student-series" aria-label="Filtrar estudantes por série"><option value="">Todas as séries</option></select></div><button type="button" id="summary-student-open" class="summary-student-open" aria-haspopup="dialog"><strong id="summary-students">—</strong><span id="summary-student-caption">Estudantes cadastrados</span></button>':k==='classes'?eduqrMenuIcon(icon)+'<strong id="summary-classes">—</strong><span>'+label+'</span><button type="button" id="summary-class-open" class="summary-class-open" aria-haspopup="dialog">Acompanhamento de médias</button>':eduqrMenuIcon(icon)+'<strong id="summary-'+k+'">—</strong><span>'+label+'</span>')+(k==='percent'?'<small id="summary-detail"></small>':k==='lessonDone'?'<small>Marcações por turma</small>':k==='exams'?'<small id="summary-exam-status" role="status">Consultando...</small>':'')+'</div>').join('')+'</div></section>'}
function refreshPedagogicalSummary(){if(!user||!$('pedagogicalSummary'))return;const v=EduQRSummary.calculate({...db,students:schoolRoster(),activities:schoolActivities()},EduQRClasses.list(db,user.id));for(const k of ['classes','students','activities','lessonDone'])$('summary-'+k).textContent=String(v[k]);refreshSummaryStudents();const classButton=$('summary-class-open');if(classButton){classButton.onclick=openSummaryClassGrades;classButton.setAttribute('aria-label','Acompanhamento de médias: consultar estudantes abaixo da média nas '+v.classes+' turmas cadastradas')}$('summary-percent').textContent=v.percent===null?'—':v.percent+'%';$('summary-detail').textContent=v.expected?v.done+' de '+v.expected+' entregas esperadas':'Sem entregas esperadas'}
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

function openSummaryClassGrades(){
 const root=$('pedagogicalSummary');if(!root||!user)return;
 const previous=$('summary-class-dialog');if(previous)previous.remove();
 const owner=user.id,year=Number(SchoolCalendar.date().slice(0,4)),doc=root.ownerDocument,tag=(name,text)=>{const el=doc.createElement(name);if(text!==undefined)el.textContent=text;return el};
 const dialog=tag('dialog');dialog.id='summary-class-dialog';dialog.className='summary-student-dialog summary-class-dialog';dialog.setAttribute('aria-labelledby','summary-class-dialog-title');
 const header=tag('div');header.className='summary-student-dialog-header';const title=tag('h2','Turmas');title.id='summary-class-dialog-title';
 const close=tag('button','Fechar');close.type='button';close.className='alt';close.onclick=()=>dialog.close();header.append(title,close);dialog.append(header);
 const filters=tag('div');filters.className='summary-grade-filters';
 const period=tag('select'),subject=tag('select');period.id='summary-grade-period';subject.id='summary-grade-subject';
 for(const n of ['1','2','3','4'])period.add(new Option(n+'º bimestre',n));
 const preferred=typeof panelFilters==='object'&&panelFilters?panelFilters:{};
 period.value=['1','2','3','4'].includes(preferred.period)?preferred.period:'1';
 let preferredSubject=preferred.subject||'';
 const classNames=EduQRClasses.list(db,owner),linked=[...new Set(classNames.map(name=>EduQRClasses.subject(db,owner,name)).filter(Boolean))];
 if(!preferredSubject&&linked.length===1)preferredSubject=linked[0];
 EduQRSubjects.configure(subject,owner,preferredSubject,false,true);
 for(const [label,field] of [['Bimestre',period],['Disciplina',subject]]){const l=tag('label',label);l.htmlFor=field.id;l.append(field);filters.append(l)}
 dialog.append(filters,tag('p',year+' · Médias das notas salvas abaixo de 6,0. Notas sem média calculada não entram no alerta.'));
 const status=tag('p');status.id='summary-grade-status';status.setAttribute('role','status');const result=tag('div');result.id='summary-grade-results';dialog.append(status,result);
 let request=0;
 function render(eligible,alerts,names){
  const data=EduQRSummary.studentGroups(eligible,names);
  let totalBelow=0,totalEvaluated=0;
  for(const group of data.groups){
   const section=tag('section'),heading=tag('h3',group.label);section.append(heading);
   for(const row of group.classes){
    const info=alerts.get(row.name)||{total:row.count,evaluated:0,below:[]};totalBelow+=info.below.length;totalEvaluated+=info.evaluated;
    const details=tag('details');details.className='summary-grade-class';
    const summary=tag('summary'),name=tag('strong',row.name),meta=tag('small',row.count+' estudante(s) · '+info.evaluated+' com média calculada');
    const badge=tag('span',!row.count?'Sem estudantes':!info.evaluated?'Sem médias calculadas':info.below.length?info.below.length+' abaixo da média':'0 abaixo da média');
    badge.className='summary-grade-state'+(info.below.length?' has-alert':'');
    summary.append(name,meta,badge);details.append(summary);
    if(info.below.length){
     const table=tag('table'),head=tag('thead'),headRow=tag('tr'),body=tag('tbody');
     for(const label of ['Estudante','Média']){const th=tag('th',label);th.scope='col';headRow.append(th)}head.append(headRow);table.append(head,body);
     for(const student of info.below){const tr=tag('tr'),th=tag('th',student.name),td=tag('td',GradeRules.fmt(student.mean));th.scope='row';td.className='summary-grade-mean';tr.append(th,td);body.append(tr)}details.append(table);
    }else details.append(tag('p',!info.evaluated?'Não há médias calculadas neste período.':'Nenhum estudante com média calculada abaixo de 6,0.'));
    section.append(details);
   }
   result.append(section);
  }
  if(!data.groups.length){status.textContent='Nenhuma turma vinculada à disciplina selecionada.';return}
  status.textContent=totalEvaluated?totalBelow+' estudante(s) abaixo da média · '+totalEvaluated+' de '+data.total+' com média calculada.':'Nenhuma média calculada para os filtros selecionados.';
 }
 function eligibleClassNames(){return EduQRClasses.list(db,owner).filter(name=>{const fixed=EduQRClasses.subject(db,owner,name);return !fixed||fixed===subject.value})}
 async function refreshGrades(){
  if(user?.id!==owner||!dialog.isConnected)return;
  const seq=++request,chosenSubject=subject.value,chosenPeriod=period.value,active=()=>user?.id===owner&&dialog.isConnected&&dialog.open&&seq===request&&subject.value===chosenSubject&&period.value===chosenPeriod;
  result.replaceChildren();if(!chosenSubject){status.textContent='Selecione a disciplina para consultar as médias.';return}
  status.textContent='Consultando notas salvas...';
  try{
   if(!client||!navigator.onLine)throw Error('Offline');
   const names=new Set(eligibleClassNames()),students=schoolRoster().filter(s=>names.has(s.turma));
   const alerts=await EduQRSummary.readGradeAlerts(client,owner,students,chosenSubject,chosenPeriod,year,GradeRules);
   if(active())render(students,alerts,[...names]);
  }catch{if(active())status.textContent='Consulta de notas indisponível. Tente novamente ao reconectar.'}
 }
 period.onchange=subject.onchange=refreshGrades;dialog.refreshGrades=refreshGrades;
 dialog.addEventListener('close',()=>{request++;$('summary-class-open')?.focus();dialog.remove()});dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()}});
 root.append(dialog);dialog.showModal();void refreshGrades();
}

/* Returning from the correction page refreshes the confirmed-launch count. */
if(typeof window!=='undefined'&&typeof document!=='undefined'){
 const refreshExamCounter=()=>{if(typeof user!=='undefined'&&user&&!document.hidden&&$('pedagogicalSummary')){void loadSummaryExams();const dialog=$('summary-class-dialog');if(dialog?.open)void dialog.refreshGrades();}};
 window.addEventListener('pageshow',refreshExamCounter);
 document.addEventListener('visibilitychange',refreshExamCounter);
}
