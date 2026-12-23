/* Frequency selection per open class. Only scanner.js is injected, read-only. */
(function(){
 'use strict';
 const P=EduQRAttendancePlan,$=id=>document.getElementById(id);
 const months=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
 const sourceTab=Number(new URL(location.href).searchParams.get('siageTab'));
 const today=new Date(),pad=n=>String(n).padStart(2,'0');
 const todayISO=today.getFullYear()+'-'+pad(today.getMonth()+1)+'-'+pad(today.getDate());
 let bound=null,dates={},defaults=[],month=today.getMonth(),loading=false,saveQueue=Promise.resolve(),revision=0,pendingWrites=0;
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
   bound=next;dates=restored;revision++;
   $('classLabel').textContent=scan.context.label+' · '+scan.context.subject+' · '+scan.year;
   $('draftStatus').textContent='Seleção separada por turma e ano letivo, salva neste Chrome.';
   note('Turma identificada. Marque os tempos e os dias no calendário. O envio ao SIAGE ainda está em desenvolvimento.');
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
 document.querySelector('.module-nav').addEventListener('click',async event=>{
  const link=event.target.closest('a');if(!link)return;
  if(loading){event.preventDefault();note('Aguarde a identificação da turma terminar antes de trocar de área.');return;}
  if(pendingWrites){event.preventDefault();try{await saveQueue;location.assign(link.href);}catch{note('A seleção ainda não foi salva. Altere a seleção para tentar salvar novamente antes de trocar de área.');}}
 },true);
 identify();
})();
