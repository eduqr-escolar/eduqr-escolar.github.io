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
 // Read-only breakdown using the same scope and eligible pairs as the six totals.
 function classBreakdown(state,classes){
  const rows=new Map(),roster=new Map(),records=state.records||{};
  function ensure(name){name=String(name||'Sem turma');if(!rows.has(name))rows.set(name,{activities:0,expected:0,done:0,lessonDone:0,categories:new Map()});return rows.get(name)}
  for(const name of classes)ensure(name);
  for(const student of Array.isArray(state.students)?state.students:[]){if(!roster.has(student.turma))roster.set(student.turma,new Set());roster.get(student.turma).add(student.id);ensure(student.turma)}
  for(const activity of Array.isArray(state.activities)?state.activities:[]){
   const row=ensure(activity.turma),ids=roster.get(activity.turma);row.activities++;
   if(ids){row.expected+=ids.size;for(const id of ids)if(Object.hasOwn(records,activity.id+'|'+id)&&records[activity.id+'|'+id])row.done++}
  }
  for(const lesson of Array.isArray(state.lessons)?state.lessons:[]){
   for(const name of Array.isArray(lesson.classes)?lesson.classes:[]){if(!Object.hasOwn(lesson.checks||{},name))continue;const row=ensure(name),category=String(lesson.category||'Sem tipo informado');row.lessonDone++;row.categories.set(category,(row.categories.get(category)||0)+1)}
  }
  return rows;
 }
 async function correctedExamsByClass(client,owner,classes){
  const auth=await client.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error('Sessão indisponível');
  const rows=new Map(classes.map(name=>[name,0])),seen=new Set();
  for(let offset=0;;offset+=100){
   const q=await client.from('eduqr_exams').select('id,config').eq('owner',owner).not('notes_launched_at','is',null).order('id').range(offset,offset+99);
   if(q.error)throw q.error;if(!Array.isArray(q.data))throw Error('Consulta de correções não confirmada');
   for(const exam of q.data){if(seen.has(exam.id))continue;seen.add(exam.id);const name=String(exam.config?.turma||'Sem turma identificada');rows.set(name,(rows.get(name)||0)+1)}
   if(q.data.length<100)break;
  }
  const check=await client.auth.getUser();if(check.error||check.data.user?.id!==owner)throw Error('Sessão alterada');
  return rows;
 }
 return {calculate,correctedExams,studentGroups,gradeAlerts,readGradeAlerts,classBreakdown,correctedExamsByClass};
})();
if(typeof module!=='undefined')module.exports=EduQRSummary;
let summaryExamRequest=0;
const summaryDetailModes={activities:'Atividades por turma',percent:'Acompanhamento de entregas',lessonDone:'Registros por turma',exams:'Correções por turma'};
function summaryMarkup(){
 return '<section id="pedagogicalSummary" class="noprint" aria-label="Resumo pedagógico"><h2>Resumo pedagógico</h2><p class="summary-scope">Todos os registros da sua conta · todas as turmas e períodos</p><div class="summary-grid">'+[['classes','Turmas','Painel','Estudantes por turma'],['students','Estudantes','Turmas','Acompanhamento de médias'],['activities','Atividades','Atividades','Atividades por turma'],['percent','Conclusão','Atividades','Entregas e pendências'],['lessonDone','Registros de aulas','Painel','Acompanhamento por turma'],['exams','Avaliações corrigidas','Correção de provas','Correções por turma']].map(([k,label,icon,description])=>{
  const captionId=k==='students'?'summary-student-caption':'summary-'+k+'-caption';
  const actionId=k==='classes'?'summary-student-open':k==='students'?'summary-class-open':'summary-'+k+'-open';
  const action=k==='classes'?'Estudantes por turma':k==='students'?'Acompanhamento de médias':summaryDetailModes[k];
  const descriptionId='summary-'+k+'-description';
  return '<button type="button" id="'+actionId+'" class="summary-tile summary-'+k+'" aria-haspopup="dialog" aria-labelledby="'+captionId+' summary-'+k+'" aria-describedby="'+descriptionId+'" title="'+action+(k==='exams'?' · Consultando...':'')+'">'+eduqrMenuIcon(icon)+'<strong id="summary-'+k+'"'+(k==='exams'?' aria-live="polite"':'')+'>—</strong><span id="'+captionId+'">'+label+'</span><small id="'+descriptionId+'" class="summary-description">'+description.replace('Acompanhamento','Acompanha&shy;mento')+'</small></button>';
 }).join('')+'</div></section>';
}
function refreshPedagogicalSummary(){
 if(!user||!$('pedagogicalSummary'))return;
 const v=EduQRSummary.calculate({...db,students:schoolRoster(),activities:schoolActivities()},EduQRClasses.list(db,user.id));
 for(const k of ['classes','students','activities','lessonDone'])$('summary-'+k).textContent=String(v[k]);
 refreshSummaryStudents();
 for(const kind of Object.keys(summaryDetailModes)){const button=$('summary-'+kind+'-open');if(button)button.onclick=()=>openSummaryDetail(kind)}
 const classButton=$('summary-class-open');if(classButton)classButton.onclick=openSummaryClassGrades;
 $('summary-percent').textContent=v.percent===null?'—':v.percent+'%';
 $('summary-percent-open').title=summaryDetailModes.percent+' · '+(v.expected?v.done+' de '+v.expected+' entregas esperadas':'Sem entregas esperadas');
}
async function loadSummaryExams(){
 const root=$('pedagogicalSummary');if(!root||!user)return;
 const owner=user.id,request=++summaryExamRequest,button=$('summary-exams-open');
 const active=()=>user?.id===owner&&$('pedagogicalSummary')===root&&request===summaryExamRequest;
 button.title=summaryDetailModes.exams+' · Consultando...';
 button.setAttribute('aria-busy','true');
 try{
  if(!client||!navigator.onLine)throw Error('Offline');
  const n=await EduQRSummary.correctedExams(client,owner);
  if(active()){$('summary-exams').textContent=String(n);button.title=summaryDetailModes.exams+' · Com lançamento confirmado na planilha de notas'}
 }catch{if(active()){$('summary-exams').textContent='—';button.title=summaryDetailModes.exams+' · Consulta indisponível'}}
 finally{if(active())button.removeAttribute('aria-busy')}
}
function mountPedagogicalSummary(){if(!user||page!=='Painel'||['lessons','siage'].includes(uiPrefs.panelMode))return;const view=$('view');if(!$('pedagogicalSummary'))view.insertAdjacentHTML('afterbegin',summaryMarkup());refreshPedagogicalSummary();loadSummaryExams()}

