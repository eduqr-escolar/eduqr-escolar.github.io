'use strict';
const C=EduQRCore,I=EduQRLessonImport,R=EduQRSheetLink,$=id=>document.getElementById(id);
const sourceTab=Number(new URL(location.href).searchParams.get('siageTab'));
let ws=null,documents=[],sheets=[],selected=null,busy=false,running=false,timer=null,pendingSource=null;
const note=text=>$('notice').textContent=text;
const inScope=d=>d.year===ws?.year&&d.scope===ws?.scope;
const documentFor=()=>documents.find(d=>inScope(d)&&d.classId===$('class').value);
const currentSheet=()=>/^\d+$/.test($('sheet').value)?sheets[Number($('sheet').value)]:null;
const button=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.type='button';b.onclick=fn;return b;};
function lock(value){busy=value;for(const id of ['consult','read','pages','file','class','sheet','associate','fill','copy','export','sheetLink','importLink','refreshLink'])$(id).disabled=value||id==='associate'&&!currentSheet()||id==='sheet'&&!sheets.length||id==='refreshLink'&&documentFor()?.source?.kind!=='google';$('stop').disabled=!running;}
async function load(){({eduqrWorkspace:ws}=await chrome.storage.session.get('eduqrWorkspace'));const {eduqrLessonImports:saved=[]}=await chrome.storage.local.get('eduqrLessonImports');documents=Array.isArray(saved)?saved:[];}
function classes(){
 const old=$('class').value;$('class').replaceChildren();
 for(const [id,label] of [['','Selecione a turma e a disciplina'],...Object.entries(ws?.classes||{}).map(([id,c])=>[id,c.label+' · '+c.subject+' · '+c.school])]){const o=document.createElement('option');o.value=id;o.textContent=label;$('class').append(o);}
 if(ws?.classes?.[old])$('class').value=old;
}
function render(){
 selected=null;$('review').hidden=true;$('confirmed').checked=false;$('rows').replaceChildren();
 sourceInfo();incoming();
 const doc=documentFor();if(!doc){$('summary').textContent='Escolha uma turma e importe a aba correspondente.';return;}
 let ready=0,registered=0;
 for(const row of doc.rows){
  const state=I.assess(row,ws,doc.classId),tr=document.createElement('tr');if(state.code==='ready')ready++;if(state.code==='registered')registered++;
  for(const value of [row.date?C.display(row.date):'Data inválida',row.quantity??'—',row.content||'Conteúdo vazio',state.label]){const td=document.createElement('td');td.textContent=value;tr.append(td);}
  const action=document.createElement('td');if(state.code==='ready')action.append(button('Revisar',()=>review(doc,row)));tr.append(action);$('rows').append(tr);
 }
 $('summary').textContent=doc.sheet+' · '+ws.year+' · '+doc.rows.length+' datas · '+ready+' prontas para revisão · '+registered+' já registradas no SIAGE.';
}
function review(doc,row){
 const state=I.assess(row,ws,doc.classId);if(state.code!=='ready'){note(state.label);render();return;}
 selected={doc,row};$('confirmed').checked=false;$('review').hidden=false;
 const c=ws.classes[doc.classId];$('preview').textContent=['Turma: '+c.label,'Disciplina: '+c.subject,'Escola: '+c.school,'Data: '+C.display(row.date),'Quantidade de aulas: '+row.quantity,'Período: '+state.period+'º Período','Modo de aula: '+row.mode,'Tipo: '+row.type,'Objetos de conhecimento: '+row.content,'Metodologia: '+row.method,'Observações: '+row.observations].join('\n');
 $('review').scrollIntoView?.({block:'start',behavior:'smooth'});
}
async function source(){
 if(!Number.isInteger(sourceTab)||sourceTab<=0)throw Error('Abra esta tela pelo botão da extensão com o SIAGE ativo.');
 const tab=await chrome.tabs.get(sourceTab);if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br')throw Error('A aba original do SIAGE foi fechada ou alterada. Abra novamente pela extensão.');return tab;
}
async function readTab(){const tab=await source();const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},files:['scanner.js']});if(!r?.result||r.result.login||!r.result.year||!r.result.scope)throw Error('Entre no SIAGE e selecione o ano letivo. A extensão não solicita credenciais.');return r.result;}
async function consume(scan,options={}){ws=C.merge(ws,scan,Date.now(),options).ws;await chrome.storage.session.set({eduqrWorkspace:ws});}
async function persist(){await chrome.storage.local.set({eduqrLessonImports:documents});}
function sourceInfo(){
 const doc=documentFor();
 $('refreshLink').disabled=busy||doc?.source?.kind!=='google';
 if(doc?.source?.kind==='google'){
  if(!pendingSource)$('sheetLink').value=doc.source.url;
  $('onlineInfo').textContent='Link salvo para esta turma. Última importação: '+new Date(doc.source.fetchedAt).toLocaleString('pt-BR')+'. Clique em Atualizar para buscar alterações e confira antes de substituir.';
 }else $('onlineInfo').textContent='A primeira leitura pede permissão do Chrome para acessar o Google Planilhas e o serviço de download do Google. Não solicita senha e não altera a planilha. Se exigir login, use Excel ou CSV.';
}
function incoming(){
 const sheet=currentSheet(),doc=documentFor();$('incomingRows').replaceChildren();$('importCheck').hidden=!sheet;
 if(!sheet)return;
 const diff=R.difference(doc?.rows||[],sheet.rows);
 $('incomingSummary').textContent=sheet.name+' · '+sheet.rows.length+' datas · '+diff.added+' novas · '+diff.changed+' alteradas · '+diff.removed+' removidas. O planejamento salvo só muda após clicar em Usar esta aba e confirmar.';
 for(const row of sheet.rows){const tr=document.createElement('tr');for(const text of [row.date?C.display(row.date):'Data inválida',row.quantity??'—',row.content||'Conteúdo vazio',row.errors.join(' · ')||'Dados importados; ainda depende da conferência no SIAGE']){const td=document.createElement('td');td.textContent=text;tr.append(td);}$('incomingRows').append(tr);}
}
function showSheets(next,source,preferred=''){
 sheets=next;pendingSource=source;selected=null;$('review').hidden=true;$('confirmed').checked=false;$('sheet').replaceChildren();
 for(let i=0;i<sheets.length;i++){const o=document.createElement('option');o.value=String(i);o.textContent=sheets[i].name+' · '+sheets[i].rows.length+' datas';$('sheet').append(o);}
 const index=sheets.findIndex(s=>s.name===preferred);if(index>=0)$('sheet').value=String(index);
 incoming();$('importCheck').open=true;
 if(preferred&&index<0){$('sheet').value='';$('incomingRows').replaceChildren();$('incomingSummary').textContent='A aba anteriormente associada não foi encontrada. Escolha a aba correta antes de atualizar.';}
}
async function online(raw,preferred=''){
 if(busy)return;
 let source;try{source=R.parse(raw);}catch(e){note(e.message);return;}
 lock(true);sheets=[];pendingSource=null;$('sheet').replaceChildren();incoming();
 try{
  if(!chrome.permissions?.request)throw Error('Recarregue a extensão atualizada no Chrome para habilitar a leitura pelo link.');
  // First asynchronous call stays inside the user's button gesture.
  const allowed=await chrome.permissions.request({origins:R.ORIGINS});
  if(!allowed)throw Error('Leitura pelo link não autorizada. Seus dados foram preservados; Excel e CSV continuam disponíveis.');
  note('Buscando a planilha no Google… O planejamento salvo será preservado até sua confirmação.');
  const result=await R.download(source);showSheets(result.sheets,result.source,preferred);$('sheetLink').value=result.source.url;
  note(result.sheets.length+' aba(s) recebida(s). Escolha a aba e confira a prévia antes de usar nesta turma.');
 }catch(e){note(e.message+' O planejamento anterior não foi alterado.');}finally{lock(false);}
}
$('importLink').onclick=()=>online($('sheetLink').value);
$('refreshLink').onclick=()=>{const doc=documentFor();if(doc?.source?.kind==='google')return online(doc.source.url,doc.sheet);};
$('file').onchange=async()=>{
 if(busy)return;lock(true);try{const next=await I.read($('file').files[0]);showSheets(next,null);note(sheets.length+' aba(s) de aulas encontrada(s). Escolha a aba e a turma do SIAGE.');}
 catch(e){sheets=[];pendingSource=null;$('sheet').replaceChildren();incoming();note('Importação não concluída: '+e.message);}finally{lock(false);}
};
$('associate').onclick=async()=>{
 if(busy)return;lock(true);try{
  const sheet=currentSheet(),classId=$('class').value,c=ws?.classes?.[classId];
  if(!sheet||!c||!ws.scope)throw Error('Escolha uma aba e uma turma consultada no SIAGE.');
  if(!sheet.rows.length)throw Error('Esta aba não tem datas calculadas. Configure e salve a planilha antes de importar.');
  const old=documentFor();
  const {eduqrLessonImports:latest=[]}=await chrome.storage.local.get('eduqrLessonImports');
  const previous=Array.isArray(latest)?latest:[],existing=previous.find(d=>d.year===ws.year&&d.scope===ws.scope&&d.classId===classId);
  if(existing?.id!==old?.id)throw Error('Outra janela alterou o planejamento. Reabra a turma para conferir antes de substituir.');
  const {eduqrWorkspace:live}=await chrome.storage.session.get('eduqrWorkspace');if(live?.year!==ws.year||live?.scope!==ws.scope)throw Error('A conta ou o ano mudou. Consulte as turmas novamente antes de importar.');
  if(old&&!confirm('Substituir apenas o planejamento importado desta turma? Confira as alterações na prévia. Os registros oficiais e outros planejamentos serão preservados.'))return;
  const preparedByDate=R.progress(existing?.rows,existing?.preparedByDate);
  const doc={id:crypto.randomUUID(),year:ws.year,scope:ws.scope,classId,label:c.label,subject:c.subject,school:c.school,sheet:sheet.name,rows:R.mergeRows(existing?.rows,sheet.rows,preparedByDate),preparedByDate,...(pendingSource?{source:{...pendingSource}}:{})};
  documents=[...previous.filter(d=>!(d.year===doc.year&&d.scope===doc.scope&&d.classId===classId)),doc];await persist();pendingSource=null;render();note('Planejamento importado. AULAS representa a quantidade no dia. Linhas incompletas ficam sinalizadas.');
 }catch(e){note(e.message);}finally{lock(false);}
};
$('class').onchange=render;$('sheet').onchange=()=>{selected=null;$('review').hidden=true;incoming();lock(busy);};
$('read').onclick=async()=>{if(busy)return;lock(true);try{const s=await readTab();await load();await consume(s);classes();render();note('Página atual consultada. Abra o calendário anual para conferir os períodos ou consulte todas as páginas de aulas.');}catch(e){note(e.message);}finally{lock(false);}};
$('pages').onclick=async()=>{
 if(busy)return;lock(true);try{
  const first=await readTab();if(first.screen!=='lesson-list')throw Error('Abra a listagem de registros de aula da turma no SIAGE.');
  const read=async()=>{const s=await readTab();if(s.year!==first.year||s.scope!==first.scope||s.context?.id!==first.context?.id||s.screen!=='lesson-list')throw Error('A turma, o ano ou a conta mudou durante a consulta.');return s;};
  await load();const result=await EduQRBatch.collectAllPages({read,navigate:async request=>{const [r]=await chrome.scripting.executeScript({target:{tabId:sourceTab},func:paginateSiage,args:[request]});return r?.result;},consume:(s,o)=>consume(s,{freshCoverage:o.first}),progress:p=>note('Consultando aulas · página '+p.page+' · '+p.records+' registros'),isCancelled:()=>false});
  classes();render();note(result.reason+' Confira a situação das datas importadas.');
 }catch(e){note(e.message);}finally{lock(false);}
};
async function poll(){
 clearTimeout(timer);try{
  const r=await chrome.runtime.sendMessage({type:'EDUQR_GENERAL_STATUS'}),job=r?.job;
  if(job){running=job.status==='running';$('progress').textContent=(job.visited||0)+'/'+(job.classTotal??'—')+' turmas · '+job.message;}
  if(running){lock(true);timer=setTimeout(poll,1200);}else{await load();classes();render();lock(false);}
 }catch(e){running=false;lock(false);note('Não foi possível recuperar a consulta. Reabra esta tela para conferir.');}
}
$('consult').onclick=async()=>{if(busy)return;lock(true);try{const tab=await source();if(new URL(tab.url).pathname!=='/diario/minhas-turmas/listagem-turmas')throw Error('Abra a listagem de turmas, sem filtros, no SIAGE.');const r=await chrome.runtime.sendMessage({type:'EDUQR_GENERAL_START',tabId:tab.id,lessonsOnly:true});if(!r?.ok)throw Error(r?.reason||'Consulta não iniciada.');running=true;await poll();}catch(e){note(e.message);lock(false);}};
$('stop').onclick=async()=>{await chrome.runtime.sendMessage({type:'EDUQR_GENERAL_STOP'});note('Interrupção solicitada. Aguarde a consulta em andamento terminar.');};
$('fill').onclick=async()=>{
 if(busy||!selected)return;
 if(!$('confirmed').checked){note('Confirme a revisão e configure a data, o período e a quantidade no formulário do SIAGE.');return;}
 const {doc,row}=selected,expected={year:doc.year,scope:doc.scope};lock(true);
 try{
  const scan=await readTab();if(scan.year!==expected.year||scan.scope!==expected.scope)throw Error('A conta ou o ano do SIAGE mudou. Consulte e associe novamente a turma.');
  if(scan.screen!=='lesson-form')throw Error('Abra um novo formulário de registro de aula no SIAGE.');
  await load();const stored=documentFor();
  if(stored?.id!==doc.id)throw Error('O planejamento foi alterado. Abra a data novamente.');
  const current=stored.rows.find(r=>r.line===row.line&&r.date===row.date),state=current&&I.assess(current,ws,doc.classId);
  if(state?.code!=='ready')throw Error(state?.label||'Confira novamente o planejamento.');
  const c=ws.classes[doc.classId];if(c.routeId!==scan.context?.id)throw Error('O formulário aberto pertence a outra turma.');
  current.preparedAt=Date.now();stored.preparedByDate={...stored.preparedByDate,[current.date]:current.preparedAt};await persist();
  const payload={year:ws.year,routeId:c.routeId,displayDate:C.display(current.date),periodLabel:state.period+'º Período',mode:current.mode,content:current.content,method:current.method,observations:current.observations};
  const [r]=await chrome.scripting.executeScript({target:{tabId:sourceTab},func:prepareLessonDraft,args:[payload]});
  note((r?.result?.reason||'Preenchimento não confirmado. Confira o formulário no SIAGE.')+' Quantidade de aulas: '+current.quantity+'. A quantidade e os tempos precisam ser conferidos manualmente.');render();
 }catch(e){note(e.message);}finally{lock(false);}
};
$('copy').onclick=async()=>{if(!selected)return;try{await navigator.clipboard.writeText($('preview').textContent+'\nRascunho: confira os campos e salve manualmente no SIAGE.');note('Registro copiado. Nenhum lançamento oficial foi feito.');}catch{note('Não foi possível copiar. Selecione o texto da revisão para copiar.');}};
$('export').onclick=async()=>{try{const {eduqrLessonImports:all=[]}=await chrome.storage.local.get('eduqrLessonImports');const scoped=(Array.isArray(all)?all:[]).filter(inScope);if(!scoped.length)throw Error('Nenhum planejamento importado para esta conta e ano.');const blob=new Blob([JSON.stringify({format:'eduqr-lesson-imports',version:1,year:ws.year,documents:scoped},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='EduQR-planejamentos-'+ws.year+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);note('Backup preparado. Os dados locais foram preservados.');}catch(e){note(e.message);}};
window.addEventListener('pagehide',()=>clearTimeout(timer));
(async()=>{lock(true);await load();classes();render();note('Importe a planilha pelo link ou arquivo e selecione a turma. A frequência será feita manualmente no SIAGE.');await poll();})().catch(e=>note('Não foi possível carregar: '+e.message));
