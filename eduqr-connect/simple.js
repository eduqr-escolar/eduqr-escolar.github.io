'use strict';
const C=EduQRCore,I=EduQRLessonImport,$=id=>document.getElementById(id);
const sourceTab=Number(new URL(location.href).searchParams.get('siageTab'));
let ws=null,classId=null,bound=null,rows=[],busy=false,cancelled=false,secret='';
const note=text=>$('notice').textContent=text;
const labels={preparing:'Preparando',saving:'Salvando',registered:'Registrada no SIAGE',existing:'Já registrada',review:'Revisar',stopped:'Interrompida',uncertain:'Sem confirmação; confira o SIAGE'};
function lock(value){busy=value;for(const id of ['identify','pasteText','preview','password','register','rememberPassword','forgetPassword'])$(id).disabled=value;$('stop').disabled=!value;}
function render(states=[]){
 $('rows').replaceChildren();for(const row of rows){const state=states.find(s=>s.date===row.date);const tr=document.createElement('tr');
  for(const value of [C.display(row.date),row.content,state?(labels[state.status]||state.status)+(state.reason?' · '+state.reason:''):(row.errors.join(' · ')||'Aguardando conferência no SIAGE')]){const td=document.createElement('td');td.textContent=value;tr.append(td);}$('rows').append(tr);
 }
}
async function inject(func,args){const [r]=await chrome.scripting.executeScript({target:{tabId:sourceTab},func,args:[args]});return r?.result;}
async function read(){
 if(!Number.isInteger(sourceTab)||sourceTab<=0)throw Error('Abra esta tela pelo ícone da extensão com o SIAGE ativo.');
 const tab=await chrome.tabs.get(sourceTab);if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br')throw Error('A aba do SIAGE foi fechada ou alterada.');
 const status=await chrome.runtime.sendMessage({type:'EDUQR_GENERAL_STATUS'});if(status?.job?.status==='running')throw Error('Aguarde a consulta geral terminar.');
 const [r]=await chrome.scripting.executeScript({target:{tabId:sourceTab},files:['scanner.js']});const s=r?.result;
 if(!s?.year||!s.scope||s.login)throw Error('Entre no SIAGE e abra os registros de aula da turma.');
 if(bound&&(s.year!==bound.year||s.scope!==bound.scope||(s.routeId||s.context?.id)!==bound.routeId||!allowed(s.path)))throw Error('A turma ou conta mudou. Interrompa e atualize a turma antes de continuar.');
 return s;
}
const listPath=()=>'/diario/minhas-turmas/listagem-turmas/turma/'+bound.routeId+'/registro-aula';
const allowed=path=>[listPath(),listPath()+'/registrar',listPath()+'/cadastrar'].includes(path);
async function consume(scan,options={}){({ws,classId}=C.merge(ws,scan,Date.now(),options));await chrome.storage.session.set({eduqrWorkspace:ws});}
const passwordScope=()=>bound?JSON.stringify([bound.year,bound.scope]):null;
async function restorePassword(){
 const scope=passwordScope();if(!scope)return;
 try{const saved=await EduQRCredentials.load(scope);if(scope!==passwordScope())return;
  $('rememberPassword').checked=!!saved;
  if(saved&&!$('password').value)$('password').value=saved;
  $('passwordStatus').textContent=saved?'Senha salva neste perfil do Chrome. Você pode apagá-la pelo botão acima.':'A senha será usada somente nesta execução, a menos que você marque Salvar senha neste Chrome.';
 }catch(e){$('passwordStatus').textContent=e.message;}
}
$('rememberPassword').onchange=async()=>{
 if(!bound||busy)return;
 if(!$('rememberPassword').checked){try{await EduQRCredentials.forget(passwordScope());$('passwordStatus').textContent='Senha salva removida. A senha digitada vale somente para esta execução.';}catch(e){$('passwordStatus').textContent=e.message;}}
};
$('forgetPassword').onclick=async()=>{if(busy)return;try{await EduQRCredentials.forget(passwordScope());$('rememberPassword').checked=false;$('password').value='';secret='';$('passwordStatus').textContent='Senha salva apagada deste perfil do Chrome.';}catch(e){$('passwordStatus').textContent=e.message;}};
async function identify(){
 const previous=bound;bound=null;const s=await read();
 if(s.screen!=='lesson-list'||!s.context?.id)throw Error('No SIAGE, abra a turma e clique em Registro de Aula. Não é necessário consultar todas as turmas.');
 ({eduqrWorkspace:ws}=await chrome.storage.session.get('eduqrWorkspace'));await consume(s);
 bound={year:s.year,scope:s.scope,routeId:s.context.id};
 if(previous&&(previous.year!==bound.year||previous.scope!==bound.scope||previous.routeId!==bound.routeId)){rows=[];$('pasteText').value='';render();}
 secret='';$('password').value='';$('rememberPassword').checked=false;
 $('classLabel').textContent=s.context.label+' · '+s.context.subject+' · '+s.year;note('Turma identificada. Cole as aulas, confira o conteúdo e informe a senha para registrar.');await restorePassword();
}
async function waitFor(screen){
 const screens=Array.isArray(screen)?screen:[screen];
 let stamp=null;
 for(let n=0;n<60;n++){
  const s=await read(),next=JSON.stringify([s.path,s.screen,s.lessonList,s.calendar,s.lessonPicker]);
  if(screens.includes(s.screen)&&stamp===next)return s;stamp=screens.includes(s.screen)?next:null;await new Promise(r=>setTimeout(r,250));
 }
 throw Error('O SIAGE não confirmou a mudança de tela. Confira o portal antes de repetir.');
}
async function collect(stopOnCancel=true){
 const result=await EduQRBatch.collectAllPages({read,navigate:r=>inject(paginateSiage,r),consume:(s,o)=>consume(s,{freshCoverage:o.first}),isCancelled:()=>stopOnCancel&&cancelled,progress:p=>{$('progress').textContent='Conferindo a turma · página '+p.page;}});
 if(!result.ok){const error=Error(result.reason);if(C.norm(result.reason||'').includes('feche o calendario ou qualquer janela aberta antes de consultar as paginas'))error.code='SIAGE_WINDOW_OPEN';throw error;}
 const info=C.ledgerInfo(ws.classes[classId]?.lessons);if(!info.complete)throw Error('Há datas não reconhecidas na lista do SIAGE. Confira antes de registrar.');return info.rows;
}
async function calendar(){
 const r=await inject(navigateSiage,{action:'open-calendar',path:listPath(),classId:bound.routeId,year:bound.year,scope:bound.scope});if(!r?.ok)throw Error(r?.reason||'Não foi possível consultar o calendário da turma.');
 const scan=await waitFor('annual-calendar');await consume(scan);
 const closed=await inject(navigateSiage,{action:'close-calendar',path:scan.path,classId:bound.routeId,year:bound.year,scope:bound.scope});if(!closed?.ok)throw Error(closed?.reason||'Feche o calendário no SIAGE.');await waitFor('lesson-list');
 if(!C.verifiedPeriods(ws.classes[classId]?.calendar,ws.year))throw Error('Os períodos do calendário não foram reconhecidos.');
}
function preview(){rows=EduQRSimpleInput.parse($('pasteText').value);render();note(rows.length+' data(s). Confira os conteúdos antes de clicar em Registrar aulas.');}
$('identify').onclick=async()=>{if(busy)return;lock(true);try{await identify();}catch(e){note(e.message);}finally{lock(false);}};
$('preview').onclick=()=>{try{preview();}catch(e){rows=[];render();note(e.message);}};
$('pasteText').oninput=()=>{rows=[];render();note('Texto alterado. Confira as aulas antes de registrar.');};
$('stop').onclick=()=>{cancelled=true;secret='';$('password').value='';note('Interrupção solicitada. Um envio já iniciado ainda será conferido.');};
window.addEventListener('pagehide',()=>{cancelled=true;secret='';$('password').value='';});
$('register').onclick=async()=>{
 if(busy)return;
 try{preview();if(!bound)throw Error('Atualize a turma aberta no SIAGE.');if(!$('password').value&&$('rememberPassword').checked)await restorePassword();if(!$('password').value)throw Error('Informe a senha individual do professor para confirmar os registros.');}catch(e){note(e.message);return;}
 if(!navigator.locks){note('Abra esta extensão no Google Chrome atualizado.');return;}
 await navigator.locks.request('eduqr-siage-lesson-writes',{ifAvailable:true},async lease=>{
  if(!lease){note('Há outra execução em andamento.');return;}
  secret=$('password').value;$('password').value='';cancelled=false;lock(true);
  const planned=JSON.parse(JSON.stringify(rows)),context={...bound};
  try{
   const start=await read();if(start.screen!=='lesson-list')throw Error('Deixe a lista de Registro de Aula da turma aberta no SIAGE.');
   if($('rememberPassword').checked){await EduQRCredentials.save(passwordScope(),secret);$('passwordStatus').textContent='Senha salva neste perfil do Chrome.';}
   await calendar();const initial=await collect(),existing=new Set(initial.map(r=>r.date));
   const key=JSON.stringify([context.year,context.scope,context.routeId]);
   const {eduqrAutoJournal:all={}}=await chrome.storage.local.get('eduqrAutoJournal');const journal=all?.[key]||{};
   const unresolved=planned.filter(row=>!existing.has(row.date)&&['saving','uncertain'].includes(journal[row.date]?.status));
   if(unresolved.length){
    const dates=unresolved.map(row=>C.display(row.date)).join(', ');
    const approved=confirm('A consulta completa desta turma não encontrou registro para '+dates+', mas houve uma tentativa anterior sem confirmação. Feche qualquer formulário ou janela de senha pendente no SIAGE e confira se as datas continuam sem registro. Autorizar uma nova tentativa para essas datas?');
    if(!approved){note('Nova tentativa não autorizada. Nenhuma aula foi enviada.');return;}
    const current=await read();if(current.screen!=='lesson-list')throw Error('Volte à lista de aulas antes de autorizar uma nova tentativa.');
    const checkedAgain=await collect();for(const row of checkedAgain)existing.add(row.date);
    for(const row of unresolved)if(!existing.has(row.date))journal[row.date]={status:'stopped',at:Date.now(),reason:'Nova tentativa autorizada pelo professor após consulta completa sem registro.'};
    const {eduqrAutoJournal:latest={}}=await chrome.storage.local.get('eduqrAutoJournal');await chrome.storage.local.set({eduqrAutoJournal:{...latest,[key]:journal}});
   }
   const payload=(row,state)=>({...context,displayDate:C.display(row.date),periodLabel:state.period+'º Período',mode:row.mode,content:row.content,method:row.method,observations:row.observations});
   const result=await EduQRAutomation.run({rows:planned,journal,cancelled:()=>cancelled,
    refresh:async()=>{await waitFor(['lesson-list','lesson-date-picker']);},
    assess:row=>{
     if(existing.has(row.date))return {code:'registered'};
     if(row.date.slice(0,4)!==String(context.year))return {code:'review',label:'Data de outro ano letivo'};
     if(row.errors.length)return {code:'review',label:row.errors.join(' · ')};
     if(row.sheetRegistered)return {code:'review',label:'Marcada como registrada na planilha; conferir'};
     if(row.date>C.today())return {code:'future',label:'Data futura'};
     const day=C.calendarDay(ws.classes[classId],row.date,context.year);
     if(day.type!=='regular')return {code:'review',label:day.reason};
     return {code:'ready',period:day.period};
    },
    async open(row,state){
     const p=payload(row,state);let opened=null,r=null;
     // Wait for the portal's list/actions to settle before starting the next date.
     for(let n=0;n<40;n++){
      if(cancelled)throw Error('Interrompida pelo professor.');
      const screen=await read();
      if(screen.screen==='lesson-date-picker'){opened=screen;break;}
      if(screen.screen==='lesson-list'){
       r=await inject(automateLessonControl,{...p,action:'open'});
       if(r?.ok){opened=await waitFor(['lesson-form','lesson-date-picker']);break;}
       if(!/botao de novo registro nao foi identificado|ha uma janela/.test(C.norm(r?.reason||'')))throw Error(r?.reason||'Não foi possível abrir o novo registro.');
      }
      await new Promise(resolve=>setTimeout(resolve,250));
     }
     if(!opened)throw Error('O SIAGE não liberou o próximo registro. Confira a tela do portal.');
     if(cancelled)throw Error('Interrompida pelo professor.');
     if(opened.screen==='lesson-date-picker'){
      const picked=await inject(automateLessonControl,{...p,action:'pick-date'});if(!picked?.ok)throw Error(picked?.reason||'Não foi possível escolher o dia no calendário.');
      await waitFor('lesson-form');if(cancelled)throw Error('Interrompida pelo professor.');
     }
     r=await inject(automateLessonControl,{...p,action:'date'});if(!r?.ok)throw Error(r?.reason||'A data não foi selecionada.');
    },
    prepare:async(row,state)=>{await read();return inject(prepareLessonDraft,payload(row,state));},
    save:async(row,state)=>{await read();return inject(automateLessonControl,{...payload(row,state),action:'save'});},
    async confirm(row){
     let sent=false,lastList=null,lastFullScan=-8;
     // A return to the list is not yet proof that its async data has refreshed.
     for(let n=0;n<160;n++){
      const s=await read();
      if(['lesson-list','lesson-date-picker'].includes(s.screen)){
       const list=s.lessonList,stamp=JSON.stringify([s.screen,list]);
       const ready=list&&Number.isInteger(list.page)&&Number.isInteger(list.total)&&!list.filtered&&Array.isArray(list.rows);
       if(ready&&lastList===stamp&&(!s.blockingDialog||s.screen==='lesson-date-picker')){
        await consume(s);
        if(C.lessonRegistered(ws.classes[classId],row.date)){existing.add(row.date);return true;}
        if(s.screen==='lesson-list'&&n-lastFullScan>=8){
         lastFullScan=n;
         try{
          const latest=await collect(false);
          if(latest.some(r=>r.date===row.date)){existing.add(row.date);return true;}
         }catch(error){
          if(error.code!=='SIAGE_WINDOW_OPEN')throw error;
          note('Aguardando o SIAGE fechar a confirmação para conferir '+C.display(row.date)+'. A aula não será reenviada.');
         }
         // A snapshot without the new row can be the old list; keep waiting.
        }
       }
       lastList=ready?stamp:null;
      }else{
       lastList=null;
       if(!sent&&!cancelled&&secret){
        const reply=await inject(automateLessonControl,{...context,action:'password',password:secret});
        if(!reply?.ok)throw Error(reply?.reason||'Não foi possível confirmar a senha.');
        if(reply.pending)sent=true;
       }
      }
      await new Promise(r=>setTimeout(r,250));
     }
     return false;
    },
    async record(date,entry){journal[date]=entry;const {eduqrAutoJournal:latest={}}=await chrome.storage.local.get('eduqrAutoJournal');await chrome.storage.local.set({eduqrAutoJournal:{...latest,[key]:journal}});},
    async report(state){render(state.rows);$('progress').textContent=state.registered+' registradas · '+state.existing+' já existentes · '+state.review+' para revisão · '+Math.max(0,planned.length-state.registered-state.existing-state.review)+' restantes'+(state.reason?' · '+state.reason:'');if(state.status==='running'){const active=state.rows[state.rows.length-1];if(active)note('Execução em andamento · '+C.display(active.date)+' · '+(labels[active.status]||active.status)+'. A próxima aula será iniciada automaticamente.');}}
   });
   note(result.status==='completed'?'Execução concluída. Abra a próxima turma no SIAGE e clique em Atualizar turma.':result.reason||'Execução interrompida. Confira o SIAGE.');
  }catch(e){note(e.message);$('progress').textContent='Execução interrompida. Nenhuma tentativa sem confirmação será reenviada automaticamente.';}
  finally{secret='';$('password').value='';lock(false);}
 });
};
identify().catch(e=>note(e.message));

// Preserve the active batch when switching between extension modules.
document.querySelector('.module-nav')?.addEventListener('click',event=>{
 if(busy&&event.target.closest('a')){event.preventDefault();note('Aguarde o registro terminar ou clique em Interromper antes de trocar de área.');}
},true);
