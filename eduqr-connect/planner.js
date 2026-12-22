'use strict';
const C=EduQRCore,I=EduQRLessonImport,R=EduQRSheetLink,$=id=>document.getElementById(id);
const sourceTab=Number(new URL(location.href).searchParams.get('siageTab'));
let autoRunning=false,autoCancelled=false;
let ws=null,documents=[],sheets=[],selected=null,busy=false,running=false,timer=null,pendingSource=null;
const note=text=>$('notice').textContent=text;
const inScope=d=>d.year===ws?.year&&d.scope===ws?.scope;
const documentFor=()=>documents.find(d=>inScope(d)&&d.classId===$('class').value);
const currentSheet=()=>/^\d+$/.test($('sheet').value)?sheets[Number($('sheet').value)]:null;
const button=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.type='button';b.onclick=fn;return b;};
function lock(value){busy=value;for(const id of ['consult','read','pages','file','class','sheet','associate','fill','copy','export','sheetLink','importLink','refreshLink','pasteText','pasteClipboard','previewPaste','next','afterSave','autoStart','autoFrom','autoTo','autoConsent'])$(id).disabled=value||id==='associate'&&!currentSheet()||id==='sheet'&&!sheets.length||id==='refreshLink'&&documentFor()?.source?.kind!=='google'||id==='next'&&!documentFor()?.rows.some(r=>I.assess(r,ws,$('class').value).code==='ready');$('stop').disabled=!running;$('autoStop').disabled=!autoRunning;}
async function load(){({eduqrWorkspace:ws}=await chrome.storage.session.get('eduqrWorkspace'));const {eduqrLessonImports:saved=[]}=await chrome.storage.local.get('eduqrLessonImports');documents=Array.isArray(saved)?saved:[];}
function classes(){
 const old=$('class').value;$('class').replaceChildren();
 for(const [id,label] of [['','Selecione a turma e a disciplina'],...Object.entries(ws?.classes||{}).map(([id,c])=>[id,c.label+' · '+c.subject+' · '+c.school])]){const o=document.createElement('option');o.value=id;o.textContent=label;$('class').append(o);}
 if(ws?.classes?.[old])$('class').value=old;
}
function render(){
 selected=null;$('review').hidden=true;$('confirmed').checked=false;$('rows').replaceChildren();
 sourceInfo();incoming();
 const doc=documentFor();if(!doc){$('summary').textContent='Escolha uma turma e cole os dados ou importe a aba correspondente.';$('next').disabled=true;return;}
 let ready=0,registered=0;
 for(const row of doc.rows){
  const state=I.assess(row,ws,doc.classId),tr=document.createElement('tr');if(state.code==='ready')ready++;if(state.code==='registered')registered++;
  for(const value of [row.date?C.display(row.date):'Data inválida',row.quantity??'—',row.content||'Conteúdo vazio',state.label]){const td=document.createElement('td');td.textContent=value;tr.append(td);}
  const action=document.createElement('td');if(state.code==='ready')action.append(button('Revisar',()=>review(doc,row)));tr.append(action);$('rows').append(tr);
 }
 $('summary').textContent=doc.sheet+' · '+ws.year+' · '+doc.rows.length+' datas · '+ready+' prontas para revisão · '+registered+' já registradas no SIAGE.';
 $('next').disabled=busy||!ready;
}
function review(doc,row){
 const state=I.assess(row,ws,doc.classId);if(state.code!=='ready'){note(state.label);render();return;}
 selected={doc,row};$('confirmed').checked=false;$('review').hidden=false;
 const c=ws.classes[doc.classId];$('preview').textContent=['Turma: '+c.label,'Disciplina: '+c.subject,'Escola: '+c.school,'Data: '+C.display(row.date),...(row.quantity?['Quantidade de aulas (controle pessoal): '+row.quantity]:[]),'Período: '+state.period+'º Período','Modo de aula: '+row.mode,'Tipo: '+row.type,'Objetos de conhecimento: '+row.content,'Metodologia: '+row.method,'Observações: '+row.observations].join('\n');
 $('review').scrollIntoView?.({block:'start',behavior:'smooth'});
}
async function source(){
 if(!Number.isInteger(sourceTab)||sourceTab<=0)throw Error('Abra esta tela pelo botão da extensão com o SIAGE ativo.');
 const tab=await chrome.tabs.get(sourceTab);if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br')throw Error('A aba original do SIAGE foi fechada ou alterada. Abra novamente pela extensão.');return tab;
}
async function readTab(){const tab=await source();const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},files:['scanner.js']});if(!r?.result||r.result.login||!r.result.year||!r.result.scope)throw Error('Entre no SIAGE e selecione o ano letivo. A extensão não solicita credenciais.');return r.result;}
async function consume(scan,options={}){ws=C.merge(ws,scan,Date.now(),options).ws;await chrome.storage.session.set({eduqrWorkspace:ws});}
async function persist(){await chrome.storage.local.set({eduqrLessonImports:documents});}
$('next').onclick=()=>{if(busy)return;const doc=documentFor(),row=doc?.rows.filter(r=>I.assess(r,ws,doc.classId).code==='ready').sort((a,b)=>a.date.localeCompare(b.date))[0];if(row)review(doc,row);else{note('Nenhuma outra aula pronta. Confira os conteúdos, o calendário e a consulta do SIAGE.');render();}};
function sourceInfo(){
 const doc=documentFor();
 $('refreshLink').disabled=busy||doc?.source?.kind!=='google';
 if(doc?.source?.kind==='google'){
  if(!pendingSource)$('sheetLink').value=doc.source.url;
  $('onlineInfo').textContent='Link salvo para esta turma. Última importação: '+new Date(doc.source.fetchedAt).toLocaleString('pt-BR')+'. Clique em Atualizar para buscar alterações e confira antes de substituir.'+(doc.manualChanges?' Há datas ajustadas por colagem; uma atualização pelo link pode substituí-las.':'');
 }else $('onlineInfo').textContent='A primeira leitura pede permissão do Chrome para acessar o Google Planilhas e o serviço de download do Google. Não solicita senha e não altera a planilha. Se exigir login, use Excel ou CSV.';
}
function incoming(){
 const sheet=currentSheet(),doc=documentFor();$('incomingRows').replaceChildren();$('importCheck').hidden=!sheet;
 if(!sheet)return;
 const pasted=pendingSource?.kind==='paste',target=pasted?I.mergePasted(doc?.rows,sheet.rows):sheet.rows,diff=R.difference(doc?.rows||[],target);
 $('incomingSummary').textContent=sheet.name+' · '+sheet.rows.length+' datas recebidas · '+diff.added+' novas · '+diff.changed+' alteradas · '+diff.removed+' removidas.'+(pasted?' As outras datas serão mantidas.':'')+' O planejamento salvo só muda após clicar em Usar dados nesta turma e confirmar.';
 for(const row of sheet.rows){const tr=document.createElement('tr');for(const text of [row.date?C.display(row.date):'Data inválida',row.quantity??'—',row.content||'Conteúdo vazio',row.errors.join(' · ')||'Dados importados; ainda depende da conferência no SIAGE']){const td=document.createElement('td');td.textContent=text;tr.append(td);}$('incomingRows').append(tr);}
}
function showSheets(next,source,preferred=''){
 sheets=next;pendingSource=source;selected=null;$('review').hidden=true;$('confirmed').checked=false;$('sheet').replaceChildren();
 for(let i=0;i<sheets.length;i++){const o=document.createElement('option');o.value=String(i);o.textContent=sheets[i].name+' · '+sheets[i].rows.length+' datas';$('sheet').append(o);}
 const index=sheets.findIndex(s=>s.name===preferred);if(index>=0)$('sheet').value=String(index);
 incoming();$('importCheck').open=true;
 if(preferred&&index<0){$('sheet').value='';$('incomingRows').replaceChildren();$('incomingSummary').textContent='A aba anteriormente associada não foi encontrada. Escolha a aba correta antes de atualizar.';}
}
function preparePaste(){
 try{const sheet=I.paste($('pasteText').value);if(!sheet.rows.length)throw Error('Nenhuma linha de aula encontrada.');showSheets([sheet],{kind:'paste'});note(sheet.rows.length+' linha(s) recebida(s). Confira a prévia e escolha a turma; nada foi salvo no SIAGE.');}
 catch(e){sheets=[];pendingSource=null;$('sheet').replaceChildren();incoming();note(e.message);}
 lock(false);
}
$('previewPaste').onclick=()=>{if(!busy)preparePaste();};
$('pasteClipboard').onclick=async()=>{
 if(busy)return;lock(true);let manual=false;
 try{
  if(!chrome.permissions?.request||!navigator.clipboard?.readText)throw Error('Use Ctrl+V para colar no campo e clique em Conferir dados colados.');
  const allowed=await chrome.permissions.request({permissions:['clipboardRead']});
  if(!allowed)throw Error('Leitura da área de transferência não autorizada. Cole no campo com Ctrl+V e clique em Conferir dados colados.');
  $('pasteText').value=await navigator.clipboard.readText();preparePaste();
 }catch(e){manual=true;note(e.message||'Não foi possível ler a área de transferência. Use Ctrl+V no campo.');}
 finally{lock(false);if(manual)$('pasteText').focus();}
};
$('pasteText').addEventListener('input',()=>{if(pendingSource?.kind==='paste'){sheets=[];pendingSource=null;$('sheet').replaceChildren();incoming();lock(busy);}note('Texto alterado. Clique em Conferir dados colados para atualizar a prévia.');});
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
  const pasted=pendingSource?.kind==='paste';
  if(old&&!confirm(pasted?'Adicionar ou atualizar as datas coladas nesta turma? As demais datas e os registros oficiais serão preservados.':'Substituir apenas o planejamento importado desta turma? Confira as alterações na prévia. Os registros oficiais e outros planejamentos serão preservados.'))return;
  const preparedByDate=R.progress(existing?.rows,existing?.preparedByDate);
  const source=pasted?(existing?.source||{kind:'paste'}):pendingSource,target=pasted?I.mergePasted(existing?.rows,sheet.rows):sheet.rows;
  const doc={id:crypto.randomUUID(),year:ws.year,scope:ws.scope,classId,label:c.label,subject:c.subject,school:c.school,sheet:pasted&&existing?existing.sheet:sheet.name,rows:R.mergeRows(existing?.rows,target,preparedByDate),preparedByDate,...(source?{source:{...source}}:{}),...(pasted?{manualChanges:true}:{})};
  documents=[...previous.filter(d=>!(d.year===doc.year&&d.scope===doc.scope&&d.classId===classId)),doc];await persist();pendingSource=null;render();note('Dados salvos nesta turma. Quantidade e tempos são informativos; confira as linhas sinalizadas antes do preenchimento.');
 }catch(e){note(e.message);}finally{lock(false);}
};
$('class').onchange=()=>{render();$('autoConsent').checked=false;};$('sheet').onchange=()=>{selected=null;$('review').hidden=true;incoming();lock(busy);};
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
 if(autoRunning)return;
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
 if(!$('confirmed').checked){note('Confirme a revisão da turma, do conteúdo, da data e do período no formulário do SIAGE.');return;}
 const {doc,row}=selected,expected={year:doc.year,scope:doc.scope};lock(true);
 try{
  const scan=await readTab();if(scan.year!==expected.year||scan.scope!==expected.scope)throw Error('A conta ou o ano do SIAGE mudou. Consulte e associe novamente a turma.');
  if(scan.screen!=='lesson-form')throw Error('Abra um novo formulário de registro de aula no SIAGE.');
  await load();const stored=documentFor();
  if(stored?.id!==doc.id)throw Error('O planejamento foi alterado. Abra a data novamente.');
  const current=stored.rows.find(r=>r.line===row.line&&r.date===row.date),state=current&&I.assess(current,ws,doc.classId);
  if(state?.code!=='ready')throw Error(state?.label||'Confira novamente o planejamento.');
  const c=ws.classes[doc.classId];if(c.routeId!==(scan.routeId||scan.context?.id))throw Error('O formulário aberto pertence a outra turma.');
  current.preparedAt=Date.now();stored.preparedByDate={...stored.preparedByDate,[current.date]:current.preparedAt};await persist();
  const payload={year:ws.year,routeId:c.routeId,displayDate:C.display(current.date),periodLabel:state.period+'º Período',mode:current.mode,content:current.content,method:current.method,observations:current.observations};
  const [r]=await chrome.scripting.executeScript({target:{tabId:sourceTab},func:prepareLessonDraft,args:[payload]});
  note((r?.result?.reason||'Preenchimento não confirmado. Confira o formulário no SIAGE.')+' Confira os campos no portal e salve manualmente. Quantidade e tempos são apenas controles da planilha.');render();
 }catch(e){note(e.message);}finally{lock(false);}
};
$('copy').onclick=async()=>{if(!selected)return;try{await navigator.clipboard.writeText($('preview').textContent+'\nRascunho: confira os campos e salve manualmente no SIAGE.');note('Registro copiado. Nenhum lançamento oficial foi feito.');}catch{note('Não foi possível copiar. Selecione o texto da revisão para copiar.');}};
$('export').onclick=async()=>{try{const {eduqrLessonImports:all=[]}=await chrome.storage.local.get('eduqrLessonImports');const scoped=(Array.isArray(all)?all:[]).filter(inScope);if(!scoped.length)throw Error('Nenhum planejamento importado para esta conta e ano.');const blob=new Blob([JSON.stringify({format:'eduqr-lesson-imports',version:1,year:ws.year,documents:scoped},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='EduQR-planejamentos-'+ws.year+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);note('Backup preparado. Os dados locais foram preservados.');}catch(e){note(e.message);}};
window.addEventListener('pagehide',()=>clearTimeout(timer));
(async()=>{lock(true);await load();classes();render();note('Copie as linhas da planilha, clique em Colar dados e selecione a turma. A frequência será feita manualmente no SIAGE.');await poll();})().catch(e=>note('Não foi possível carregar: '+e.message));

$('afterSave').onclick=()=>{if(!busy)return $('pages').onclick();};
$('autoStop').onclick=()=>{autoCancelled=true;$('autoProgress').textContent='Interrupção solicitada. Um salvamento já enviado ainda será conferido.';};
$('autoStart').onclick=async()=>{
 if(busy)return;
 if(!$('autoConsent').checked){note('Revise os conteúdos e marque a autorização para salvar as aulas desta turma.');return;}
 if(!navigator.locks){note('Este navegador não oferece o controle necessário para evitar duas automações simultâneas.');return;}
 await navigator.locks.request('eduqr-siage-lesson-writes',{ifAvailable:true},async lease=>{
  if(!lease){note('Há outra janela registrando aulas. Aguarde sua conclusão.');return;}
  autoRunning=true;autoCancelled=false;lock(true);clearTimeout(timer);
  try{
   await load();const doc=documentFor(),c=ws?.classes?.[doc?.classId];
   if(!doc||!c?.routeId)throw Error('Escolha uma turma com planejamento e diário consultado.');
   const from=$('autoFrom').value,to=$('autoTo').value;
   if(!C.validISO(from)||!C.validISO(to)||from>to)throw Error('Escolha um intervalo válido para os registros.');
   const planned=JSON.parse(JSON.stringify(doc.rows.filter(r=>r.date>=from&&r.date<=to)));
   if(!planned.length)throw Error('Não há aulas planejadas nesse intervalo.');
   const expected={year:ws.year,scope:ws.scope,routeId:c.routeId},docId=doc.id,classId=doc.classId;
   const list='/diario/minhas-turmas/listagem-turmas/turma/'+c.routeId+'/registro-aula';
   const allowed=p=>p===list||p===list+'/registrar'||p===list+'/cadastrar';
   const read=async()=>{
    const status=await chrome.runtime.sendMessage({type:'EDUQR_GENERAL_STATUS'});
    if(status?.job?.status==='running')throw Error('Há uma consulta geral em andamento. Aguarde antes de registrar aulas.');
    const s=await readTab();
    if(s.year!==expected.year||s.scope!==expected.scope||(s.routeId||s.context?.id)!==expected.routeId||!allowed(s.path))throw Error('A turma, conta ou tela mudou durante a automação.');
    return s;
   };
   const first=await read();if(first.screen!=='lesson-list'||first.path!==list)throw Error('Abra a lista de registros de aula da turma escolhida no SIAGE.');
   const waitFor=async screen=>{
    const screens=Array.isArray(screen)?screen:[screen];
    let previous=null;
    for(let i=0;i<60;i++){
     const s=await read(),stamp=JSON.stringify([s.path,s.screen,s.lessonList,s.lessonPicker]);
     if(screens.includes(s.screen)&&stamp===previous)return s;
     previous=screens.includes(s.screen)?stamp:null;await new Promise(resolve=>setTimeout(resolve,250));
    }
    throw Error('O SIAGE não confirmou a mudança de tela. Confira o portal antes de repetir.');
   };
   const inject=async(func,args)=>{const [r]=await chrome.scripting.executeScript({target:{tabId:sourceTab},func,args:[args]});return r?.result;};
   const refresh=async()=>{
    const s=await read();if(s.screen!=='lesson-list')throw Error('A lista de aulas não está disponível para conferir os registros.');
    await load();if(documentFor()?.id!==docId)throw Error('O planejamento foi alterado em outra janela.');
    const result=await EduQRBatch.collectAllPages({read,navigate:r=>inject(paginateSiage,r),consume:(s,o)=>consume(s,{freshCoverage:o.first}),isCancelled:()=>false});
    if(!result.ok)throw Error(result.reason);
    if(!C.ledgerInfo(ws.classes[classId]?.lessons).complete)throw Error('A consulta não confirmou todas as datas. Não foi enviado novo registro.');
   };
   const payload=(row,state)=>({...expected,displayDate:C.display(row.date),periodLabel:state.period+'º Período',mode:row.mode,content:row.content,method:row.method,observations:row.observations});
   const key=JSON.stringify([expected.year,expected.scope,expected.routeId]);
   const {eduqrAutoJournal:all={}}=await chrome.storage.local.get('eduqrAutoJournal');const journal=all?.[key]||{};
   const labels={preparing:'Preparando formulário',saving:'Enviando e aguardando confirmação',registered:'Registro confirmado no SIAGE',existing:'Já registrada no SIAGE',review:'Revisar',stopped:'Interrompida',uncertain:'Salvamento sem confirmação; conferir no SIAGE'};
   const result=await EduQRAutomation.run({rows:planned,journal,cancelled:()=>autoCancelled,refresh,
    assess:row=>I.assess(row,ws,classId),
    async open(row,state){
     await read();const r=await inject(automateLessonControl,{...payload(row,state),action:'open'});if(!r?.ok)throw Error(r?.reason||'Não foi possível abrir o novo registro.');
     const opened=await waitFor(['lesson-form','lesson-date-picker']);
     if(opened.screen==='lesson-date-picker'){
      if(autoCancelled)throw Error('Automação interrompida pelo professor.');
      const picked=await inject(automateLessonControl,{...payload(row,state),action:'pick-date'});if(!picked?.ok)throw Error(picked?.reason||'Não foi possível escolher a data.');
      await waitFor('lesson-form');
     }
     if(autoCancelled)throw Error('Automação interrompida pelo professor.');
     const chosen=await inject(automateLessonControl,{...payload(row,state),action:'date'});if(!chosen?.ok)throw Error(chosen?.reason||'Não foi possível selecionar a data.');
    },
    prepare:async(row,state)=>{await read();return inject(prepareLessonDraft,payload(row,state));},
    save:async(row,state)=>{await read();return inject(automateLessonControl,{...payload(row,state),action:'save'});},
    async confirm(row){await waitFor('lesson-list');await refresh();return C.lessonRegistered(ws.classes[classId],row.date);},
    async record(date,entry){journal[date]=entry;const {eduqrAutoJournal:latest={}}=await chrome.storage.local.get('eduqrAutoJournal');await chrome.storage.local.set({eduqrAutoJournal:{...latest,[key]:journal}});},
    async report(state){
     $('autoResults').replaceChildren();for(const row of state.rows){const tr=document.createElement('tr');for(const value of [C.display(row.date),(labels[row.status]||row.status)+(row.reason?' · '+row.reason:'')]){const td=document.createElement('td');td.textContent=value;tr.append(td);}$('autoResults').append(tr);}
     $('autoProgress').textContent=state.registered+' registradas · '+state.existing+' já existentes · '+state.review+' para revisão'+(state.reason?' · '+state.reason:'');
    }
   });
   note((result.status==='completed'?'Execução concluída. ':'Execução interrompida. ')+(result.reason||'Confira os resultados por data.'));render();
  }catch(e){note(e.message);$('autoProgress').textContent=e.message;}
  finally{autoRunning=false;$('autoConsent').checked=false;lock(false);}
 });
};
// Past dates only by default; the calendar and actual imported rows are still checked.
$('autoFrom').value=C.today().slice(0,4)+'-01-01';$('autoTo').value=C.today();