function summaryStudentData(){return EduQRSummary.studentGroups(schoolRoster(),EduQRClasses.list(db,user.id))}
function refreshSummaryStudents(){
 const button=$('summary-student-open');if(!button)return;
 const data=summaryStudentData();
 $('summary-students').textContent=String(data.total);
 button.onclick=openSummaryStudents;
}
function openSummaryStudents(){
 const root=$('pedagogicalSummary');if(!root||!user)return;
 const existing=$('summary-student-dialog');if(existing)existing.remove();
 const data=summaryStudentData(),doc=root.ownerDocument,tag=(name,text)=>{const el=doc.createElement(name);if(text!==undefined)el.textContent=text;return el;};
 const dialog=tag('dialog');dialog.id='summary-student-dialog';dialog.className='summary-student-dialog';dialog.setAttribute('aria-labelledby','summary-student-dialog-title');
 const header=tag('div');header.className='summary-student-dialog-header';const title=tag('h2','Estudantes por série e turma');title.id='summary-student-dialog-title';
 const close=tag('button','Fechar');close.type='button';close.className='alt';close.onclick=()=>dialog.close();header.append(title,close);dialog.append(header,tag('p',data.total+' estudantes cadastrados · todas as turmas'));
 const groups=data.groups;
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

// The four additional cards open a compact, read-only breakdown of the same totals.
function openSummaryDetail(kind){
 const root=$('pedagogicalSummary');if(!root||!user||!Object.hasOwn(summaryDetailModes,kind))return;
 const existing=$('summary-detail-dialog');if(existing)existing.remove();
 const owner=user.id,doc=root.ownerDocument,tag=(name,text)=>{const el=doc.createElement(name);if(text!==undefined)el.textContent=text;return el};
 const dialog=tag('dialog');dialog.id='summary-detail-dialog';dialog.className='summary-student-dialog summary-detail-dialog';dialog.setAttribute('aria-labelledby','summary-detail-dialog-title');
 const header=tag('div');header.className='summary-student-dialog-header';const title=tag('h2',summaryDetailModes[kind]);title.id='summary-detail-dialog-title';
 const close=tag('button','Fechar');close.type='button';close.className='alt';close.onclick=()=>dialog.close();header.append(title,close);dialog.append(header);
 const scope=tag('p','Todas as turmas e períodos');
 const status=tag('p');status.id='summary-breakdown-status';status.setAttribute('role','status');const results=tag('div');results.id='summary-breakdown-results';dialog.append(scope,status,results);
 const active=()=>user?.id===owner&&dialog.isConnected&&dialog.open;
 let request=0;
 const plural=(n,one,many)=>n+' '+(n===1?one:many);
 function render(rows){
  results.replaceChildren();
  const totals={activities:0,done:0,expected:0,lessonDone:0,exams:0};
  const groups=EduQRSummary.studentGroups([],[...rows.keys()]).groups;
  for(const group of groups){
   const section=tag('section'),heading=tag('h3',group.label);section.append(heading);
   for(const {name} of group.classes){
    const row=rows.get(name),line=tag('div');line.className='summary-breakdown-row';
    const top=tag('div');top.className='summary-breakdown-top';const label=tag('strong',name),value=tag('span');value.className='summary-breakdown-value';top.append(label,value);line.append(top);
    let detail='';
    if(kind==='activities'){totals.activities+=row.activities;value.textContent=plural(row.activities,'atividade','atividades')}
    if(kind==='percent'){
     totals.done+=row.done;totals.expected+=row.expected;
     value.textContent=row.expected?Math.round(100*row.done/row.expected)+'%':'—';
     detail=row.expected?plural(row.done,'entrega concluída','entregas concluídas')+' · '+plural(row.expected-row.done,'pendente','pendentes')+' · '+plural(row.expected,'esperada','esperadas'):'Sem entregas esperadas';
    }
    if(kind==='lessonDone'){
     totals.lessonDone+=row.lessonDone;value.textContent=plural(row.lessonDone,'registro','registros');
     detail=[...row.categories.entries()].map(([category,count])=>category+': '+count).join(' · ')||'Nenhum registro realizado';
    }
    if(kind==='exams'){totals.exams+=row;value.textContent=plural(row,'avaliação','avaliações')}
    if(detail)line.append(tag('small',detail));section.append(line);
   }
   results.append(section);
  }
  if(!groups.length){status.textContent='Nenhuma turma cadastrada.';return}
  if(kind==='activities')status.textContent=plural(totals.activities,'atividade cadastrada','atividades cadastradas');
  if(kind==='percent')status.textContent=totals.expected?Math.round(100*totals.done/totals.expected)+'% · '+totals.done+' de '+totals.expected+' entregas concluídas · '+(totals.expected-totals.done)+' pendentes':'Sem entregas esperadas';
  if(kind==='lessonDone')status.textContent=plural(totals.lessonDone,'registro realizado','registros realizados')+' no Diário Pessoal';
  if(kind==='exams')status.textContent=plural(totals.exams,'avaliação com lançamento confirmado','avaliações com lançamento confirmado')+' na planilha de notas';
 }
 async function refresh(){
  const seq=++request;if(!active())return;
  const classes=EduQRClasses.list(db,owner);
  if(kind!=='exams'){render(EduQRSummary.classBreakdown({...db,students:schoolRoster(),activities:schoolActivities()},classes));return}
  results.replaceChildren();status.textContent='Consultando avaliações com lançamento confirmado...';
  try{
   if(!client||!navigator.onLine)throw Error('Offline');
   const rows=await EduQRSummary.correctedExamsByClass(client,owner,classes);
   if(active()&&seq===request)render(rows);
  }catch{if(active()&&seq===request)status.textContent='Consulta de avaliações indisponível. Tente novamente ao reconectar.'}
 }
 dialog.refreshBreakdown=refresh;
 dialog.addEventListener('close',()=>{request++;$('summary-'+kind+'-open')?.focus();dialog.remove()});dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()}});
 root.append(dialog);dialog.showModal();void refresh();
}

/* Returning from the correction page refreshes the confirmed-launch count. */
if(typeof window!=='undefined'&&typeof document!=='undefined'){
 const refreshExamCounter=()=>{if(typeof user!=='undefined'&&user&&!document.hidden&&$('pedagogicalSummary')){void loadSummaryExams();const dialog=$('summary-class-dialog');if(dialog?.open)void dialog.refreshGrades();const details=$('summary-detail-dialog');if(details?.open)void details.refreshBreakdown();}};
 window.addEventListener('pageshow',refreshExamCounter);
 document.addEventListener('visibilitychange',refreshExamCounter);
}
