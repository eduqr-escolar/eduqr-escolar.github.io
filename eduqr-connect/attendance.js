/* Frequency calendar and sequential registrations for the currently bound SIAGE class. */
(function(){
 'use strict';
 const P=EduQRAttendancePlan,$=id=>document.getElementById(id);
 const months=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
 const sourceTab=Number(new URL(location.href).searchParams.get('siageTab'));
 const today=new Date(),pad=n=>String(n).padStart(2,'0');
 const todayISO=today.getFullYear()+'-'+pad(today.getMonth()+1)+'-'+pad(today.getDate());
 let bound=null,dates={},defaults=[],month=today.getMonth(),loading=false,saveQueue=Promise.resolve(),revision=0,pendingWrites=0,running=false,cancelled=false,secret='';
 const states={preparing:'Preparando',saving:'Salvando e confirmando',registered:'Registrada no SIAGE',existing:'Tempos já registrados',review:'Revisar',stopped:'Interrompida',uncertain:'Sem confirmação; confira o SIAGE'};
 let results=[];
 let retryDecision=null;
 function finishRetry(approved){
  const resolve=retryDecision;retryDecision=null;$('retryReview').hidden=true;
  $('approveRetry').disabled=true;$('cancelRetry').disabled=true;
  if(resolve)resolve(approved);
 }
 function requestRetry(days,planned,journal){
  if(cancelled)return Promise.resolve(false);
  if(retryDecision)throw Error('Já existe uma confirmação de nova tentativa aberta.');
  const list=$('retryDates');list.replaceChildren();
  for(const date of days){
   const prior=journal[date]?.times,values=Array.isArray(prior)?prior:planned.find(row=>row.date===date)?.times||[];
   const times=values.filter(time=>Number.isInteger(time)&&time>=1&&time<=9);
   const item=document.createElement('li');item.textContent=display(date)+(times.length?' · '+times.map(time=>time+'º').join(', ')+' tempo(s)':' · conferir tempos');list.append(item);
  }
  $('retryReview').hidden=false;$('approveRetry').disabled=false;$('cancelRetry').disabled=false;
  note('Aguardando sua decisão no quadro Autorizar nova tentativa. Nenhuma frequência será enviada antes da autorização.');
  $('progress').textContent='Aguardando autorização na própria extensão.';
  $('retryReview').scrollIntoView?.({block:'center'});$('retryTitle').focus();
  return new Promise(resolve=>{retryDecision=resolve;});
 }
 const note=text=>$('notice').textContent=text;
 const keyFor=context=>'eduqrAttendancePlan:'+JSON.stringify([context.year,context.scope,context.routeId]);
 const display=day=>day.slice(8)+'/'+day.slice(5,7)+'/'+day.slice(0,4);
 const fullDate=day=>new Date(day+'T12:00:00Z').toLocaleDateString('pt-BR',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
 function timesGroup(host,values,prefix,change){
  for(let time=1;time<=9;time++){
   const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=String(time);input.id=prefix+'-'+time;input.checked=values.includes(time);input.disabled=loading||!bound;
   input.addEventListener('change',()=>change([...host.querySelectorAll('input:checked')].map(el=>Number(el.value))));
   label.append(input,document.createTextNode(time+'º'));host.append(label);
  }
 }
 function save(){
  if(!bound)return;
  const key=keyFor(bound),value={version:1,dates:JSON.parse(JSON.stringify(dates))},current=++revision;
  pendingWrites++;
  $('draftStatus').textContent='Salvando seleção neste Chrome…';
  saveQueue=saveQueue.catch(()=>{}).then(()=>chrome.storage.local.set({[key]:value}));
  saveQueue.then(()=>{if(bound&&keyFor(bound)===key&&revision===current)$('draftStatus').textContent='Seleção salva neste Chrome.';},()=>{if(bound&&keyFor(bound)===key&&revision===current)$('draftStatus').textContent='Não foi possível salvar a seleção. Mantenha esta tela aberta e tente alterar a seleção novamente.';});
  saveQueue.then(()=>pendingWrites--,()=>pendingWrites--);
 }
 function calendar(){
  const host=$('calendar');host.replaceChildren();host.setAttribute('aria-label',months[month]+(bound?' de '+bound.year:''));
  for(const name of ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']){const el=document.createElement('span');el.className='attendance-weekday';el.textContent=name;host.append(el);}
  if(!bound)return;
  const first=new Date(Date.UTC(bound.year,month,1)).getUTCDay(),count=new Date(Date.UTC(bound.year,month+1,0)).getUTCDate();
  for(let n=0;n<first;n++){const el=document.createElement('span');el.setAttribute('aria-hidden','true');host.append(el);}
  for(let n=1;n<=count;n++){
   const day=bound.year+'-'+pad(month+1)+'-'+pad(n),selected=Object.hasOwn(dates,day),button=document.createElement('button');
   button.type='button';button.dataset.date=day;button.disabled=loading;button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label',fullDate(day)+(selected?' · '+(dates[day].length?dates[day].map(t=>t+'º').join(', ')+' tempos':'selecione os tempos'):''));
   button.textContent=String(n);if(day===todayISO){button.dataset.today='true';button.setAttribute('aria-current','date');}
   if(selected){const text=document.createElement('small');text.textContent=dates[day].length?dates[day].map(t=>t+'º').join(' '):'Sem tempo';button.append(text);}
   button.onclick=()=>{
    if(Object.hasOwn(dates,day))delete dates[day];
    else{if(!defaults.length){note('Marque pelo menos um tempo antes de escolher os dias.');return;}dates[day]=[...defaults];}
    render();save();$('calendar').querySelector('[data-date="'+day+'"]')?.focus();
   };host.append(button);
  }
 }
 function selected(){
  const host=$('selectedDates'),active=document.activeElement?.id;host.replaceChildren();
  const entries=Object.entries(dates).sort(([a],[b])=>a.localeCompare(b));
  const total=entries.reduce((sum,[,times])=>sum+times.length,0),empty=entries.filter(([,times])=>!times.length).length;
  $('summary').textContent=entries.length?entries.length+' data(s) · '+total+' tempo(s)'+(empty?' · '+empty+' data(s) sem tempos':''): 'Nenhuma data selecionada.';
  for(const [day,times] of entries){
   const row=document.createElement('article');row.className='attendance-day';
   const title=document.createElement('h3');title.textContent=display(day);row.append(title);
   const state=results.find(item=>item.date===day);if(state){const status=document.createElement('p');status.textContent=(states[state.status]||state.status)+(state.reason?' · '+state.reason:'');row.append(status);}
   const group=document.createElement('fieldset');group.className='attendance-times';const legend=document.createElement('legend');legend.textContent='Tempos de '+display(day);group.append(legend);
   timesGroup(group,times,'date-'+day,values=>{dates[day]=values;render();save();});row.append(group);
   if(!times.length){const warning=document.createElement('p');warning.className='attendance-invalid';warning.textContent='Selecione pelo menos um tempo para esta data.';row.append(warning);}
   if(day>todayISO){const future=document.createElement('p');future.textContent='Data futura · planejamento';row.append(future);}
   const remove=document.createElement('button');remove.type='button';remove.className='alt';remove.textContent='Remover data';remove.setAttribute('aria-label','Remover '+display(day));remove.disabled=loading;
   remove.onclick=()=>{delete dates[day];render();save();};row.append(remove);host.append(row);
  }
  if(active?.startsWith('date-'))$(active)?.focus();
 }
 function render(){
  $('yearLabel').textContent=bound?String(bound.year):'';$('month').value=String(month);
  for(const id of ['month','pasteText','importDates'])$(id).disabled=loading||!bound;
  $('previousMonth').disabled=loading||!bound||month===0;$('nextMonth').disabled=loading||!bound||month===11;
  $('applyTimes').disabled=loading||!bound||!defaults.length||!Object.keys(dates).length;
  $('clearDates').disabled=loading||!bound||!Object.keys(dates).length;
  $('identify').disabled=loading;
  $('copyTimeDiagnostic').disabled=loading;
  $('register').disabled=loading||!bound||!Object.keys(dates).length||Object.values(dates).some(times=>!times.length);
  $('stop').disabled=!running||cancelled;
  for(const id of ['password','rememberPassword','forgetPassword'])$(id).disabled=loading;
  $('dateOrder').disabled=loading;
  $('defaultTimes').querySelectorAll('input').forEach(input=>{input.checked=defaults.includes(Number(input.value));input.disabled=loading||!bound;});
  calendar();selected();
 }
 async function identify(){
  if(loading)return;loading=true;render();
  try{
   await saveQueue;
   if(!Number.isInteger(sourceTab)||sourceTab<=0)throw Error('Abra Frequência da turma no SIAGE e acesse esta tela pelo ícone da extensão.');
   const tab=await chrome.tabs.get(sourceTab);
   if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br')throw Error('A aba do SIAGE foi fechada ou alterada.');
   const result=await chrome.scripting.executeScript({target:{tabId:sourceTab},files:['scanner.js']});const scan=result?.[0]?.result;
   const route=scan?.path?.match(/^\/diario\/minhas-turmas\/listagem-turmas\/turma\/([^/]+)\/frequencia\/?$/);
   if(!scan||scan.login||scan.blockingDialog||scan.screen!=='attendance-list'||!route||scan.context?.id!==route[1]||!scan.scope||!/^20\d{2}$/.test(String(scan.year)))throw Error('No SIAGE, abra a turma e entre na listagem de Frequência antes de atualizar.');
   const next={year:Number(scan.year),scope:scan.scope,routeId:route[1]},key=keyFor(next);
   const saved=await chrome.storage.local.get(key),restored=P.restore(saved[key],next.year);
   if(!bound||keyFor(bound)!==key){defaults=[];month=next.year===today.getFullYear()?today.getMonth():0;$('pasteText').value='';}
   bound=next;dates=restored;revision++;results=[];secret='';$('password').value='';$('rememberPassword').checked=false;
   $('classLabel').textContent=scan.context.label+' · '+scan.context.subject+' · '+scan.year;
   $('draftStatus').textContent='Seleção separada por turma e ano letivo, salva neste Chrome.';
   note('Turma identificada. Marque os tempos e os dias, informe a senha e clique em Registrar frequências.');await restorePassword();
  }catch(error){bound=null;dates={};defaults=[];$('classLabel').textContent='Turma não identificada';$('draftStatus').textContent='';note(error.message);}
  finally{loading=false;render();}
 }
 months.forEach((name,index)=>{const option=document.createElement('option');option.value=String(index);option.textContent=name;$('month').append(option);});
 timesGroup($('defaultTimes'),defaults,'default-time',values=>{defaults=values;render();});
 $('identify').onclick=identify;
 $('month').onchange=()=>{month=Number($('month').value);render();};
 $('previousMonth').onclick=()=>{if(month>0){month--;render();}};
 $('nextMonth').onclick=()=>{if(month<11){month++;render();}};
 $('applyTimes').onclick=()=>{if(!bound||!defaults.length)return;for(const day of Object.keys(dates))dates[day]=[...defaults];render();save();note('Tempos aplicados a todas as datas selecionadas desta turma.');};
 $('clearDates').onclick=()=>{if(!bound)return;dates={};render();save();note('Seleção desta turma limpa.');};
 $('importDates').onclick=()=>{
  if(!bound)return;
  try{const imported=P.parse($('pasteText').value,bound.year,defaults);for(const [day,times] of Object.entries(imported))dates[day]=P.times([...(dates[day]||[]),...times]);month=Number(Object.keys(imported).sort()[0].slice(5,7))-1;render();save();note(Object.keys(imported).length+' data(s) adicionada(s) à seleção.');}
  catch(error){note(error.message);}
 };
 const passwordScope=()=>bound?JSON.stringify([bound.year,bound.scope]):null;
 async function restorePassword(){
  const scope=passwordScope();if(!scope||typeof EduQRCredentials==='undefined')return;
  try{const saved=await EduQRCredentials.load(scope);if(scope!==passwordScope())return;$('rememberPassword').checked=!!saved;if(saved&&!$('password').value)$('password').value=saved;$('passwordStatus').textContent=saved?'Senha salva neste perfil do Chrome, compartilhada com o registro de aulas.':'A senha será usada somente nesta execução, a menos que marque Salvar senha neste Chrome.';}
  catch(error){$('passwordStatus').textContent=error.message;}
 }
 $('rememberPassword').onchange=async()=>{if(loading||!bound||$('rememberPassword').checked)return;try{await EduQRCredentials.forget(passwordScope());$('passwordStatus').textContent='Senha salva removida. A senha digitada vale somente para esta execução.';}catch(error){$('passwordStatus').textContent=error.message;}};
 $('forgetPassword').onclick=async()=>{if(loading)return;try{await EduQRCredentials.forget(passwordScope());$('rememberPassword').checked=false;$('password').value='';secret='';$('passwordStatus').textContent='Senha salva apagada deste perfil do Chrome.';}catch(error){$('passwordStatus').textContent=error.message;}};
 $('approveRetry').onclick=()=>finishRetry(true);
 $('cancelRetry').onclick=()=>finishRetry(false);
 $('stop').onclick=()=>{cancelled=true;finishRetry(false);secret='';$('password').value='';$('stop').disabled=true;note('Interrupção solicitada. Um envio já iniciado será apenas conferido.');};
 window.addEventListener('pagehide',()=>{cancelled=true;finishRetry(false);secret='';$('password').value='';});
 async function readPortal(){
  const tab=await chrome.tabs.get(sourceTab);if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br')throw Error('A aba do SIAGE foi fechada ou alterada.');
  const [reply]=await chrome.scripting.executeScript({target:{tabId:sourceTab},files:['scanner.js']});return reply?.result;
 }
 const inject=async(func,args)=>{const [reply]=await chrome.scripting.executeScript({target:{tabId:sourceTab},func,args:[args]});return reply?.result;};
 $('copyTimeDiagnostic').onclick=async()=>{
  if(loading)return;
  const status=$('timeDiagnosticStatus'),output=$('timeDiagnosticText');$('copyTimeDiagnostic').disabled=true;output.value='';output.hidden=true;
  try{
   if(!Number.isInteger(sourceTab)||sourceTab<=0)throw Error('Abra esta tela pelo ícone da extensão com a aba do SIAGE ativa.');
   const tab=await chrome.tabs.get(sourceTab);if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br')throw Error('A aba do SIAGE foi fechada ou alterada.');
   status.textContent='Lendo a estrutura do campo Tempo…';const result=await inject(readAttendanceTimeDiagnostic,{});
   if(!result?.ok)throw Error(result?.reason||'Não foi possível ler o campo Tempo.');
   output.value=JSON.stringify(result.diagnostic);output.hidden=false;
   try{await navigator.clipboard.writeText(output.value);status.textContent='Diagnóstico copiado. Volte à conversa e cole o texto.';}
   catch{output.focus();output.select();status.textContent='O diagnóstico está selecionado abaixo. Pressione Ctrl+C e cole o texto na conversa.';}
  }catch(error){status.textContent=error.message;}
  finally{$('copyTimeDiagnostic').disabled=loading;}
 };
 $('register').onclick=async()=>{
  if(loading||!bound)return;
  const context={...bound},planned=Object.entries(dates).map(([date,times])=>({date,times:[...times]}));
  if(!planned.length||planned.length>100||planned.some(row=>!row.times.length)){note('Selecione de 1 a 100 datas com pelo menos um tempo em cada data.');return;}
  loading=true;running=true;cancelled=false;results=[];render();
  try{
   await saveQueue;
   if(!$('password').value&&$('rememberPassword').checked)await restorePassword();
   secret=$('password').value;$('password').value='';if(!secret)throw Error('Informe a senha individual do professor.');
   if(!navigator.locks)throw Error('Abra a extensão no Google Chrome atualizado.');
   // Share the established write lock with lessons, including other extension windows.
   await navigator.locks.request('eduqr-siage-lesson-writes',{ifAvailable:true},async lease=>{
    if(!lease)throw Error('Há outro registro automático em andamento.');
    if(cancelled)throw Error('Automação interrompida pelo professor.');
    const status=await chrome.runtime.sendMessage({type:'EDUQR_GENERAL_STATUS'});if(status?.job?.status==='running')throw Error('Aguarde a consulta geral terminar.');
    if($('rememberPassword').checked)await EduQRCredentials.save(passwordScope(),secret);
    const journalKey='eduqrAttendanceJournal:'+JSON.stringify([context.year,context.scope,context.routeId]);
    const saved=await chrome.storage.local.get(journalKey),journal=saved[journalKey]||{};
    if(typeof journal!=='object'||Array.isArray(journal))throw Error('O histórico local não foi reconhecido. Confira os registros no SIAGE.');
    const dateOrder=$('dateOrder').value||null;
    note('Conferindo os registros da turma antes de iniciar…');
    const result=await EduQRAttendanceRunner.run({context,rows:planned,journal,dateOrder,cancelled:()=>cancelled,password:()=>secret,read:readPortal,
     control:request=>inject(automateAttendanceControl,request),navigate:request=>inject(paginateSiage,request),
     progress:state=>{$('progress').textContent='Conferindo frequências existentes · página '+state.page+(state.pageCount?' de '+state.pageCount:'')+' · '+state.records+' registro(s) lido(s)';},
     authorizeRetry:days=>requestRetry(days,planned,journal),
     record:async(date,entry)=>{journal[date]=entry;await chrome.storage.local.set({[journalKey]:JSON.parse(JSON.stringify(journal))});},
     report:async state=>{results=state.rows;selected();$('progress').textContent=state.registered+' data(s) registrada(s) · '+state.existing+' já registrada(s) · '+state.review+' para revisão'+(state.reason?' · '+state.reason:'');if(state.status==='running'){const item=state.rows[state.rows.length-1];if(item)note(display(item.date)+' · '+(states[item.status]||item.status)+'. A próxima data será iniciada automaticamente após a confirmação.');}}
    });
    note(result.status==='completed'?'Execução concluída. Para continuar, abra Frequência da próxima turma no SIAGE e clique em Atualizar turma.':result.reason||'Execução interrompida. Confira o SIAGE.');
   });
  }catch(error){note(error.message);$('progress').textContent='Execução interrompida. Tentativas sem confirmação não serão reenviadas automaticamente.';}
  finally{finishRetry(false);secret='';$('password').value='';loading=false;running=false;render();}
 };
 document.querySelector('.module-nav').addEventListener('click',async event=>{
  const link=event.target.closest('a');if(!link)return;
  if(loading){event.preventDefault();note(running?'Aguarde o registro terminar ou clique em Interromper antes de trocar de área.':'Aguarde a identificação da turma terminar antes de trocar de área.');return;}
  if(pendingWrites){event.preventDefault();try{await saveQueue;location.assign(link.href);}catch{note('A seleção ainda não foi salva. Altere a seleção para tentar salvar novamente antes de trocar de área.');}}
 },true);
 identify();
})();
