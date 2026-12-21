/* Lesson checklist view; uses the same authenticated state and synchronization. */
function lessonCommit(next){const old=db;db=next;if(!save()){db=old;return false}lessonView();mountPedagogicalSummary();return true}
function lessonView(){
 const day=SchoolCalendar.date();
 const year=Number(day.slice(0,4));
 if(Number(uiPrefs.lessonYear)!==year){
  uiPrefs.lessonYear=String(year);
  delete uiPrefs.lessonPeriod;
  delete uiPrefs.lessonGroup;
  delete uiPrefs.lessonSubject;
  uiSave();
 }
 const period=EduQRActivityFilters.validPeriod(uiPrefs.lessonPeriod)?uiPrefs.lessonPeriod:SchoolCalendar.period(day,year);
 const group=typeof uiPrefs.lessonGroup==='string'?uiPrefs.lessonGroup:'',subject=typeof uiPrefs.lessonSubject==='string'?uiPrefs.lessonSubject:'';
 const all=EduQRLessons.rows(db),available=[...new Set(turmas)];
 const managed=sharedSchool();
 const visible=managed?all.map(row=>{
  const classes=row.classes.filter(turma=>available.includes(turma));
  const checks=Object.fromEntries(Object.entries(row.checks).filter(([turma])=>classes.includes(turma)));
  return {...row,classes,checks,readOnly:classes.length!==row.classes.length};
 }).filter(row=>row.classes.length):all;
 const rows=EduQRLessons.scoped({...db,lessons:visible},{year,period,group,subject}),totals=EduQRLessons.totals(rows);
 const opts=(values,chosen)=>values.map(v=>'<option value="'+esc(v)+'" '+(String(v)===String(chosen)?'selected':'')+'>'+esc(v)+'</option>').join('');
 const groups=[...new Set(['1ª Série','2ª Série','3ª Série',...visible.filter(r=>r.year===year&&r.period===period).map(r=>r.group)])].sort();
 const subjects=[...new Set(visible.filter(r=>r.year===year&&r.period===period).map(r=>r.subject))].sort();
 const columns=[...new Set(rows.flatMap(r=>r.classes))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
 const scopeFields='<div class="activity-filters"><div><label for="lessonPeriod">Bimestre</label><select id="lessonPeriod"><option value="" disabled '+(!period?'selected':'')+'>Selecione</option>'+['1','2','3','4'].map(v=>'<option value="'+v+'" '+(v===period?'selected':'')+'>'+v+'º Bimestre</option>').join('')+'</select></div><div><label for="lessonGroup">Grupo / série</label><select id="lessonGroup"><option value="">Todos</option>'+opts([...new Set([...groups,...(group?[group]:[])])],group)+'</select></div><div><label for="lessonSubject">Disciplina</label><select id="lessonSubject"><option value="">Todas</option>'+opts([...new Set([...subjects,...(subject?[subject]:[])])],subject)+'</select></div></div>';
 const head='<tr><th>Conteúdo</th>'+columns.map(c=>'<th>'+esc(c)+'</th>').join('')+'<th>Ações</th></tr>';
 const body=rows.map(r=>'<tr><td><strong>'+esc(r.title)+'</strong><br><small>'+esc(r.category+' · '+r.group+' · '+r.subject)+'</small></td>'+columns.map(c=>r.classes.includes(c)?'<td><input type="checkbox" class="lesson-check" aria-label="'+esc(r.title+' — '+c)+'" data-id="'+esc(r.id)+'" data-class="'+esc(c)+'" '+(Object.hasOwn(r.checks,c)?'checked title="'+esc(new Date(r.checks[c]).toLocaleDateString('pt-BR'))+'"':'')+'></td>':'<td>—</td>').join('')+'<td>'+(r.readOnly?'Registro de turmas anteriores':'<button class="alt lesson-edit" data-id="'+esc(r.id)+'">Editar</button> <button class="danger lesson-delete" data-id="'+esc(r.id)+'">Excluir</button>')+'</td></tr>').join('');
 $('view').innerHTML=panelTabs('lessons')+'<section><h2>Registro de aulas</h2><p><small>Cadastre conteúdos e marque a realização em cada turma. Registro pessoal, independente das atividades por QR Code.</small></p>'+scopeFields+'<div class="grid"><div class="stat">Realizadas<b>'+totals.done+'</b></div><div class="stat">Pendentes<b>'+totals.pending+'</b></div><div class="stat">Progresso<b>'+totals.percent+'%</b></div></div></section><section><h2 id="lessonFormTitle">Adicionar registro</h2><form id="lessonForm"><label for="lessonName">Conteúdo / descrição</label><input id="lessonName" maxlength="500" required><div class="activity-filters"><div><label for="lessonFormGroup">Grupo / série</label><input id="lessonFormGroup" list="lessonGroupOptions" maxlength="100" required value="'+esc(group)+'" placeholder="Selecione ou digite o grupo"><datalist id="lessonGroupOptions">'+opts(groups,'')+'</datalist></div><div><label for="lessonFormSubject">Disciplina</label><input id="lessonFormSubject" maxlength="100" required value="'+esc(user.id===EduQRClasses.admin?'Sociologia':subject)+'" '+(user.id===EduQRClasses.admin?'readonly':'')+'></div><div><label for="lessonCategory">Tipo</label><input id="lessonCategory" list="lessonKinds" maxlength="100" required placeholder="Selecione ou digite o tipo"><datalist id="lessonKinds"><option>Aula</option><option>Atividade</option><option>Trabalho</option><option>Prova</option><option>Avaliação</option><option>Recuperação</option></datalist></div></div><label>Turmas participantes</label><div id="lessonClasses" data-required-group="true" aria-label="Selecione pelo menos uma turma">'+(available.length?available.map(c=>'<label class="lesson-choice"><input type="checkbox" value="'+esc(c)+'"> '+esc(c)+'</label>').join(''):'<p>Cadastre uma turma primeiro.</p>')+'</div><button id="lessonSubmit" '+(!available.length?'disabled':'')+'>Adicionar</button> <button type="button" class="alt" id="lessonCancel" hidden>Cancelar</button></form></section><section><h2>Acompanhamento</h2>'+(rows.length?'<div class="lesson-scroll"><table class="lesson-table"><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div>':'<p>Nenhum registro neste período.</p>')+'</section>';
 const attendanceShortcut=document.createElement('button');attendanceShortcut.type='button';attendanceShortcut.className='alt';attendanceShortcut.textContent='Abrir controle de frequência (2027)';
 attendanceShortcut.onclick=async()=>{if(!user)return;if($('lessonName')?.value.trim()&&!confirm('Abrir a frequência sem salvar o formulário de aula atual?'))return;if(year===2027&&['1','2','3','4'].includes(period))uiPrefs.connectPeriod=period;await go('SIAGE');document.getElementById('connectAttendanceSection')?.scrollIntoView({block:'start'})};
 $('view').querySelectorAll('section')[1]?.append(attendanceShortcut);
 const connectHost=document.createElement('section');$('view').append(connectHost);if(typeof mountConnectLessons==='function')mountConnectLessons(connectHost,rows,available,year,period);
 for(const id of ['lessonPeriod','lessonGroup','lessonSubject'])$(id).onchange=()=>{
  uiPrefs[id]=$(id).value;
  if(id==='lessonPeriod'){
   uiPrefs.lessonGroup='';
   uiPrefs.lessonSubject='';
  }
  uiSave();
  lessonView();
  mountPedagogicalSummary();
 };
 let editing=null;
 function selectClasses(classes){$('lessonClasses').querySelectorAll('input').forEach(x=>x.checked=classes.includes(x.value))}
 const previous=Array.isArray(uiPrefs.lessonClasses)?uiPrefs.lessonClasses:[];
 selectClasses(previous.filter(c=>available.includes(c)));
 $('lessonClasses').onchange=()=>{if(user.id===EduQRClasses.admin)return;const chosen=[...$('lessonClasses').querySelectorAll('input:checked')].map(x=>x.value);const linked=[...new Set(chosen.map(c=>EduQRClasses.subject(db,user.id,c)).filter(Boolean))];if(linked.length===1)$('lessonFormSubject').value=linked[0]};
 $('lessonCancel').onclick=()=>lessonView();
 $('lessonForm').onsubmit=e=>{e.preventDefault();try{
  if(!period)throw Error('Selecione o bimestre do registro.');
  const chosen=[...$('lessonClasses').querySelectorAll('input:checked')].map(x=>x.value);
  const fields={year,period,group:$('lessonFormGroup').value.trim(),subject:$('lessonFormSubject').value.trim(),title:$('lessonName').value.trim(),category:$('lessonCategory').value.trim(),classes:chosen};
  if(!chosen.length)throw Error('Selecione ao menos uma turma.');
  if(user.id===EduQRClasses.admin)fields.subject='Sociologia';
  const incompatible=chosen.find(c=>{const s=EduQRClasses.subject(db,user.id,c);return s&&s!==fields.subject});
  if(incompatible)throw Error('A disciplina não corresponde à turma '+incompatible+'.');
  let next;if(editing){const old=all.find(r=>r.id===editing);if(!old)throw Error('Registro não encontrado.');const removed=old.classes.filter(c=>!chosen.includes(c)&&Object.hasOwn(old.checks,c));if(removed.length&&!confirm('Remover turmas com marcações realizadas deste registro?'))return;const checks=Object.fromEntries(Object.entries(old.checks).filter(([c])=>chosen.includes(c)));next=EduQRLessons.update(db,editing,{...fields,checks})}else next=EduQRLessons.add(db,{...fields,id:crypto.randomUUID(),checks:{}});
  uiPrefs.lessonClasses=chosen;uiPrefs.lessonGroup=fields.group;uiPrefs.lessonSubject=fields.subject;uiSave();lessonCommit(next);
 }catch(e){msg(e.message)}};
 $('view').querySelectorAll('.lesson-check').forEach(x=>x.onchange=()=>{try{if(!lessonCommit(EduQRLessons.check(db,x.dataset.id,x.dataset.class,x.checked)))x.checked=!x.checked}catch(e){x.checked=!x.checked;msg(e.message)}});
 $('view').querySelectorAll('.lesson-edit').forEach(x=>x.onclick=()=>{const r=all.find(v=>v.id===x.dataset.id);if(!r)return;editing=r.id;$('lessonFormTitle').textContent='Editar registro';$('lessonName').value=r.title;$('lessonFormGroup').value=r.group;$('lessonFormSubject').value=r.subject;$('lessonCategory').value=r.category;for(const c of r.classes.filter(c=>!available.includes(c))){const l=document.createElement('label'),i=document.createElement('input');l.className='lesson-choice';i.type='checkbox';i.value=c;l.append(i,document.createTextNode(' '+c+' (histórico)'));$('lessonClasses').append(l)}selectClasses(r.classes);$('lessonSubmit').disabled=false;$('lessonSubmit').textContent='Salvar';$('lessonCancel').hidden=false;$('lessonName').focus()});
 $('view').querySelectorAll('.lesson-delete').forEach(x=>x.onclick=()=>{if(confirm('Excluir este registro de aula e suas marcações?'))lessonCommit(EduQRLessons.remove(db,x.dataset.id))});
}
