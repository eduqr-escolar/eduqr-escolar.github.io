/* Activity catalogue only; QR control keeps its strict class/subject/period filters. */
function activitySeriesName(value){
 const text=String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 const grade=text.match(/\b([123])\s*[ªº°O]?\s*(?:SERIE|ANO)\b/)?.[1]||text.match(/^\s*([123])\s*[ªº°O]?\s*[-–—:]?\s*[A-Z](?:\b|$)/)?.[1];
 return grade?grade+'ª Série':'Outras turmas';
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
 $('activityList').onclick=e=>{const button=e.target.closest('button[data-activity-action]');if(!active()||!button)return;const actions={open:openActivity,edit:editActivity,duplicate:duplicateActivity,delete:deleteActivity};actions[button.dataset.activityAction]?.(button.dataset.id);};
 drawActivityList();setTab(uiPrefs.activitiesTab==='new'?'new':'list',false);
}
function drawActivityList(){
 const box=$('activityList');if(!box||!$('listPeriod'))return;
 const period=$('listPeriod').value,rows=schoolActivities().filter(a=>period==='all'||a.bimestre===period).slice().sort((a,b)=>String(b.data||'').localeCompare(String(a.data||''))||String(a.titulo).localeCompare(String(b.titulo),'pt-BR'));
 const buckets=new Map(['1ª Série','2ª Série','3ª Série'].map(name=>[name,[]]));
 for(const row of rows){const name=activitySeriesName(row.turma);if(!buckets.has(name))buckets.set(name,[]);buckets.get(name).push(row);}
 const card=a=>{const date=/^\d{4}-\d{2}-\d{2}$/.test(a.data||'')?a.data.split('-').reverse().join('/'):a.data||'Data não informada';return '<article class="activity-entry"><div class="activity-info"><h4>'+esc(a.titulo)+'</h4><div class="activity-meta"><span>Turma: '+esc(a.turma)+'</span><span>Disciplina: '+esc(a.disciplina)+'</span><span>'+esc(a.bimestre)+'º Bimestre</span><span>Data: '+esc(date)+'</span></div></div><div class="activity-actions">'+[['open','Abrir',''],['edit','Editar','alt'],['duplicate','Duplicar','alt'],['delete','Excluir','danger']].map(([action,label,kind])=>'<button type="button" class="'+kind+'" data-activity-action="'+action+'" data-id="'+esc(a.id)+'" aria-label="'+esc(label+' '+a.titulo+' — '+a.turma)+'">'+label+'</button>').join('')+'</div></article>';};
 $('activityCount').textContent=rows.length+' atividade(s) encontrada(s).';
 box.innerHTML=[...buckets].map(([name,entries],index)=>'<div class="activity-series" role="region" aria-labelledby="activitySeries'+index+'"><div class="activity-series-heading"><h3 id="activitySeries'+index+'">'+esc(name)+'</h3><span>'+entries.length+' atividade(s)</span></div>'+(entries.length?entries.map(card).join(''):'<p class="activity-empty">Nenhuma atividade cadastrada para este bimestre nesta série.</p>')+'</div>').join('');
}
