/* The popup performs a user-triggered, read-only scan. All student information stays out of the extension. */
'use strict';
const C=EduQRCore,$=id=>document.getElementById(id);
let workspace=null,schedules=[],plans=[],lastDraft='',draftPayload=null,currentRange=null,busy=false,batchCancelled=false,generalRunning=false,generalTimer=null;
const inScope=x=>x.year===workspace?.year&&(x.scope??null)===(workspace?.scope??null);
const weekdays=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
const methods=['Aula dialogada','Apresentação de trabalhos pelos estudantes','Atividades de Práticas Integradoras','Aula contextualizada','Aula de campo','Aula em laboratório didático','Aula em laboratório educacional de Ciências (Química, Física, Biologia e Matemática)','Aula em laboratório educacional de informática','Aula em laboratório técnico','Aula prática','Avaliação','Evento escolar','Momento comemorativo da turma','Outros','Participação em eventos','Visita técnica'];
const screenNames={classes:'Listagem de turmas','lesson-list':'Registros de aula','attendance-list':'Registros de frequência','annual-calendar':'Calendário anual','lesson-form':'Formulário de aula','attendance-form':'Formulário de frequência','class-detail':'Turma',other:'Portal'};
const make=(tag,text,cls)=>{let e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const alert=(msg,type='')=>{$('notice').textContent=msg;$('notice').className=type};
const empty=(el,msg)=>el.replaceChildren(make('div',msg,'empty'));
function initSelect(el,options,selected){
  el.replaceChildren();for(const [value,label] of options){const o=make('option',label);o.value=value;el.append(o)}if(options.some(([v])=>v===selected))el.value=selected;
}
function saveState(){return chrome.storage.session.set({eduqrWorkspace:workspace});}
function saveSchedules(){return chrome.storage.local.set({eduqrSchedules:schedules});}
function savePlans(){return chrome.storage.local.set({eduqrPlans:plans});}
function currentClasses(){return Object.entries(workspace?.classes||{}).sort((a,b)=>a[1].label.localeCompare(b[1].label,'pt-BR'))}
function setCounts(){const rows=currentClasses();$('classCount').textContent=rows.length;$('scanCount').textContent=workspace?.scans||0}
function renderDiag(){
  const d=workspace?.diagnostic||{};const el=$('diag');el.replaceChildren();
  for(const [key,label] of Object.entries({turmas:'Turmas',aulas:'Aulas',conteudos:'Conteúdos',frequencia:'Frequência',pendencias:'Calendário/pendências'})){
    const box=make('div',undefined,'diagnostic');box.append(make('span',undefined,'dot'+(d[key]?' ok':'')),make('span',label));el.append(box);
  }
}
function chip(text,status){return make('span',text,'chip '+(status||''))}
function renderClasses(){
  const entries=currentClasses(),el=$('classes');el.replaceChildren();
  if(!entries.length)empty(el,'Nenhuma turma consultada. Abra Diário > Visualizar Minhas Turmas.');
  for(const [id,c] of [...entries].sort((a,b)=>Number(b[0]===workspace?.lastClassId)-Number(a[0]===workspace?.lastClassId))){
    const item=make('article',undefined,'list-item');item.append(make('strong',c.label+(id===workspace?.lastClassId?' · última turma':'')),make('small',[c.subject,c.school,c.weekly?c.weekly+' aulas/semana':null].filter(Boolean).join(' · ')));
    const box=make('div',undefined,'chips');const a=C.ledgerInfo(c.attendance),l=C.ledgerInfo(c.lessons);
    box.append(chip(c.calendar&&Date.now()-c.calendar.checkedAt<C.TTL?('Calendário: '+Object.keys(c.calendar.days||{}).length+' datas / '+(c.calendar.periods||[]).length+' períodos'):'Calendário não verificado',c.calendar&&Date.now()-c.calendar.checkedAt<C.TTL?'registered':'unknown'),chip(a.complete?'Frequência completa':'Frequência: '+a.validCount+'/'+(a.total??'–'),a.complete?'registered':'unknown'),chip(l.complete?'Aulas completas':'Aulas: '+l.validCount+'/'+(l.total??'–'),l.complete?'registered':'unknown'));
    item.append(box);el.append(item);
  }
  for(const id of ['scheduleClass','draftClass','pendingClass']){
    const select=$(id),prev=select.value;initSelect(select,[['',id==='pendingClass'?'Todas as turmas':'Selecione uma turma'],...entries.map(([k,c])=>[k,c.label+' · '+c.subject+(c.school?' · '+c.school:'')])],prev);
  }
}
function renderSchedules(){
  const el=$('schedules');el.replaceChildren();const rows=schedules.filter(inScope);
  const entries=currentClasses(),expected=entries.reduce((sum,[,c])=>sum+(c.weekly||0),0);
  $('scheduleCoverage').textContent=rows.length+' tempos cadastrados'+(expected?' · '+expected+' aulas semanais informadas no SIAGE':'')+' · '+new Set(rows.map(r=>r.classId)).size+'/'+entries.length+' turmas com horário.';
  if(!rows.length)empty(el,'Nenhum horário cadastrado para o ano consultado.');
  for(const s of [...rows].sort((a,b)=>a.weekday-b.weekday||a.time.localeCompare(b.time))){
    const item=make('article',undefined,'list-item'),del=make('button','Excluir','remove');del.type='button';del.setAttribute('aria-label','Excluir horário '+s.label+' '+weekdays[s.weekday]+' '+C.timeLabel(s.time));del.onclick=async()=>{schedules=schedules.filter(x=>x.id!==s.id);await saveSchedules();renderSchedules();refreshPending();};item.append(del,make('strong',s.label),make('small',weekdays[s.weekday]+' · '+C.timeLabel(s.time)+' · '+s.subject));el.append(item);
  }
}
function renderPending(from,to){
  const el=$('pendingList');el.replaceChildren();
  const classId=$('pendingClass').value,mode=$('pendingMode').value;
  const rows=C.evaluate(workspace,schedules,from,to).filter(r=>!classId||r.classId===classId);
  $('frequencyDraft').hidden=true;
  const lessonMissing=new Set(rows.filter(x=>x.lesson==='pending').map(x=>x.classId+'|'+x.date)).size;
  $('missingLessons').textContent=lessonMissing;$('missingAttendance').textContent=rows.filter(x=>x.attendance==='pending').length;
  $('uncertain').textContent=rows.filter(C.needsReview).length;$('excluded').textContent=rows.filter(C.isExcluded).length;
  const visible=rows.filter(r=>mode==='all'||mode==='lessons'&&r.lesson==='pending'||mode==='attendance'&&r.attendance==='pending'||mode==='excluded'&&C.isExcluded(r)||mode==='issues'&&!C.isExcluded(r)&&(r.lesson!=='registered'||r.attendance!=='registered'));
  if(!rows.length)empty(el,'Nenhum horário encontrado no intervalo. Cadastre os horários e selecione um período do ano consultado.');
  else if(!visible.length)empty(el,'Nenhum item neste filtro. Confira os horários cadastrados e a cobertura da consulta.');
  for(const r of visible){
    const item=make('article',undefined,'list-item');item.append(make('strong',C.display(r.date)+' · '+r.label),make('small',r.subject+' · '+C.timeLabel(r.time)));
    const box=make('div',undefined,'chips');box.append(chip('Aula: '+(r.lesson==='registered'?'registrada no dia':C.statusLabel[r.lesson]),r.lesson),chip('Frequência: '+C.statusLabel[r.attendance],r.attendance));item.append(box);if(r.calendarReason&&r.calendarKind!=='regular')item.append(make('small',r.calendarReason,'calendar-reason'));
    if(r.lesson==='pending'){
      const b=make('button','Preparar aula','secondary full');b.onclick=()=>{showPanel('draft');loadPlan(r.classId,r.date);};item.append(b);
    }
    if(r.attendance==='pending'){
      const b=make('button','Preparar conferência de frequência','secondary full');
      b.onclick=()=>{$('frequencyText').textContent=['Turma: '+r.label,'Disciplina: '+r.subject,'Data: '+C.display(r.date),'Tempo: '+C.timeLabel(r.time),'Conferir a lista oficial e marcar as faltas reais. Presença de todos somente se confirmada. Nenhum registro enviado.'].join('\n');$('frequencyDraft').hidden=false;$('frequencyDraft').scrollIntoView?.({block:'nearest'});};item.append(b);
    }
    el.append(item);
  }
}
function refreshPending(){if(currentRange)renderPending(...currentRange)}
function loadPlan(classId,date){
  $('draftClass').value=classId;$('draftDate').value=date;$('draftResult').hidden=true;lastDraft='';draftPayload=null;
  const p=plans.find(x=>x.classId===classId&&x.date===date&&inScope(x));
  if(p){$('period').value=p.period;$('mode').value=p.mode;$('content').value=p.content;$('method').value=p.method;$('observations').value=p.observations;}
  else{$('content').value='';$('observations').value='';$('mode').value='Aula';$('method').value='Aula dialogada';}
  checkDraft();
}
function renderPlans(){
  const el=$('plans');el.replaceChildren();
  const list=plans.filter(inScope).sort((a,b)=>a.date.localeCompare(b.date)||a.label.localeCompare(b.label));
  if(!list.length)empty(el,'Nenhuma aula planejada para este ano. É possível planejar datas futuras sem registrar no SIAGE.');
  for(const p of list){
    const item=make('article',undefined,'list-item'),del=make('button','Excluir','remove');del.onclick=async()=>{plans=plans.filter(x=>x.id!==p.id);await savePlans();renderPlans()};item.append(del,make('strong',C.display(p.date)+' · '+p.label),make('small',p.content.slice(0,110)+(p.content.length>110?'…':'')));
    const open=make('button','Abrir planejamento','secondary full');open.onclick=()=>{loadPlan(p.classId,p.date);$('draftClass').focus();};item.append(open);el.append(item);
  }
}
function renderAll(){setCounts();renderDiag();renderClasses();renderSchedules();renderPlans();refreshPending();checkDraft();}
function showPanel(id){for(const el of document.querySelectorAll('.panel'))el.hidden=el.id!==id;for(const b of document.querySelectorAll('.tab')){const active=b.dataset.panel===id;b.classList.toggle('active',active);b.setAttribute('aria-selected',active)}}
function checkDraft(){
  const c=workspace?.classes?.[$('draftClass').value],date=$('draftDate').value;const box=$('duplicate');box.hidden=true;
  if(!c||!C.validISO(date))return false;
  const autoPeriod=C.periodFor(c,date);if(autoPeriod)$('period').value=String(autoPeriod);
  const cal=c.calendar&&Date.now()-c.calendar.checkedAt<C.TTL?c.calendar.days[date]:null,day=C.calendarDay(c,date,workspace.year);
  const ledger=C.ledgerInfo(c.lessons);
  if(cal==='registered'||(!ledger.stale&&ledger.rows.some(r=>r.date===date))){box.textContent='Já existe registro de aula nesta data. Revise o SIAGE para evitar duplicidade.';box.hidden=false;return true;}
  if(day.type!=='regular'){box.textContent=day.reason+'. Confira o calendário oficial antes do lançamento.';box.hidden=false;}
  return false;
}
function setBusy(value){
  busy=value;for(const id of ['scan','scanAll','scanGeneral','open','reset','prefill','pairStart'])$(id).disabled=value;
}
async function activeSIAGE(){
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  return tab?.url&&new URL(tab.url).origin==='https://professor.see.pb.gov.br'?tab:null;
}
async function readPage(tabId){
  const [res]=await chrome.scripting.executeScript({target:{tabId},files:['scanner.js']});
  return res?.result||null;
}
async function persistScan(scan,options={}){
  if(scan.login){
    await chrome.storage.session.remove('eduqrPair');
    await chrome.storage.session.set({eduqrWorkspace:null,siageDiagnostic:{login:true,checkedAt:Date.now(),startedAt:Date.now(),scans:1}});
    workspace=null;renderAll();return null;
  }
  const merged=C.merge(workspace,scan,Date.now(),options);workspace=merged.ws;await saveState();
  const now=Date.now(),{siageDiagnostic:old}=await chrome.storage.session.get('siageDiagnostic');
  const previous=old&&!old.login&&old.year===scan.year&&(old.scope??null)===(scan.scope??null)&&now-old.startedAt<300000&&now-old.startedAt>=0?old:null;
  const diagnostic={startedAt:previous?.startedAt||now,checkedAt:now,year:scan.year,scope:scan.scope??null,scans:(previous?.scans||0)+1};
  for(const k of ['login','logout','turmas','aulas','conteudos','frequencia','pendencias'])diagnostic[k]=!!(scan.diagnostic?.[k]||previous?.[k]);
  await chrome.storage.session.set({siageDiagnostic:diagnostic});renderAll();
  return merged;
}
async function scan(){
  if(busy)return;setBusy(true);$('batchProgress').hidden=true;alert('Verificando a estrutura da página…');
  try{
    const tab=await activeSIAGE();
    if(!tab){alert('Abra o SIAGE oficial e tente novamente.','error');return;}
    const scan=await readPage(tab.id);if(!scan){alert('A página não pôde ser identificada.','error');return;}
    if(scan.login){await persistScan(scan);alert('Faça login no SIAGE pelo navegador; a extensão não lê credenciais.');return;}
    if(!scan.year){alert('Selecione o ano letivo e a matrícula no portal.','error');return;}
    const merged=await persistScan(scan);
    const screen=screenNames[scan.screen]||'Portal';
    const l=scan.attendanceList||scan.lessonList;
    const suffix=l?.filtered?' · filtros ativos (não comprova ausência)':l&&l.page===null?' · paginação não identificada':l&&l.page?' · página '+l.page:'';
    const c=merged.classId&&workspace.classes[merged.classId];
    const fmt=l?.dateOrder==='conflict'?' · formatos conflitantes; confira':l&&(l.rows||[]).length&&!workspace.dateOrders?.[scan.lessonList?'lessons':'attendance']?' · formato de data ainda não confirmado':scan.calendar?.dateOrder==='DMY'?' · datas DD/MM/AAAA':scan.calendar?.dateOrder==='MDY'?' · datas MM/DD/AAAA':'';
    if(['lesson-list','attendance-list','annual-calendar'].includes(scan.screen)&&!c){alert('Tela reconhecida, mas a turma não foi vinculada. Verifique a listagem e tente novamente.','error');return;}
    alert(screen+' verificado · '+scan.year+suffix+(c?' · '+c.label:'')+fmt,l?.dateOrder==='conflict'?'error':'success');
  }catch(e){alert('Não foi possível verificar. Confira o portal, carregue a página e tente novamente.','error');console.warn('SIAGE Pro Max: leitura não concluída',e?.name||'Error');}
  finally{setBusy(false);}
}
function showBatchProgress(p){
  $('batchProgress').hidden=false;$('stopBatch').hidden=false;
  $('batchTitle').textContent=p.phase==='rewind'?'Retornando à primeira página':'Consultando páginas';
  $('batchCount').textContent=p.records+'/'+p.total;
  $('batchBar').value=p.total?Math.round(100*p.records/p.total):0;
  $('batchDetail').textContent=p.phase==='rewind'?'Página atual '+p.page+' · aguarde.':'Página '+p.page+' de '+p.pageCount+' · '+p.records+' registros lidos. Mantenha a extensão aberta.';
}
async function scanAll(){
  if(busy)return;
  setBusy(true);batchCancelled=false;$('batchProgress').hidden=false;$('stopBatch').hidden=false;$('stopBatch').disabled=false;
  $('batchTitle').textContent='Preparando consulta';$('batchCount').textContent='';$('batchBar').value=0;$('batchDetail').textContent='Mantenha a extensão aberta. A consulta não grava registros.';
  alert('Consulta automática em andamento…');
  try{
    const tab=await activeSIAGE();if(!tab){alert('Abra o portal oficial do SIAGE.','error');$('batchTitle').textContent='Consulta não iniciada';return;}
    let lastScreen=null,lastClassId=null;
    const result=await EduQRBatch.collectAllPages({
      read:()=>readPage(tab.id),
      navigate:async request=>{
        const [res]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:paginateSiage,args:[request]});
        return res?.result;
      },
      consume:async (scan,options)=>{
        const merged=await persistScan(scan,{freshCoverage:options.first});lastScreen=scan.screen;lastClassId=merged?.classId;
      },
      progress:showBatchProgress,isCancelled:()=>batchCancelled
    });
    const kind=lastScreen==='lesson-list'?'lessons':lastScreen==='attendance-list'?'attendance':null;
    const ledger=kind&&lastClassId?C.ledgerInfo(workspace?.classes?.[lastClassId]?.[kind]):null;
    const validated=result.ok&&(!kind||ledger?.complete);
    $('batchTitle').textContent=validated?'Consulta concluída':result.ok?'Datas a conferir':'Consulta incompleta';
    $('batchCount').textContent=result.records+'/'+(result.total??'–');
    $('batchBar').value=result.total?Math.round(100*result.records/result.total):(validated?100:0);
    $('batchDetail').textContent=result.reason+(result.ok&&kind&&!ledger?.complete?' Há registros sem datas ou tempos confirmados; não serão usados para afirmar ausência.':'');
    if(result.ok&&kind&&!ledger?.complete)alert('As páginas foram percorridas, mas ainda há datas ou tempos a conferir.','error');
    else alert(result.reason,validated?'success':'error');
  }catch(e){
    $('batchTitle').textContent='Consulta incompleta';$('batchDetail').textContent='A página deixou de responder. Os registros já verificados continuam disponíveis.';
    alert('A consulta automática foi interrompida. Confira a página aberta.','error');
  }finally{setBusy(false);$('stopBatch').hidden=true;}
}
function renderGeneral(job){
  if(!job)return;
  const running=job.status==='running';
  if(running!==generalRunning){generalRunning=running;setBusy(running);}
  $('generalProgress').hidden=false;
  $('generalTitle').textContent=({running:'Consulta geral em andamento',complete:'Consulta geral concluída',review:'Consulta concluída com ressalvas',incomplete:'Consulta geral incompleta',cancelled:'Consulta geral interrompida'})[job.status]||'Consulta geral';
  const visited=job.visited??job.completed??0;
  $('generalCount').textContent=visited+'/'+(job.classTotal??'–')+' turmas';
  $('generalBar').value=job.classTotal?Math.round(visited*100/job.classTotal):0;
  $('generalCoverage').textContent=(job.completed||0)+' completas · '+(job.review||0)+' a revisar';
  $('generalDetail').textContent=job.message+(running?' · Pode fechar a extensão, mas mantenha esta aba do SIAGE sem navegação manual.':'');
  const rows=job.rows||[];
  $('generalLessons').textContent=rows.reduce((n,r)=>n+(r.lessons?.records||0),0);
  $('generalAttendance').textContent=rows.reduce((n,r)=>n+(r.attendance?.records||0),0);
  $('generalCalendars').textContent=rows.filter(r=>r.calendar?.complete).length;
  $('generalDetails').hidden=!rows.length;
  $('stopGeneral').hidden=!running;
  if(!running)$('stopGeneral').disabled=false;
  $('generalPending').hidden=running||!rows.some(r=>r.status==='complete');
  $('generalRows').replaceChildren();
  for(const r of rows){
    const item=make('article',undefined,'list-item');item.append(make('strong',r.label),make('small',r.subject+' · '+r.school));
    const box=make('div',undefined,'chips');
    box.append(chip({waiting:'Aguardando',running:'Consultando',complete:'Concluída',review:'A revisar',incomplete:'Incompleta'}[r.status]||'A conferir',r.status==='complete'?'registered':'unknown'));
    for(const [kind,label] of [['lessons','Aulas'],['attendance','Frequência']]){
      const d=r[kind];if(d)box.append(chip(label+': '+(d.records!==undefined?d.records+'/'+(d.total??'–')+' validados':'página '+(d.page??'–')),d.complete?'registered':'unknown'));
    }
    if(r.calendar)box.append(chip('Calendário: '+r.calendar.dates+' datas',r.calendar.complete?'registered':'unknown'));
    item.append(box);
    for(const [kind,label] of [['lessons','Aulas'],['attendance','Frequência']]){
      const d=r[kind];if(!d||d.complete||d.records===undefined)continue;
      item.append(make('small',label+': '+(d.read??0)+' lidos · '+(d.invalidDates||0)+' datas e '+(d.invalidTimes||0)+' tempos a revisar.','review-info'));
      if(d.issues?.length){
        const details=make('details',undefined,'review-issues');details.append(make('summary','Localizar registros a revisar'));
        for(const issue of d.issues)details.append(make('div','Pág. '+issue.page+', linha '+issue.line+' · '+issue.reason+(issue.date?' · '+issue.date:'')+(issue.time?' · '+issue.time:''),'review-line'));
        item.append(details);
      }
    }
    $('generalRows').append(item);
  }
  if(!running)alert(job.message,job.status==='complete'?'success':job.status==='review'?'warning':'error');
}
async function pollGeneral(){
  clearTimeout(generalTimer);
  try{
    const {job}=await chrome.runtime.sendMessage({type:'EDUQR_GENERAL_STATUS'})||{};
    if(job){
      if(generalRunning||job.status==='running'){
        const {eduqrWorkspace:w}=await chrome.storage.session.get('eduqrWorkspace');
        workspace=w;renderAll();
      }
      renderGeneral(job);
    }
  }catch{
    if(generalRunning){$('generalDetail').textContent='Não foi possível recuperar o andamento. Reabra a extensão para conferir.';}
  }
  if(generalRunning)generalTimer=setTimeout(pollGeneral,1100);
}
async function startGeneral(){
  if(busy)return;setBusy(true);
  try{
    const tab=await activeSIAGE();
    if(!tab||new URL(tab.url).pathname!=='/diario/minhas-turmas/listagem-turmas'){
      alert('Abra Diário > Visualizar Minhas Turmas, sem filtros, para iniciar.','error');return;
    }
    $('batchProgress').hidden=true;$('stopGeneral').disabled=false;
    const r=await chrome.runtime.sendMessage({type:'EDUQR_GENERAL_START',tabId:tab.id});
    if(!r?.ok){alert(r?.reason||'Não foi possível iniciar a consulta.','error');return;}
    renderGeneral(r.job);await pollGeneral();
  }catch{alert('Não foi possível iniciar a consulta geral. Recarregue a extensão.','error');}
  finally{if(!generalRunning)setBusy(false);}
}
async function init(){
  [{eduqrWorkspace:workspace},{eduqrSchedules:schedules=[],eduqrPlans:plans=[]}]=await Promise.all([chrome.storage.session.get('eduqrWorkspace'),chrome.storage.local.get(['eduqrSchedules','eduqrPlans'])]);
  if(!Array.isArray(schedules))schedules=[];if(!Array.isArray(plans))plans=[];
  if(workspace&&workspace.schema!==2){
    await chrome.storage.session.remove(['eduqrWorkspace','siageDiagnostic']);
    workspace=null;alert('Atualização de datas: refaça a consulta. Horários e planejamentos foram preservados.');
  }
  initSelect($('time'),[...Array.from({length:9},(_,i)=>[String(i+1),(i+1)+'º Tempo']),['contraturno','Contraturno']],'1');initSelect($('method'),methods.map(m=>[m,m]),'Aula dialogada');
  const today=C.today();$('draftDate').value=today;$('end').value=today;const from=new Date(today+'T12:00:00Z');from.setUTCDate(from.getUTCDate()-6);$('start').value=from.toISOString().slice(0,10);
  if(workspace?.lastScan)alert('Última consulta: '+new Date(workspace.lastScan).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+' · '+workspace.year);
  renderAll();
  if(chrome.runtime?.sendMessage){await pollGeneral();await pairStatus();}
}
async function pairStatus(){
  try{const r=await chrome.runtime.sendMessage({type:'EDUQR_PAIR_STATUS'});$('pairStatus').textContent=r?.active?'Conexão autorizada temporariamente.':'Nenhuma autorização ativa.';}catch{$('pairStatus').textContent='Conexão temporária indisponível.';}
}
$('pairStart').onclick=async()=>{
  try{const r=await chrome.runtime.sendMessage({type:'EDUQR_PAIR_START'});if(!r?.ok){$('pairStatus').textContent=r?.reason||'Não foi possível conectar.';return;}
    $('pairCode').value=r.extensionId+':'+r.code;$('pairResult').hidden=false;$('pairStatus').textContent='Autorização para '+r.year+' válida até '+new Date(r.expiresAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'. Cole o código na aba SIAGE do EduQR.';
  }catch{$('pairStatus').textContent='Não foi possível gerar o código.';}
};
$('pairStop').onclick=async()=>{try{await chrome.runtime.sendMessage({type:'EDUQR_PAIR_STOP'});$('pairCode').value='';$('pairResult').hidden=true;await pairStatus();}catch{$('pairStatus').textContent='Não foi possível revogar. A autorização expira automaticamente.';}};
$('pairCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('pairCode').value);$('pairStatus').textContent='Código copiado. Cole na aba SIAGE do EduQR.';}catch{$('pairCode').select();$('pairStatus').textContent='Selecione e copie o código.';}};
$('openEduQR').onclick=()=>chrome.tabs.create({url:'https://eduqr-escolar.github.io/'});
for(const id of ['pendingClass','pendingMode'])$(id).onchange=refreshPending;
$('frequencyCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('frequencyText').textContent);alert('Checklist copiado. Confira no SIAGE.','success');}catch{alert('Selecione o texto para copiar.','error');}};

document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>showPanel(b.dataset.panel)));
$('scan').onclick=scan;
$('scanAll').onclick=scanAll;
$('scanGeneral').onclick=startGeneral;
$('stopGeneral').onclick=async()=>{ $('stopGeneral').disabled=true; await chrome.runtime.sendMessage({type:'EDUQR_GENERAL_STOP'}).catch(()=>{}); };
$('generalPending').onclick=()=>{showPanel('pending');currentRange=[$('start').value,$('end').value];refreshPending();if(!schedules.some(inScope))alert('Cadastre os horários das turmas antes de verificar pendências.');};
$('stopBatch').onclick=()=>{batchCancelled=true;$('stopBatch').disabled=true;$('batchDetail').textContent='Interrompendo após a verificação atual…';};
$('open').onclick=()=>chrome.tabs.create({url:'https://professor.see.pb.gov.br/auth'});
$('reset').onclick=async()=>{await chrome.storage.session.remove(['eduqrWorkspace','siageDiagnostic','eduqrGeneralJob','eduqrPair']);$('generalProgress').hidden=true;workspace=null;currentRange=null;renderAll();empty($('pendingList'),'Verifique uma turma novamente.');$('missingLessons').textContent=$('missingAttendance').textContent=$('uncertain').textContent=$('excluded').textContent='0';alert('Consulta reiniciada. Seus horários permanecem neste navegador.');};
$('scheduleForm').onsubmit=async e=>{
  e.preventDefault();const classId=$('scheduleClass').value,c=workspace?.classes?.[classId],weekday=Number($('weekday').value),time=$('time').value;
  if(!c)return;
  if(time!=='contraturno'&&schedules.some(s=>inScope(s)&&s.classId!==classId&&s.weekday===weekday&&s.time===time&&C.norm(workspace.classes[s.classId]?.school)===C.norm(c.school))){alert('Já existe outra turma neste mesmo tempo e escola.','error');return;}
  if(schedules.some(s=>inScope(s)&&s.classId===classId&&s.weekday===weekday&&s.time===time)){alert('Este horário já está cadastrado.','error');return;}
  schedules.push({id:crypto.randomUUID(),year:workspace.year,scope:workspace.scope??null,classId,label:c.label,subject:c.subject,weekday,time});await saveSchedules();renderSchedules();refreshPending();alert('Horário cadastrado localmente.','success');
};
$('rangeForm').onsubmit=e=>{e.preventDefault();const a=$('start').value,b=$('end').value;if(!C.validISO(a)||!C.validISO(b)||a>b){alert('Confira as datas do intervalo.','error');return;}if(C.dateRange(a,b).length>=367){alert('Selecione até um ano de consulta.','error');return;}currentRange=[a,b];renderPending(a,b);};
for(const id of ['draftClass','draftDate'])$(id).addEventListener('change',()=>{loadPlan($('draftClass').value,$('draftDate').value)});
$('draftForm').addEventListener('input',()=>{$('draftResult').hidden=true;lastDraft='';draftPayload=null;});
$('draftForm').onsubmit=e=>{
  e.preventDefault();const c=workspace?.classes?.[$('draftClass').value],date=$('draftDate').value;
  if(!c||!C.validISO(date)||date.slice(0,4)!==String(workspace.year)||date>C.today()||!$('content').value.trim()){alert('Confira a turma, o conteúdo e a data do ano letivo (não futura).','error');return;}
  if(checkDraft()){alert('Rascunho bloqueado: foi encontrado um registro nesta data.','error');return;}
  lastDraft=['Turma: '+c.label,'Disciplina: '+c.subject,'Data: '+C.display(date),'Período: '+$('period').selectedOptions[0].textContent,'Modo de aula: '+$('mode').value,'Tipo de aula: Avulso','Objetos de conhecimento: '+$('content').value.trim(),'Metodologia: '+$('method').value,'Observações: '+($('observations').value.trim()||'—')].join('\n');
  draftPayload={year:workspace.year,classId:$('draftClass').value,routeId:c.routeId,displayDate:C.display(date),date,periodLabel:$('period').selectedOptions[0].textContent,mode:$('mode').value,content:$('content').value.trim(),method:$('method').value,observations:$('observations').value.trim()};
  $('draftText').textContent=lastDraft;$('draftResult').hidden=false;alert('Rascunho local pronto para revisão. Nenhum dado foi enviado.','success');
};
$('savePlan').onclick=async()=>{
  if(!$('draftForm').reportValidity())return;
  const classId=$('draftClass').value,c=workspace?.classes?.[classId],date=$('draftDate').value;
  if(!c||!C.validISO(date)||date.slice(0,4)!==String(workspace.year)||!$('content').value.trim()){alert('Confira a turma, a data do ano letivo e o conteúdo.','error');return;}
  checkDraft();
  const old=plans.find(p=>inScope(p)&&p.classId===classId&&p.date===date);
  const p={id:old?.id||crypto.randomUUID(),year:workspace.year,scope:workspace.scope??null,classId,label:c.label,date,period:$('period').value,mode:$('mode').value,content:$('content').value.trim(),method:$('method').value,observations:$('observations').value.trim()};
  plans=plans.filter(x=>x.id!==p.id);plans.push(p);await savePlans();renderPlans();alert('Planejamento salvo somente neste navegador.','success');
};
$('prefill').onclick=async()=>{
  if(busy)return;
  if(!draftPayload?.routeId){alert('Consulte primeiro a turma no SIAGE para vinculá-la ao formulário.','error');return;}
  // Recheck duplicates immediately before preparing the official draft.
  if(checkDraft()){alert('Já existe registro de aula nessa data.','error');return;}
  const payload={...draftPayload};$('prefill').disabled=true;
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br'){alert('Abra o novo registro no SIAGE.','error');return;}
    const [result]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:prepareLessonDraft,args:[payload]});
    const r=result?.result;alert(r?.reason||'Não foi possível preparar o formulário.',r?.ok?'success':'error');
  }catch{alert('Preenchimento não concluído; copie o rascunho e confira manualmente.','error');}
  finally{$('prefill').disabled=false;}
};
$('copy').onclick=async()=>{if(!lastDraft)return;try{await navigator.clipboard.writeText(lastDraft);alert('Rascunho copiado. Revise antes de registrar.','success');}catch{alert('Não foi possível copiar. Selecione e copie o texto do rascunho.','error');}};
init().catch(()=>alert('Não foi possível carregar o armazenamento local.','error'));

$('openPlanner').onclick=async()=>{const tab=await activeSIAGE();if(!tab){alert('Abra o SIAGE e clique novamente no ícone da extensão.','error');document.querySelector('details').open=true;return;}await chrome.tabs.create({url:chrome.runtime.getURL('simple.html')+'?siageTab='+tab.id});};

for(const [id,path] of [['openAttendance','attendance.html'],['openGrades','grades.html']]){
 $(id).onclick=async()=>{const tab=await activeSIAGE();await chrome.tabs.create({url:chrome.runtime.getURL(path)+(tab?'?siageTab='+tab.id:'')});};
}
