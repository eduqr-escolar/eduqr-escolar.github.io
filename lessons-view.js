/* Personal diary: separate tracking and creation; drafts stay in memory per owner/year. */
let lessonDraftContext=null;
function lessonCommit(next,redraw=true){const old=db;db=next;if(!save()){db=old;return false}if(redraw)lessonView();return true}
function lessonView(){
 if(!user)return;
 const owner=user.id,day=SchoolCalendar.date(),year=Number(day.slice(0,4));
 if(Number(uiPrefs.lessonYear)!==year){uiPrefs.lessonYear=String(year);for(const key of ['lessonPeriod','lessonGroup','lessonSubject','lessonClass','lessonState','lessonTab'])delete uiPrefs[key];uiSave();}
 const period=EduQRActivityFilters.validPeriod(uiPrefs.lessonPeriod)?uiPrefs.lessonPeriod:SchoolCalendar.period(day,year);
 const group=typeof uiPrefs.lessonGroup==='string'?uiPrefs.lessonGroup:'',subject=typeof uiPrefs.lessonSubject==='string'?uiPrefs.lessonSubject:'';
 const available=[...new Set(turmas)],managed=sharedSchool(),all=EduQRLessons.rows(db);
 const editable=row=>!!row&&(!managed||row.classes.every(c=>turmas.includes(c)));
 const visibleRows=()=>EduQRLessons.rows(db).map(row=>{
  if(!managed)return row;
  const classes=row.classes.filter(c=>available.includes(c)),checks=Object.fromEntries(Object.entries(row.checks).filter(([c])=>classes.includes(c)));
  return {...row,classes,checks,readOnly:classes.length!==row.classes.length};
 }).filter(row=>row.classes.length);
 const visible=visibleRows(),scoped=EduQRLessons.scoped({...db,lessons:visible},{year,period,group,subject});
 const groups=[...new Set(['1ª Série','2ª Série','3ª Série',...visible.filter(r=>r.year===year&&r.period===period).map(r=>r.group)])].sort();
 const subjects=[...new Set(visible.filter(r=>r.year===year&&r.period===period).map(r=>r.subject))].sort();
 const classOptions=[...new Set(scoped.flatMap(r=>r.classes))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
 if(uiPrefs.lessonClass&&!classOptions.includes(uiPrefs.lessonClass)){uiPrefs.lessonClass='';uiSave();}
 const chosenClass=classOptions.includes(uiPrefs.lessonClass)?uiPrefs.lessonClass:'',state=['pending','done'].includes(uiPrefs.lessonState)?uiPrefs.lessonState:'all';
 const options=(values,selected)=>values.map(v=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+esc(v)+'</option>').join('');
 const periodOptions=selected=>'<option value="" disabled '+(!selected?'selected':'')+'>Selecione</option>'+['1','2','3','4'].map(v=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+v+'º Bimestre</option>').join('');
 const freshDraft=()=>({editing:null,source:null,dirty:false,title:'',group,subject:owner===EduQRClasses.admin?'Sociologia':subject,category:'Aula',period,date:day,legacyDate:false,classes:(Array.isArray(uiPrefs.lessonClasses)?uiPrefs.lessonClasses:[]).filter(c=>available.includes(c))});
 if(!lessonDraftContext||lessonDraftContext.owner!==owner||lessonDraftContext.year!==year)lessonDraftContext={owner,year,draft:freshDraft()};
 else if(!lessonDraftContext.draft.dirty&&!lessonDraftContext.draft.editing)lessonDraftContext.draft=freshDraft();
 let draft=lessonDraftContext.draft;
 const draftClasses=[...new Set([...available,...(!managed?draft.classes:[])])];
 const scopeFields='<div class="activity-filters lesson-filters"><div><label for="lessonPeriod">Bimestre</label><select id="lessonPeriod">'+periodOptions(period)+'</select></div><div><label for="lessonGroup">Grupo / série</label><select id="lessonGroup"><option value="">Todos</option>'+options([...new Set([...groups,...(group?[group]:[])])],group)+'</select></div><div><label for="lessonSubject">Disciplina</label><select id="lessonSubject"><option value="">Todas</option>'+options([...new Set([...subjects,...(subject?[subject]:[])])],subject)+'</select></div><div><label for="lessonClass">Turma</label><select id="lessonClass"><option value="">Todas</option>'+options(classOptions,chosenClass)+'</select></div><div><label for="lessonState">Situação</label><select id="lessonState"><option value="all" '+(state==='all'?'selected':'')+'>Todas</option><option value="pending" '+(state==='pending'?'selected':'')+'>Pendentes</option><option value="done" '+(state==='done'?'selected':'')+'>Realizadas</option></select></div></div>';
 $('view').innerHTML='<div id="lessonDiary"><section><h2>Diário pessoal</h2><p><small>Cadastre conteúdos e marque a realização em cada turma. Registro pessoal, independente das atividades por QR Code.</small></p><div class="lesson-diary-tabs" role="tablist" aria-label="Áreas do diário pessoal"><button type="button" class="alt" id="lessonTrackTab" role="tab" aria-controls="lessonTracking" aria-selected="true">Acompanhamento</button><button type="button" class="alt" id="lessonNewTab" role="tab" aria-controls="lessonCreate" aria-selected="false">Novo registro</button></div></section><section id="lessonTracking" role="tabpanel" aria-labelledby="lessonTrackTab">'+scopeFields+'<div class="grid lesson-totals" id="lessonTotals" aria-live="polite"></div><div id="lessonTrackingRows"></div></section><section id="lessonCreate" role="tabpanel" aria-labelledby="lessonNewTab" hidden><h2 id="lessonFormTitle">'+(draft.editing?'Editar registro':'Novo registro')+'</h2><form id="lessonForm"><label for="lessonName">Conteúdo / descrição</label><input id="lessonName" maxlength="500" required><div class="activity-filters lesson-form-fields"><div><label for="lessonDate" id="lessonDateLabel">Data do registro'+(draft.legacyDate?' (opcional neste registro antigo)':'')+'</label><input id="lessonDate" type="date" min="'+year+'-01-01" max="'+year+'-12-31" '+(!draft.legacyDate?'required':'')+'></div><div><label for="lessonFormPeriod">Bimestre</label><select id="lessonFormPeriod" required>'+periodOptions(draft.period)+'</select></div><div><label for="lessonFormGroup">Grupo / série</label><input id="lessonFormGroup" list="lessonGroupOptions" maxlength="100" required placeholder="Selecione ou digite o grupo"><datalist id="lessonGroupOptions">'+options(groups,'')+'</datalist></div><div><label for="lessonFormSubject">Disciplina</label><input id="lessonFormSubject" maxlength="100" required '+(owner===EduQRClasses.admin?'readonly':'')+'></div><div><label for="lessonCategory">Tipo</label><input id="lessonCategory" list="lessonKinds" maxlength="100" required><datalist id="lessonKinds"><option>Aula</option><option>Atividade</option><option>Trabalho</option><option>Prova</option><option>Avaliação</option><option>Recuperação</option></datalist></div></div><label>Turmas participantes</label><div id="lessonClasses" data-required-group="true" aria-label="Selecione pelo menos uma turma">'+(draftClasses.length?draftClasses.map(c=>'<label class="lesson-choice"><input type="checkbox" value="'+esc(c)+'"> '+esc(c)+(available.includes(c)?'':' (histórico)')+'</label>').join(''):'<p>Cadastre uma turma primeiro.</p>')+'</div><button id="lessonSubmit" '+(!draftClasses.length||draft.editing&&!editable(all.find(r=>r.id===draft.editing))?'disabled':'')+'>'+(draft.editing?'Salvar alterações':'Adicionar registro')+'</button> <button type="button" class="alt" id="lessonCancel">Cancelar</button></form></section></div>';
 const root=$('lessonDiary'),active=()=>user?.id===owner&&$('lessonDiary')===root;
 const signature=row=>JSON.stringify([row.year,row.period,row.group,row.subject,row.title,row.category,row.classes,row.date??null]);
 function setTab(tab,persist=true){const create=tab==='new';$('lessonTrackTab').setAttribute('aria-selected',String(!create));$('lessonNewTab').setAttribute('aria-selected',String(create));$('lessonTracking').hidden=create;$('lessonCreate').hidden=!create;if(persist){uiPrefs.lessonTab=create?'new':'list';uiSave();}}
 for(const [index,id] of ['lessonTrackTab','lessonNewTab'].entries()){
  $(id).onclick=()=>{if(active())setTab(index?'new':'list');};
  $(id).onkeydown=e=>{if(!active()||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?1:1-index;setTab(next?'new':'list');$(next?'lessonNewTab':'lessonTrackTab').focus();};
 }
 function rememberDraft(dirty=true){if(!active())return;Object.assign(draft,{title:$('lessonName').value,group:$('lessonFormGroup').value,subject:$('lessonFormSubject').value,category:$('lessonCategory').value,period:$('lessonFormPeriod').value,date:$('lessonDate').value,classes:[...$('lessonClasses').querySelectorAll('input:checked')].map(x=>x.value)});draft.dirty=draft.dirty||dirty;}
 $('lessonName').value=draft.title;$('lessonFormGroup').value=draft.group;$('lessonFormSubject').value=draft.subject;$('lessonCategory').value=draft.category;$('lessonDate').value=draft.date;
 $('lessonClasses').querySelectorAll('input').forEach(x=>x.checked=draft.classes.includes(x.value));
 $('lessonForm').addEventListener('input',()=>rememberDraft());$('lessonForm').addEventListener('change',()=>rememberDraft());
 $('lessonClasses').onchange=()=>{if(owner===EduQRClasses.admin)return;const chosen=[...$('lessonClasses').querySelectorAll('input:checked')].map(x=>x.value),linked=[...new Set(chosen.map(c=>EduQRClasses.subject(db,owner,c)).filter(Boolean))];if(linked.length===1)$('lessonFormSubject').value=linked[0];};
 function renderTracking(){
  const scrollLeft=$('lessonTrackingRows').querySelector('.lesson-scroll')?.scrollLeft||0;
  const list=EduQRLessons.scoped({...db,lessons:visibleRows()},{year,period,group,subject}).map(row=>{
   const classes=row.classes.filter(c=>(!chosenClass||c===chosenClass)&&(state==='all'||(state==='done')===Object.hasOwn(row.checks,c)));
   return {...row,classes,checks:Object.fromEntries(Object.entries(row.checks).filter(([c])=>classes.includes(c)))};
  }).filter(row=>row.classes.length).sort((a,b)=>(a.date||'9999-12-31').localeCompare(b.date||'9999-12-31'));
  const totals=EduQRLessons.totals(list),columns=[...new Set(list.flatMap(row=>row.classes))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
  $('lessonTotals').innerHTML='<div class="stat">Realizadas<b>'+totals.done+'</b></div><div class="stat">Pendentes<b>'+totals.pending+'</b></div><div class="stat">Progresso<b>'+totals.percent+'%</b></div>';
  if(!list.length){$('lessonTrackingRows').innerHTML='<p>'+(period?'Nenhum registro para os filtros escolhidos.':'Selecione um bimestre para acompanhar os registros.')+'</p>';return;}
  const head='<tr><th>Conteúdo</th><th>Data do registro</th>'+columns.map(c=>'<th>'+esc(c)+'</th>').join('')+'<th>Ações</th></tr>';
  const body=list.map(row=>'<tr><td class="lesson-title-cell"><strong>'+esc(row.title)+'</strong><br><small>'+esc(row.category+' · '+row.group+' · '+row.subject)+'</small></td><td class="lesson-date-cell"><span class="lesson-mobile-label">Data do registro: </span>'+(row.date?'<time datetime="'+esc(row.date)+'">'+esc(row.date.split('-').reverse().join('/'))+'</time>':'<span title="Data não informada neste registro antigo">—</span>')+'</td>'+columns.map(c=>row.classes.includes(c)?'<td class="lesson-class-cell"><label class="lesson-check-label"><input type="checkbox" class="lesson-check" aria-label="'+esc(row.title+' — '+c)+'" data-id="'+esc(row.id)+'" data-class="'+esc(c)+'" '+(Object.hasOwn(row.checks,c)?'checked title="'+esc(new Date(row.checks[c]).toLocaleDateString('pt-BR'))+'"':'')+'><span class="lesson-mobile-label">'+esc(c)+'</span></label></td>':'<td class="lesson-class-cell">—</td>').join('')+'<td class="lesson-actions-cell">'+(row.readOnly?'Registro de turmas anteriores':'<button type="button" class="alt lesson-edit" data-id="'+esc(row.id)+'">Editar</button> <button type="button" class="danger lesson-delete" data-id="'+esc(row.id)+'">Excluir</button>')+'</td></tr>').join('');
  $('lessonTrackingRows').innerHTML='<div class="lesson-scroll"><table class="lesson-table"><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div>';
  $('lessonTrackingRows').querySelector('.lesson-scroll').scrollLeft=scrollLeft;
 }
 for(const id of ['lessonPeriod','lessonGroup','lessonSubject','lessonClass','lessonState'])$(id).onchange=()=>{if(!active())return;rememberDraft(false);uiPrefs[id]=$(id).value;if(id==='lessonPeriod'){uiPrefs.lessonGroup='';uiPrefs.lessonSubject='';uiPrefs.lessonClass='';}if(id==='lessonGroup'||id==='lessonSubject')uiPrefs.lessonClass='';uiSave();lessonView();};
 $('lessonCancel').onclick=()=>{if(!active())return;lessonDraftContext=null;uiPrefs.lessonTab='list';uiSave();lessonView();};
 $('lessonForm').onsubmit=e=>{e.preventDefault();if(!active())return;rememberDraft();try{
  const now=SchoolCalendar.date();if(Number(now.slice(0,4))!==year)throw Error('O ano letivo mudou. Reabra o Diário pessoal antes de salvar.');
  if(!EduQRActivityFilters.validPeriod(draft.period))throw Error('Selecione o bimestre do registro.');
  const current=EduQRLessons.rows(db),old=draft.editing?current.find(row=>row.id===draft.editing):null;
  if(draft.editing&&(!old||!editable(old)))throw Error('O registro não está mais disponível para edição. Confira as turmas.');
  if(old&&signature(old)!==draft.source)throw Error('Este registro foi alterado em outra atualização. Confira e reabra a edição antes de salvar.');
  if(!draft.date&&(!old||old.date))throw Error('Informe a data do registro.');
  if(draft.date&&!EduQRLessons.validDate(draft.date,year))throw Error('Informe uma data válida do ano letivo atual.');
  const chosen=draft.classes;if(!chosen.length)throw Error('Selecione ao menos uma turma.');
  if(chosen.some(c=>!available.includes(c)&&(!old||!old.classes.includes(c)||managed)))throw Error('Confira as turmas selecionadas.');
  const fields={year,period:draft.period,group:draft.group.trim(),subject:owner===EduQRClasses.admin?'Sociologia':draft.subject.trim(),title:draft.title.trim(),category:draft.category.trim(),classes:chosen,...(draft.date?{date:draft.date}:{})};
  const incompatible=chosen.find(c=>{const linked=EduQRClasses.subject(db,owner,c);return linked&&linked!==fields.subject;});if(incompatible)throw Error('A disciplina não corresponde à turma '+incompatible+'.');
  let next;if(old){const removed=old.classes.filter(c=>!chosen.includes(c)&&Object.hasOwn(old.checks,c));if(removed.length&&!confirm('Remover turmas com marcações realizadas deste registro?'))return;const checks=Object.fromEntries(Object.entries(old.checks).filter(([c])=>chosen.includes(c)));next=EduQRLessons.update(db,old.id,{...fields,checks});}else next=EduQRLessons.add(db,{...fields,id:crypto.randomUUID(),checks:{}});
  if(!lessonCommit(next,false))return;
  uiPrefs.lessonPeriod=fields.period;uiPrefs.lessonClasses=chosen;uiPrefs.lessonGroup=fields.group;uiPrefs.lessonSubject=fields.subject;uiPrefs.lessonClass='';uiPrefs.lessonState='all';uiPrefs.lessonTab='list';lessonDraftContext=null;uiSave();lessonView();
 }catch(error){msg(error.message);}};
 $('lessonTrackingRows').onchange=e=>{const input=e.target;if(!active()||!input.matches('.lesson-check'))return;const hadFocus=document.activeElement===input;try{rememberDraft(false);if(managed&&!turmas.includes(input.dataset.class))throw Error('A turma mudou. Atualize o Diário pessoal.');if(!lessonCommit(EduQRLessons.check(db,input.dataset.id,input.dataset.class,input.checked),false)){input.checked=!input.checked;return;}renderTracking();if(hadFocus)[...$('lessonTrackingRows').querySelectorAll('.lesson-check')].find(x=>x.dataset.id===input.dataset.id&&x.dataset.class===input.dataset.class)?.focus({preventScroll:true});}catch(error){input.checked=!input.checked;msg(error.message);}};
 $('lessonTrackingRows').onclick=e=>{const button=e.target.closest('.lesson-edit,.lesson-delete');if(!button||!active())return;const row=EduQRLessons.rows(db).find(r=>r.id===button.dataset.id);if(!editable(row))return;rememberDraft(false);
  if(button.classList.contains('lesson-delete')){if(!confirm('Excluir este registro do diário pessoal e suas marcações?'))return;if(!lessonCommit(EduQRLessons.remove(db,row.id),false))return;if(draft.editing===row.id){lessonDraftContext=null;uiPrefs.lessonTab='list';uiSave();lessonView();}else renderTracking();return;}
  if(draft.editing===row.id&&signature(row)===draft.source){setTab('new');return;}
  if(draft.dirty&&!confirm('Descartar o rascunho atual e editar este registro?'))return;
  lessonDraftContext.draft={editing:row.id,source:signature(row),dirty:false,title:row.title,group:row.group,subject:row.subject,category:row.category,period:row.period,date:row.date||'',legacyDate:!row.date,classes:row.classes.slice()};uiPrefs.lessonTab='new';uiSave();lessonView();$('lessonName')?.focus();
 };
 renderTracking();setTab(uiPrefs.lessonTab==='new'?'new':'list',false);
}
