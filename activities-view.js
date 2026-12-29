/* Activity catalogue only; QR control keeps its strict class/subject/period filters. */
function activitySeriesName(value){
 const text=String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 const grade=text.match(/\b([123])\s*[ªº°O]?\s*(?:SERIE|ANO)\b/)?.[1]||text.match(/^\s*([123])\s*[ªº°O]?\s*[-–—:]?\s*[A-Z](?:\b|$)/)?.[1];
 return grade?grade+'ª Série':'Outras turmas';
}
function activityTargetClassFields(){
 const groups=new Map();for(const c of turmas){const series=activitySeriesName(c);if(!groups.has(series))groups.set(series,[]);groups.get(series).push(c);}
 return '<fieldset id="activityTargetClasses" data-required-group="true"><legend>Turmas que farão a atividade</legend>'+[...groups].map(([series,classes])=>'<div class="activity-target-series"><h3>'+esc(series)+'</h3><div class="activity-target-options">'+classes.map(c=>'<label><input type="checkbox" name="turmas" value="'+esc(c)+'"><span>'+esc(c)+'</span></label>').join('')+'</div></div>').join('')+(turmas.length?'':'<p>Cadastre uma turma primeiro.</p>')+'<p id="activityClassHint">Selecione uma ou mais turmas. O acompanhamento será individual no Painel.</p></fieldset>';
}
function activitySyncClassOptions(){
 const form=$('af'),box=$('activityTargetClasses');if(!form||!box)return;
 const subject=form.elements.disciplina.value;
 for(const input of box.querySelectorAll('input')){const linked=EduQRClasses.subject(db,user.id,input.value);input.disabled=!input.checked&&!!subject&&!!linked&&linked!==subject;}
}
function bindActivityCreation(){
 const form=$('af'),owner=user.id,workspace=$('activityWorkspace');
 activitySubject();$('activityTargetClasses').onchange=activitySubject;form.elements.disciplina.onchange=activitySyncClassOptions;
 form.onsubmit=e=>{
  e.preventDefault();if(!user||user.id!==owner||$('activityWorkspace')!==workspace)return;
  const fields={titulo:form.elements.titulo.value.trim(),disciplina:form.elements.disciplina.value,bimestre:form.elements.bimestre.value,data:form.elements.data.value};
  const targets=[...new Set([...form.querySelectorAll('#activityTargetClasses input:checked')].map(input=>input.value))];
  if(!fields.titulo||!fields.disciplina.trim()||!validBim(fields.bimestre)||!fields.data||!targets.length||targets.some(t=>!turmas.includes(t))){msg('Preencha os campos e selecione ao menos uma turma.');return;}
  if(targets.some(t=>{const linked=EduQRClasses.subject(db,user.id,t);return linked&&linked!==fields.disciplina;})){msg('Selecione turmas da mesma disciplina da atividade.');return;}
  const key=activityCopyKey(fields),fresh=targets.filter(t=>!db.activities.some(a=>a.turma===t&&activityCopyKey(a)===key));
  if(!fresh.length){msg('Esta atividade já está vinculada às turmas selecionadas.');return;}
  const added=fresh.map(turma=>({...fields,turma,id:uid(),...(sharedSchool()?{school:true}:{})})),old=db.activities;
  db.activities=[...old,...added];if(!save()){db.activities=old;return;}
  uiPrefs.activitiesTab='list';uiPrefs.activityListPeriod=uiPrefs.activityListPeriod==='all'?'all':fields.bimestre;
  if(targets.length===1){const a=added[0];selected=a.id;panelFilters=EduQRActivityFilters.fromActivity(a);filterTurma=a.turma;filterSubject=a.disciplina;filterBim=a.bimestre;page='Painel';render();}
  else{uiSave();activities();}
  msg('Atividade criada para '+fresh.length+' turma(s).'+(fresh.length<targets.length?' As turmas já vinculadas foram preservadas.':''));
 };
}
function activityCopyKey(a){return JSON.stringify([normalName(a.titulo),normalName(a.disciplina),a.bimestre,a.data]);}
function activityCatalogueGroups(rows){
 const buckets=new Map(),groups=[];
 for(const row of rows.slice().sort((a,b)=>String(b.data||'').localeCompare(String(a.data||''))||String(a.titulo).localeCompare(String(b.titulo),'pt-BR')||a.id.localeCompare(b.id))){
  const key=activityCopyKey(row);if(!buckets.has(key))buckets.set(key,[]);
  let group=buckets.get(key).find(entry=>!entry.members.some(a=>a.turma===row.turma));
  if(!group){group={...row,members:[]};buckets.get(key).push(group);groups.push(group);}
  group.members.push(row);
 }
 return groups;
}
function activityPickClass(group,action,card){
 document.querySelector('.activity-class-picker')?.remove();
 const owner=user.id,root=$('activityWorkspace'),active=()=>user?.id===owner&&$('activityWorkspace')===root;
 const labels={open:'Abrir turma',edit:'Editar nesta turma',delete:'Excluir desta turma'};
 const form=document.createElement('form');form.className='activity-class-picker';
 form.innerHTML='<label for="activityClassChoice">Escolha a turma para '+({open:'acompanhar',edit:'editar',delete:'excluir'}[action])+'</label><select id="activityClassChoice" required><option value="">Selecione a turma</option>'+group.members.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.turma)+'</option>').join('')+'</select><div class="activity-actions"><button type="submit" '+(action==='delete'?'class="danger"':'')+'>'+labels[action]+'</button><button type="button" class="alt">Cancelar</button></div>';
 const trigger=card.querySelector('[data-activity-action="'+action+'"]');
 form.onsubmit=e=>{e.preventDefault();if(!active())return;const id=form.querySelector('select').value;if(!group.members.some(a=>a.id===id)||!schoolActivities().some(a=>a.id===id)){msg('Selecione uma turma disponível.');return;}({open:openActivity,edit:editActivity,delete:deleteActivity})[action](id);};
 form.querySelector('button[type="button"]').onclick=()=>{if(!active())return;form.remove();trigger?.focus();};
 card.append(form);form.querySelector('select').focus();
}
function activityWorkspace(){
 $('view').innerHTML='<div id="activityWorkspace"><section><h2>Atividades</h2><div class="activity-tabs" role="tablist" aria-label="Áreas de atividades"><button type="button" class="alt" id="activityListTab" role="tab" aria-controls="activityTracking">Atividades cadastradas</button><button type="button" class="alt" id="activityNewTab" role="tab" aria-controls="activityCreate">Nova atividade</button></div></section><section id="activityTracking" role="tabpanel" aria-labelledby="activityListTab"><div class="activity-period"><label for="listPeriod">Bimestre</label><select id="listPeriod"><option value="all">Todos</option>'+['1','2','3','4'].map(b=>'<option value="'+b+'">'+b+'º Bimestre</option>').join('')+'</select></div><p id="activityCount" role="status"></p><div id="activityList"></div></section><section id="activityCreate" role="tabpanel" aria-labelledby="activityNewTab" hidden><h2>Nova atividade</h2>'+activityForm()+'</section></div>';
 const root=$('activityWorkspace'),owner=user.id,active=()=>user?.id===owner&&$('activityWorkspace')===root;
 const setTab=(tab,persist=true)=>{const create=tab==='new';$('activityTracking').hidden=create;$('activityCreate').hidden=!create;$('activityListTab').setAttribute('aria-selected',String(!create));$('activityNewTab').setAttribute('aria-selected',String(create));if(persist){uiPrefs.activitiesTab=create?'new':'list';uiSave();}};
 for(const [index,id] of ['activityListTab','activityNewTab'].entries()){
  $(id).onclick=()=>{if(active())setTab(index?'new':'list');};
  $(id).onkeydown=e=>{if(!active()||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?1:1-index;setTab(next?'new':'list');$(next?'activityNewTab':'activityListTab').focus();};
 }
 const saved=uiPrefs.activityListPeriod;
 $('listPeriod').value=saved==='all'||EduQRActivityFilters.validPeriod(saved)?saved:EduQRActivityFilters.validPeriod(filterBim)?filterBim:SchoolCalendar.period();
 $('listPeriod').onchange=()=>{if(!active())return;uiPrefs.activityListPeriod=$('listPeriod').value;uiSave();drawActivityList();};
 $('activityList').onclick=e=>{const button=e.target.closest('button[data-activity-action]');if(!active()||!button)return;const {activityAction:action,id}=button.dataset,actions={open:openActivity,edit:editActivity,duplicate:duplicateActivity,delete:deleteActivity};if(!actions[action])return;const source=schoolActivities().find(a=>a.id===id);if(!source)return;const members=schoolActivities().filter(a=>activitySeriesName(a.turma)===activitySeriesName(source.turma));const group=activityCatalogueGroups(members).find(entry=>entry.members.some(a=>a.id===id));if(!group)return;if(action!=='duplicate'&&group.members.length>1)activityPickClass(group,action,button.closest('.activity-entry'));else actions[action](id);};
 drawActivityList();setTab(uiPrefs.activitiesTab==='new'?'new':'list',false);
}
function drawActivityList(){
 const box=$('activityList');if(!box||!$('listPeriod'))return;
 const period=$('listPeriod').value,rows=schoolActivities().filter(a=>period==='all'||a.bimestre===period).slice().sort((a,b)=>String(b.data||'').localeCompare(String(a.data||''))||String(a.titulo).localeCompare(String(b.titulo),'pt-BR'));
 const buckets=new Map(['1ª Série','2ª Série','3ª Série'].map(name=>[name,[]]));
 for(const row of rows){const name=activitySeriesName(row.turma);if(!buckets.has(name))buckets.set(name,[]);buckets.get(name).push(row);}
 const card=a=>{const classes=a.members.map(row=>row.turma).sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true})),date=/^\d{4}-\d{2}-\d{2}$/.test(a.data||'')?a.data.split('-').reverse().join('/'):a.data||'Data não informada';return '<article class="activity-entry"><div class="activity-info"><h4>'+esc(a.titulo)+'</h4><div class="activity-meta"><span>Turmas: '+classes.map(c=>'<span class="activity-class-tag">'+esc(c)+'</span>').join(' ')+'</span><span>Disciplina: '+esc(a.disciplina)+'</span><span>'+esc(a.bimestre)+'º Bimestre</span><span>Data: '+esc(date)+'</span></div></div><div class="activity-actions">'+[['open','Abrir',''],['edit','Editar','alt'],['duplicate','Adicionar turmas','alt'],['delete','Excluir','danger']].map(([action,label,kind])=>'<button type="button" class="'+kind+'" data-activity-action="'+action+'" data-id="'+esc(a.id)+'" aria-label="'+esc(label+' '+a.titulo+' — '+classes.join(', '))+'">'+label+'</button>').join('')+'</div></article>';};
 $('activityCount').textContent=activityCatalogueGroups(rows).length+' atividade(s) encontrada(s).';
 box.innerHTML=[...buckets].map(([name,rows],index)=>{const entries=activityCatalogueGroups(rows);return '<div class="activity-series" role="region" aria-labelledby="activitySeries'+index+'"><div class="activity-series-heading"><h3 id="activitySeries'+index+'">'+esc(name)+'</h3><span>'+entries.length+' atividade(s)</span></div>'+(entries.length?entries.map(card).join(''):'<p class="activity-empty">Nenhuma atividade cadastrada para este bimestre nesta série.</p>')+'</div>';}).join('');
}
