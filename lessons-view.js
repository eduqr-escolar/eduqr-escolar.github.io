/* Personal diary: separate tracking and creation; drafts stay in memory per owner/year. */
let lessonDraftContext=null;
function lessonClassLabels(classes){
 const parts=classes.map(name=>{const text=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim(),letter=text.match(/\b(?:SERIE|ANO|TURMA)\s*[-–—:]?\s*([A-Z])(?:\b|$)/)?.[1]||text.match(/^\d+\s*[ªº°]?\s*[-–—:]?\s*([A-Z])(?:\b|$)/)?.[1]||(/^[A-Z]$/.test(text)?text:null),grade=text.match(/^\s*(\d+)/)?.[1];return {name,letter,grade};});
 const counts=new Map();for(const item of parts)if(item.letter)counts.set(item.letter,(counts.get(item.letter)||0)+1);
 const labels=parts.map(item=>({name:item.name,label:!item.letter?item.name:counts.get(item.letter)>1?(item.grade?item.grade+item.letter:item.name):item.letter}));
 const repeated=new Map();for(const item of labels)repeated.set(item.label,(repeated.get(item.label)||0)+1);
 return Object.fromEntries(labels.map(item=>[item.name,repeated.get(item.label)>1?item.name:item.label]));
}
function lessonSeriesName(value){
 const text=String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 const grade=text.match(/\b([123])\s*[ªº°O]?\s*(?:SERIE|ANO)\b/)?.[1]||text.match(/^\s*([123])\s*[ªº°O]?\s*[-–—:]?\s*[A-Z](?:\b|$)/)?.[1];
 return grade?grade+'ª Série':null;
}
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
 const visible=visibleRows();
 const groups=[...new Set(['1ª Série','2ª Série','3ª Série',...visible.filter(r=>r.year===year&&r.period===period).map(r=>r.group)])].sort();
 const subjects=[...new Set(visible.filter(r=>r.year===year&&r.period===period).map(r=>r.subject))].sort();
 const state=['pending','done'].includes(uiPrefs.lessonState)?uiPrefs.lessonState:'all';
 const options=(values,selected)=>values.map(v=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+esc(v)+'</option>').join('');
 const periodOptions=selected=>'<option value="" disabled '+(!selected?'selected':'')+'>Selecione</option>'+['1','2','3','4'].map(v=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+v+'º Bimestre</option>').join('');
 const freshDraft=()=>({editing:null,source:null,dirty:false,title:'',group,subject:owner===EduQRClasses.admin?'Sociologia':subject,category:'Aula',period,date:day,legacyDate:false,classes:(Array.isArray(uiPrefs.lessonClasses)?uiPrefs.lessonClasses:[]).filter(c=>available.includes(c))});
 if(!lessonDraftContext||lessonDraftContext.owner!==owner||lessonDraftContext.year!==year)lessonDraftContext={owner,year,draft:freshDraft()};
 else if(!lessonDraftContext.draft.dirty&&!lessonDraftContext.draft.editing)lessonDraftContext.draft=freshDraft();
 let draft=lessonDraftContext.draft;
 const draftClasses=[...new Set([...available,...(!managed?draft.classes:[])])];
 const formGroups=[...new Set([...groups,...visible.filter(row=>row.year===year).map(row=>row.group),...(draft.group?[draft.group]:[])])];
 const lessonKinds=['Aula','Atividade','Trabalho','Prova','Avaliação','Recuperação'];
 const formKinds=[...new Set([...lessonKinds,...visible.filter(row=>row.year===year).map(row=>row.category),...(draft.category?[draft.category]:[])])];
 const scopeFields='<div class="activity-filters lesson-filters"><div><label for="lessonPeriod">Bimestre</label><select id="lessonPeriod">'+periodOptions(period)+'</select></div><div><label for="lessonSubject">Disciplina</label><select id="lessonSubject"><option value="">Todas</option>'+options([...new Set([...subjects,...(subject?[subject]:[])])],subject)+'</select></div><div><label for="lessonState">Situação</label><select id="lessonState"><option value="all" '+(state==='all'?'selected':'')+'>Todas</option><option value="pending" '+(state==='pending'?'selected':'')+'>Pendentes</option><option value="done" '+(state==='done'?'selected':'')+'>Realizadas</option></select></div></div>';
 $('view').innerHTML='<div id="lessonDiary"><section><h2>Diário pessoal</h2><p><small>Cadastre conteúdos e marque a realização em cada turma. Registro pessoal, independente das atividades por QR Code.</small></p><div class="lesson-diary-tabs" role="tablist" aria-label="Áreas do diário pessoal"><button type="button" class="alt" id="lessonTrackTab" role="tab" aria-controls="lessonTracking" aria-selected="true">Acompanhamento</button><button type="button" class="alt" id="lessonNewTab" role="tab" aria-controls="lessonCreate" aria-selected="false">Novo registro</button></div></section><section id="lessonTracking" role="tabpanel" aria-labelledby="lessonTrackTab">'+scopeFields+'<div class="grid lesson-totals" id="lessonTotals" aria-live="polite"></div><div id="lessonTrackingRows"></div></section><section id="lessonCreate" role="tabpanel" aria-labelledby="lessonNewTab" hidden><h2 id="lessonFormTitle">'+(draft.editing?'Editar registro':'Novo registro')+'</h2><form id="lessonForm"><label for="lessonName">Conteúdo / descrição</label><textarea id="lessonName" rows="3" maxlength="500" required></textarea><div class="activity-filters lesson-form-fields"><div><label for="lessonDate" id="lessonDateLabel">Data do registro'+(draft.legacyDate?' (opcional neste registro antigo)':'')+'</label><input id="lessonDate" type="date" min="'+year+'-01-01" max="'+year+'-12-31" '+(!draft.legacyDate?'required':'')+'></div><div><label for="lessonFormPeriod">Bimestre</label><select id="lessonFormPeriod" required>'+periodOptions(draft.period)+'</select></div><div><label for="lessonFormGroup">Grupo / série</label><select id="lessonFormGroup" required><option value="" disabled '+(!draft.group?'selected':'')+'>Selecione</option>'+options(formGroups,draft.group)+'<option value="__new_group__" data-custom="true">Outro grupo…</option></select><label for="lessonCustomGroup" id="lessonCustomGroupLabel" hidden>Nome do grupo</label><input id="lessonCustomGroup" maxlength="100" hidden disabled></div><div><label for="lessonFormSubject">Disciplina</label><input id="lessonFormSubject" maxlength="100" required '+(owner===EduQRClasses.admin?'readonly':'')+'></div><div><label for="lessonCategory">Tipo de aula</label><select id="lessonCategory" required>'+options(formKinds,draft.category)+'<option value="__new_kind__" data-custom="true">Outro tipo…</option></select><label for="lessonCustomCategory" id="lessonCustomCategoryLabel" hidden>Nome do tipo</label><input id="lessonCustomCategory" maxlength="100" hidden disabled></div></div><label>Turmas participantes</label><div id="lessonClasses" data-required-group="true" aria-label="Selecione pelo menos uma turma">'+(draftClasses.length?draftClasses.map(c=>'<label class="lesson-choice"><input type="checkbox" value="'+esc(c)+'"> '+esc(c)+(available.includes(c)?'':' (histórico)')+'</label>').join(''):'<p>Cadastre uma turma primeiro.</p>')+'</div><button id="lessonSubmit" '+(!draftClasses.length||draft.editing&&!editable(all.find(r=>r.id===draft.editing))?'disabled':'')+'>'+(draft.editing?'Salvar alterações':'Adicionar registro')+'</button> <button type="button" class="alt" id="lessonCancel">Cancelar</button></form></section></div>';
 const root=$('lessonDiary'),active=()=>user?.id===owner&&$('lessonDiary')===root;
 const signature=row=>JSON.stringify([row.year,row.period,row.group,row.subject,row.title,row.category,row.classes,row.date??null]);
 function setTab(tab,persist=true){const create=tab==='new';$('lessonTrackTab').setAttribute('aria-selected',String(!create));$('lessonNewTab').setAttribute('aria-selected',String(create));$('lessonTracking').hidden=create;$('lessonCreate').hidden=!create;if(persist){uiPrefs.lessonTab=create?'new':'list';uiSave();}}
 for(const [index,id] of ['lessonTrackTab','lessonNewTab'].entries()){
  $(id).onclick=()=>{if(active())setTab(index?'new':'list');};
  $(id).onkeydown=e=>{if(!active()||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?1:1-index;setTab(next?'new':'list');$(next?'lessonNewTab':'lessonTrackTab').focus();};
 }
 function rememberDraft(dirty=true){if(!active())return;Object.assign(draft,{title:$('lessonName').value,group:$('lessonFormGroup').selectedOptions[0]?.dataset.custom?$('lessonCustomGroup').value:$('lessonFormGroup').value,subject:$('lessonFormSubject').value,category:$('lessonCategory').selectedOptions[0]?.dataset.custom?$('lessonCustomCategory').value:$('lessonCategory').value,period:$('lessonFormPeriod').value,date:$('lessonDate').value,classes:[...$('lessonClasses').querySelectorAll('input:checked')].map(x=>x.value)});draft.dirty=draft.dirty||dirty;}
 $('lessonName').value=draft.title;$('lessonFormGroup').value=draft.group;$('lessonFormSubject').value=draft.subject;$('lessonCategory').value=draft.category;$('lessonDate').value=draft.date;
 $('lessonClasses').querySelectorAll('input').forEach(x=>x.checked=draft.classes.includes(x.value));
 $('lessonForm').addEventListener('input',()=>rememberDraft());$('lessonForm').addEventListener('change',()=>rememberDraft());
 $('lessonFormGroup').onchange=()=>{const custom=!!$('lessonFormGroup').selectedOptions[0]?.dataset.custom;$('lessonCustomGroup').hidden=!custom;$('lessonCustomGroupLabel').hidden=!custom;$('lessonCustomGroup').disabled=!custom;$('lessonCustomGroup').required=custom;if(custom)$('lessonCustomGroup').focus();};
 $('lessonCategory').onchange=()=>{const custom=!!$('lessonCategory').selectedOptions[0]?.dataset.custom;$('lessonCustomCategory').hidden=!custom;$('lessonCustomCategoryLabel').hidden=!custom;$('lessonCustomCategory').disabled=!custom;$('lessonCustomCategory').required=custom;if(custom)$('lessonCustomCategory').focus();};
 $('lessonClasses').onchange=()=>{if(owner===EduQRClasses.admin)return;const chosen=[...$('lessonClasses').querySelectorAll('input:checked')].map(x=>x.value),linked=[...new Set(chosen.map(c=>EduQRClasses.subject(db,owner,c)).filter(Boolean))];if(linked.length===1)$('lessonFormSubject').value=linked[0];};
 function renderTracking(){
  const scrolls=new Map([...$('lessonTrackingRows').querySelectorAll('.lesson-series')].map(el=>[el.dataset.series,el.querySelector('.lesson-scroll')?.scrollLeft||0]));
  const list=EduQRLessons.scoped({...db,lessons:visibleRows()},{year,period,subject}).map(row=>{
   const classes=row.classes.filter(c=>state==='all'||(state==='done')===Object.hasOwn(row.checks,c));
   return {...row,classes,allClasses:row.classes,checks:Object.fromEntries(Object.entries(row.checks).filter(([c])=>classes.includes(c)))};
  }).filter(row=>row.classes.length).sort((a,b)=>(a.date||'9999-12-31').localeCompare(b.date||'9999-12-31'));
  const totals=EduQRLessons.totals(list);
  $('lessonTotals').innerHTML='<div class="stat">Realizadas<b>'+totals.done+'</b></div><div class="stat">Pendentes<b>'+totals.pending+'</b></div><div class="stat">Progresso<b>'+totals.percent+'%</b></div>';
  const head='<tr><th>Conteúdo</th><th>Data do registro</th><th>Turmas</th><th>Ações</th></tr>';
  const icon=kind=>'<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(kind==='edit'?'<path d="m16 3 5 5-12 12H4v-5L16 3Z"/><path d="m14 5 5 5"/>':'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>')+'</svg>';
  const renderRow=row=>{
   const details=row.title+' · '+row.category+' · '+row.group+' · '+row.subject;
   const circles=row.classes.map(c=>{
    const checked=Object.hasOwn(row.checks,c),label=row.labels[c],hint=c+(checked?' · Realizada em '+new Date(row.checks[c]).toLocaleDateString('pt-BR'):' · Pendente');
    return '<label class="lesson-check-label'+(label.length>2?' lesson-check-label--wide':'')+'" title="'+esc(hint)+'"><input type="checkbox" class="lesson-check" aria-label="'+esc(row.title+' — '+c)+'" data-id="'+esc(row.id)+'" data-class="'+esc(c)+'" title="'+esc(hint)+'" '+(checked?'checked':'')+'><span class="lesson-class-letter" aria-hidden="true">'+esc(label)+'</span></label>';
   }).join('');
   return '<tr><td class="lesson-title-cell"><div class="lesson-title-line" title="'+esc(details)+'"><small>'+esc(row.group)+'</small><strong>'+esc(row.title)+'</strong></div><div class="lesson-mobile-details"><span>Tipo: '+esc(row.category)+'</span><span>Disciplina: '+esc(row.subject)+'</span></div></td><td class="lesson-date-cell"><span class="lesson-mobile-label">Data do registro: </span>'+(row.date?'<time datetime="'+esc(row.date)+'">'+esc(row.date.split('-').reverse().join('/'))+'</time>':'<span title="Data não informada neste registro antigo">—</span>')+'</td><td class="lesson-class-cell"><span class="lesson-mobile-label lesson-classes-caption">Turmas</span><div class="lesson-checks" role="group" aria-label="'+esc('Realização por turma: '+row.title)+'">'+circles+'</div></td><td class="lesson-actions-cell">'+(row.readOnly?'<span title="Registro de turmas anteriores">Histórico</span>':'<button type="button" class="alt lesson-edit" data-id="'+esc(row.id)+'" aria-label="'+esc('Editar '+row.title)+'" title="Editar registro">'+icon('edit')+'</button> <button type="button" class="danger lesson-delete" data-id="'+esc(row.id)+'" aria-label="'+esc('Excluir '+row.title)+'" title="Excluir registro">'+icon('delete')+'</button>')+'</td></tr>';
  };
  const sections=['1ª Série','2ª Série','3ª Série'];
  const buckets=new Map(sections.map(name=>[name,[]]));
  for(const row of list){
   const parts=new Map();
   for(const c of row.classes){const name=lessonSeriesName(c)||lessonSeriesName(row.group)||'Outros grupos';if(!parts.has(name))parts.set(name,[]);parts.get(name).push(c);}
   for(const [name,classes] of parts){if(!buckets.has(name))buckets.set(name,[]);buckets.get(name).push({...row,classes,labels:lessonClassLabels(row.allClasses.filter(c=>(lessonSeriesName(c)||lessonSeriesName(row.group)||'Outros grupos')===name)),checks:Object.fromEntries(Object.entries(row.checks).filter(([c])=>classes.includes(c)))});}
  }
  $('lessonTrackingRows').innerHTML=[...buckets].map(([name,rows],index)=>{
   const tally=EduQRLessons.totals(rows),summary=rows.length?tally.done+' de '+(tally.done+tally.pending)+' marcações realizadas · '+tally.percent+'%':'';
   return '<div class="lesson-series" data-series="'+esc(name)+'" role="region" aria-labelledby="lessonSeries'+index+'"><div class="lesson-series-heading"><h3 id="lessonSeries'+index+'">'+esc(name)+'</h3><span>'+esc(summary)+'</span></div>'+(rows.length?'<div class="lesson-scroll"><table class="lesson-table"><thead>'+head+'</thead><tbody>'+rows.map(renderRow).join('')+'</tbody></table></div>':'<p class="lesson-series-empty">'+(period?'Nenhum registro para os filtros escolhidos nesta série.':'Selecione um bimestre para acompanhar os registros.')+'</p>')+'</div>';
  }).join('');
  for(const el of $('lessonTrackingRows').querySelectorAll('.lesson-series')){const scroll=el.querySelector('.lesson-scroll');if(scroll)scroll.scrollLeft=scrolls.get(el.dataset.series)||0;}
 }
 for(const id of ['lessonPeriod','lessonSubject','lessonState'])$(id).onchange=()=>{if(!active())return;rememberDraft(false);uiPrefs[id]=$(id).value;if(id==='lessonPeriod')uiPrefs.lessonSubject='';uiSave();lessonView();};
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
