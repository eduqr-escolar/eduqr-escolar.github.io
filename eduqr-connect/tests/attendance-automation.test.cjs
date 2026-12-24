const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const root=path.join(__dirname,'..'),readFile=file=>fs.readFileSync(path.join(root,file),'utf8'),scanner=readFile('scanner.js');
const base='/diario/minhas-turmas/listagem-turmas/turma/test-frequency/frequencia';
const header='<a>Ano Letivo: 2026 - TESTE</a>',heading='<h4>Ensino Médio - 3ª Série D</h4><div><strong>Componente Curricular:</strong> Sociologia</div>';
let hash=2166136261;for(const ch of 'Ano Letivo: 2026 - TESTE')hash=Math.imul(hash^ch.charCodeAt(0),16777619);
const context={year:2026,scope:(hash>>>0).toString(16),routeId:'test-frequency'};
const pause=()=>new Promise(resolve=>setImmediate(resolve));
async function settle(){for(let n=0;n<15;n++)await pause();}
function portal({readonly=false,native=false,missingPeriod=false,missingTime=false,noResult=false,typedRejected=false,selectionDelay=0,calendarDropdown=false,withCalendar=true,optionShape='native',ignoreTimeClick=false,modalHidesBackground=false}={}){
 const dom=new JSDOM('',{url:'https://professor.see.pb.gov.br'+base,runScripts:'outside-only'}),w=dom.window,d=w.document;
 // aria-hidden/inert change accessibility/interaction, not layout geometry.
 w.Element.prototype.getClientRects=function(){return this.closest('[hidden]')||this.type==='hidden'?[]:[{width:20,height:20}];};
 w.setTimeout=fn=>setTimeout(fn,0);
 const state={rows:[{date:'16/12/2026',times:[1]}],saves:0,confirms:0,opens:0,periodEvents:0,rosterClicks:0,dateEvents:0,pending:null,delay:0,saveTargets:[],selected:[],calendarSelections:0,typedRejections:0,selectingDate:false,timeClicks:[]};
 function list(){
  w.history.replaceState({},'',base);d.body.innerHTML=header+heading+'<h2>Frequência</h2><button id="open">Registrar Frequência</button><input placeholder="dd/mm/aaaa"><div>Exibindo '+state.rows.length+' de '+state.rows.length+' registros<table><thead><tr>'+['Data','Período','Tempo','Presença','Responsável','Ações'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+state.rows.map(row=>'<tr><td>'+row.date+'</td><td>4º Período</td><td>'+row.times.map(t=>t+'º Tempo').join(', ')+'</td><td>100,00 %</td><td>NOME-FICTICIO</td><td></td></tr>').join('')+'</tbody></table></div>';
  d.getElementById('open').onclick=()=>{state.opens++;form();};
 }
 function form(){
  w.history.replaceState({},'',base+'/cadastrar');state.selected=[];
  d.body.innerHTML=header+'<form><h4>Informações Sobre a Aula</h4><div class="ui-calendar"><label>Data</label><input id="date" placeholder="dd/mm/aaaa" '+(readonly?'readonly':'')+'><button id="datePicker" type="button">Calendário</button></div><label for="period">Período</label><select id="period"><option value="">Selecione</option><option value="4">4º Período</option></select>'+
   (native?'<select multiple id="mutiselect-tempo">'+Array.from({length:9},(_,n)=>'<option value="'+(n+1)+'">'+(n+1)+'º Tempo</option>').join('')+'</select>':'<div id="mutiselect-tempo"><label class="ui-multiselect-label">Selecione</label><ul hidden>'+Array.from({length:9},(_,n)=>'<li role="option"><input type="checkbox"><span role="checkbox" aria-checked="false"></span><span>'+(n+1)+'º Tempo</span></li>').join('')+'<li role="option"><input type="checkbox"><span>Contraturno</span></li></ul></div>')+
   '<table><tbody><tr><td>ESTUDANTE-FICTICIO</td><td><input class="presence" type="checkbox" checked></td><td><input class="presence" type="checkbox" checked></td></tr></tbody></table><button type="button" id="save">Salvar</button><button type="button">Cancelar</button></form>';
  d.getElementById('date').oninput=()=>{state.dateEvents++;if(typedRejected&&!state.selectingDate){state.typedRejections++;d.getElementById('date').value='';return;}if(!missingPeriod)w.setTimeout(()=>{const select=d.getElementById('period');if(select)select.value='4';});};
  d.getElementById('period').onchange=()=>state.periodEvents++;
  d.querySelectorAll('.presence').forEach(input=>input.onclick=()=>state.rosterClicks++);
  if(native)d.getElementById('mutiselect-tempo').onchange=()=>{state.selected=[...d.getElementById('mutiselect-tempo').selectedOptions].map(o=>Number(o.value));};
  else if(optionShape==='observed'){
   // Structure supplied by the professor's real selector diagnostic (80 nodes):
   // no native checkboxes/ARIA on options; each box lives inside p-multiselectitem.
   const old=d.getElementById('mutiselect-tempo'),widget=d.createElement('p-multiselect');widget.id='mutiselect-tempo';
   widget.innerHTML='<div class="ui-multiselect ui-widget ui-state-default ui-corner-all"><div class="ui-helper-hidden-accessible"><input type="text" readonly role="listbox" aria-expanded="false"></div><div class="ui-multiselect-label-container"><span class="ui-multiselect-label ui-corner-all">Selecione</span></div><div class="ui-multiselect-trigger"><span class="pi pi-chevron-down"></span></div><div class="ui-multiselect-panel ui-widget ui-widget-content" hidden><div class="ui-multiselect-header"><input type="text" role="textbox"><a class="ui-multiselect-close"><span class="pi pi-times"></span></a></div><div class="ui-multiselect-items-wrapper"><ul class="ui-multiselect-items ui-multiselect-list" role="listbox"><cdk-virtual-scroll-viewport><div class="cdk-virtual-scroll-content-wrapper">'+Array.from({length:10},(_,index)=>{const label=index===9?'Contraturno':(index+1)+'º Tempo';return '<p-multiselectitem><li class="ui-multiselect-item ui-corner-all" tabindex="0" aria-label="'+label+'"><div class="ui-chkbox ui-widget"><div class="ui-chkbox-box ui-widget ui-corner-all ui-state-default"><span class="ui-chkbox-icon ui-clickable"></span></div></div><span>'+label+'</span></li></p-multiselectitem>';}).join('')+'</div><div class="cdk-virtual-scroll-spacer"></div></cdk-virtual-scroll-viewport></ul></div></div></div>';
   old.replaceWith(widget);const label=widget.querySelector('.ui-multiselect-label'),panel=widget.querySelector('.ui-multiselect-panel'),selection=new Set();
   label.onclick=()=>{panel.hidden=!panel.hidden;widget.querySelector('[aria-expanded]').setAttribute('aria-expanded',String(!panel.hidden));};
   widget.querySelector('.ui-multiselect-close').onclick=()=>{panel.hidden=true;widget.querySelector('[aria-expanded]').setAttribute('aria-expanded','false');};
   widget.querySelectorAll('li').forEach((item,index)=>{item.querySelector('.ui-chkbox-box').onclick=event=>{event.stopPropagation();state.timeClicks.push(index+1);if(ignoreTimeClick)return;const time=index+1;if(selection.has(time))selection.delete(time);else selection.add(time);state.selected=[...selection].sort((a,b)=>a-b);label.textContent=state.selected.length?state.selected.map(t=>t+'º Tempo').join(', '):'Selecione';};});
  }
  else{
   const widget=d.getElementById('mutiselect-tempo'),label=widget.querySelector('.ui-multiselect-label'),panel=widget.querySelector('ul');
   label.onclick=()=>panel.hidden=!panel.hidden;
   const selection=new Set();
   widget.querySelectorAll('li').forEach((li,index)=>{
    if(missingTime&&index===8){li.remove();return;}
    if(index<9&&optionShape==='aria'){li.querySelector('input').type='text';li.querySelector('input').setAttribute('aria-checked','false');li.querySelector('[role="checkbox"]').remove();}
    if(index<9&&['label','sibling'].includes(optionShape)){
     li.innerHTML=(optionShape==='sibling'?'<input type="text" readonly>':'')+'<label>'+(index+1)+'º Tempo</label>';
     if(optionShape==='sibling'){const container=d.createElement('div');container.innerHTML=li.innerHTML;li.replaceWith(container);li=container;}
    }
    li.onclick=()=>{
     if(ignoreTimeClick)return;
     const time=index+1;if(selection.has(time))selection.delete(time);else selection.add(time);
     const input=li.querySelector('input[type="checkbox"]');if(input)input.checked=selection.has(time);
     li.querySelector('[role="checkbox"],[aria-checked]')?.setAttribute('aria-checked',String(selection.has(time)));
     state.selected=[...selection].sort((a,b)=>a-b);label.textContent=state.selected.length?state.selected.map(t=>t+'º Tempo').join(', '):'Selecione';
    };
   });
  }
  d.getElementById('datePicker').onclick=()=>{
   let month=11;const names=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
   const cal=d.createElement('div');cal.className='ui-datepicker';d.querySelector('form').append(cal);
   function draw(){
    cal.innerHTML=(calendarDropdown?'<select class="ui-datepicker-month">'+names.map((name,index)=>'<option '+(index===month?'selected':'')+'>'+name+'</option>').join('')+'</select><select class="ui-datepicker-year"><option>2025</option><option selected>2026</option></select>':'<span class="ui-datepicker-month">'+names[month]+'</span><span class="ui-datepicker-year">2026</span>')+'<button type="button" class="ui-datepicker-prev">Anterior</button><button type="button" class="ui-datepicker-next">Próximo</button><table><tbody><tr>'+Array.from({length:31},(_,n)=>'<td><a>'+String(n+1)+'</a></td>').join('')+'</tr></tbody></table>';
    cal.querySelector('.ui-datepicker-prev').onclick=()=>{month--;draw();};cal.querySelector('.ui-datepicker-next').onclick=()=>{month++;draw();};
    cal.querySelectorAll('td a').forEach((a,index)=>a.onclick=()=>{
     const date=String(index+1).padStart(2,'0')+'/'+String(month+1).padStart(2,'0')+'/2026';state.calendarSelections++;d.getElementById('date').value='';
     function commit(ticks){if(ticks){w.setTimeout(()=>commit(ticks-1));return;}const input=d.getElementById('date');input.value=date;state.selectingDate=true;input.dispatchEvent(new w.Event('input',{bubbles:true}));state.selectingDate=false;}
     commit(selectionDelay);cal.remove();
    });
   }draw();
  };
  if(!withCalendar)d.getElementById('datePicker').remove();
  d.getElementById('save').onclick=()=>{
   state.saves++;assert.equal(state.rosterClicks,0);assert.ok([...d.querySelectorAll('.presence')].every(el=>el.checked));
   const planned={date:d.getElementById('date').value,times:[...state.selected]};state.saveTargets.push(planned);
   if(modalHidesBackground){const background=d.createElement('div');background.setAttribute('aria-hidden','true');background.setAttribute('inert','');background.append(...d.body.childNodes);d.body.append(background);}
   const dialog=d.createElement('div');dialog.setAttribute('role','dialog');dialog.innerHTML='<h2>Atenção!</h2><p>Faz-se necessária a confirmação da sua senha para concluir o lançamento do registro!</p><label>Senha</label><input type="password" placeholder="Digite a senha"><button type="button" disabled>Confirmar</button>';d.body.append(dialog);
   dialog.querySelector('input').oninput=()=>w.setTimeout(()=>dialog.querySelector('button').disabled=false);
   dialog.querySelector('button').onclick=()=>{assert.equal(dialog.querySelector('input').value,'senha-ficticia');state.confirms++;state.pending=planned;state.delay=3;list();const success=d.createElement('div');success.setAttribute('role','dialog');success.textContent='Operação Realizada com Sucesso!';success.id='success';d.body.append(success);};
  };
 }
 function scan(){
  if(state.pending){if(state.delay--<=0){if(!noResult)state.rows.push(state.pending);state.pending=null;list();}else if(state.delay===1)d.getElementById('success')?.remove();}
  return JSON.parse(JSON.stringify(w.eval(scanner)));
 }
 // Evaluate the injected function without its CommonJS export statement.
 const source=readFile('attendance-controls.js').split("if(typeof module==='object'")[0];
 const control=async request=>w.eval('('+source+')')(request);
 list();return {dom,w,d,state,list,form,scan,control};
}
(async()=>{
 for(const native of [false,true]){
  const p=portal({native}),request={...context,displayDate:'17/12/2026',times:[2,9]};
  assert((await p.control({...request,action:'open'})).ok);assert((await p.control({...request,action:'date'})).ok);request.period=4;
  assert((await p.control({...request,action:'times'})).ok);assert.equal(p.state.periodEvents,0);assert.deepEqual(p.state.selected,[2,9]);
  assert((await p.control({...request,action:'save'})).ok);const scan=p.scan();assert.equal(scan.login,false);assert.equal(scan.screen,'attendance-form');assert.equal(scan.blockingDialog,true);
  assert((await p.control({...request,action:'password',password:'senha-ficticia'})).pending);assert.equal(p.state.saves,1);assert.equal(p.state.confirms,1);assert.equal(p.state.rosterClicks,0);p.dom.window.close();
 }
 const overlay=portal({modalHidesBackground:true,optionShape:'observed'}),overlayRequest={...context,displayDate:'17/12/2026',times:[1,2],period:4};
 for(const action of ['open','date','times','save'])assert.equal((await overlay.control({...overlayRequest,action})).ok,true);
 const overlayConfirmed=await overlay.control({...overlayRequest,action:'password',password:'senha-ficticia'});assert.equal(overlayConfirmed.ok,true,overlayConfirmed.reason);assert.equal(overlay.state.confirms,1);assert.equal(overlay.state.rosterClicks,0);overlay.dom.window.close();
 for(const change of ['account','year','route','date','period','times']){
  const guarded=portal({modalHidesBackground:true,optionShape:'observed'});
  for(const action of ['open','date','times','save'])assert.equal((await guarded.control({...overlayRequest,action})).ok,true);
  const background=guarded.d.querySelector('[inert]');
  if(change==='account')background.querySelector('a').textContent='Ano Letivo: 2026 - OUTRA-CONTA';
  if(change==='year')background.querySelector('a').textContent='Ano Letivo: 2027 - TESTE';
  if(change==='route')guarded.w.history.replaceState({},'',base.replace('test-frequency','other')+'/cadastrar');
  if(change==='date')guarded.d.getElementById('date').value='18/12/2026';
  if(change==='period')guarded.d.getElementById('period').value='';
  if(change==='times')guarded.d.querySelector('.ui-multiselect-label').textContent='3º Tempo';
  const denied=await guarded.control({...overlayRequest,action:'password',password:'senha-ficticia'});assert.equal(denied.ok,false,change);assert.equal(guarded.state.confirms,0);assert.equal(guarded.d.querySelector('input[type="password"]').value,'');guarded.dom.window.close();
 }
 const changedDuringPassword=portal({modalHidesBackground:true,optionShape:'observed'});
 for(const action of ['open','date','times','save'])await changedDuringPassword.control({...overlayRequest,action});
 changedDuringPassword.d.querySelector('input[type="password"]').addEventListener('input',()=>{changedDuringPassword.d.querySelector('[inert] a').textContent='Ano Letivo: 2026 - OUTRA-CONTA';});
 assert.equal((await changedDuringPassword.control({...overlayRequest,action:'password',password:'senha-ficticia'})).ok,false);assert.equal(changedDuringPassword.state.confirms,0);changedDuringPassword.dom.window.close();
 const readonly=portal({readonly:true,calendarDropdown:true}),request={...context,displayDate:'17/11/2026',times:[1],period:4};await readonly.control({...request,action:'open'});assert((await readonly.control({...request,action:'date'})).ok);assert.equal(readonly.d.getElementById('date').value,'17/11/2026');readonly.dom.window.close();
 const masked=portal({typedRejected:true,selectionDelay:4});await masked.control({...request,action:'open'});assert((await masked.control({...request,action:'date'})).ok);assert.equal(masked.state.calendarSelections,1);assert.equal(masked.state.typedRejections,0);assert.equal(masked.state.periodEvents,0);assert.equal(masked.d.getElementById('date').value,request.displayDate);masked.dom.window.close();
 const editable=portal({withCalendar:false});await editable.control({...request,action:'open'});assert((await editable.control({...request,action:'date'})).ok);assert.equal(editable.state.calendarSelections,0);editable.dom.window.close();
 const discarded=portal({typedRejected:true,withCalendar:false});await discarded.control({...request,action:'open'});assert.equal((await discarded.control({...request,action:'date'})).ok,false);assert.equal(discarded.state.saves,0);discarded.dom.window.close();
 const bad=portal(),r={...context,displayDate:'17/12/2026',times:[1],period:4};await bad.control({...r,action:'open'});await bad.control({...r,action:'date'});await bad.control({...r,action:'times'});
 bad.d.getElementById('date').value='18/12/2026';assert.equal((await bad.control({...r,action:'save'})).ok,false);assert.equal(bad.state.saves,0);bad.d.getElementById('date').value=r.displayDate;
 assert.equal((await bad.control({...r,scope:'other',action:'save'})).ok,false);assert.equal((await bad.control({...r,routeId:'other',action:'save'})).ok,false);bad.dom.window.close();
 const unavailable=portal({missingTime:true});await unavailable.control({...r,action:'open'});await unavailable.control({...r,action:'date'});assert.equal((await unavailable.control({...r,times:[9],action:'times'})).ok,false);assert.equal(unavailable.state.saves,0);unavailable.dom.window.close();
 const missingPeriod=portal({missingPeriod:true});await missingPeriod.control({...r,action:'open'});assert.equal((await missingPeriod.control({...r,action:'date'})).ok,false);assert.equal(missingPeriod.state.periodEvents,0);assert.equal(missingPeriod.state.saves,0);missingPeriod.dom.window.close();
 for(const shape of ['aria','label','sibling','observed']){
  const custom=portal({optionShape:shape}),planned={...r,times:[1,2]};await custom.control({...planned,action:'open'});await custom.control({...planned,action:'date'});const selected=await custom.control({...planned,action:'times'});assert.equal(selected.ok,true,shape+': '+selected.reason);assert.deepEqual(custom.state.selected,[1,2]);assert.equal(custom.state.rosterClicks,0);assert.equal((await custom.control({...planned,action:'times'})).ok,true);assert.deepEqual(custom.state.selected,[1,2]);custom.dom.window.close();
 }
 for(const times of [[1],[1,9],[1,2,3,4,5,6,7,8,9]]){
  const observed=portal({optionShape:'observed'}),planned={...r,times};await observed.control({...planned,action:'open'});await observed.control({...planned,action:'date'});
  assert.equal(observed.d.querySelectorAll('#mutiselect-tempo input[type="checkbox"]').length,0);
  assert.equal((await observed.control({...planned,action:'times'})).ok,true);assert.deepEqual(observed.state.timeClicks,times);assert.deepEqual(observed.state.selected,times);assert.equal(observed.d.querySelector('.ui-multiselect-panel').hidden,true);
  assert.equal((await observed.control({...planned,action:'times'})).ok,true);assert.deepEqual(observed.state.timeClicks,times);assert.equal(observed.state.rosterClicks,0);observed.dom.window.close();
 }
 const ignoredObserved=portal({optionShape:'observed',ignoreTimeClick:true});await ignoredObserved.control({...r,action:'open'});await ignoredObserved.control({...r,action:'date'});assert.equal((await ignoredObserved.control({...r,action:'times'})).ok,false);assert.deepEqual(ignoredObserved.state.timeClicks,[1]);assert.equal(ignoredObserved.state.saves,0);ignoredObserved.dom.window.close();
 const ambiguous=portal({optionShape:'observed'});await ambiguous.control({...r,action:'open'});await ambiguous.control({...r,action:'date'});const box=ambiguous.d.querySelector('.ui-chkbox-box');box.parentElement.append(box.cloneNode(true));assert.equal((await ambiguous.control({...r,action:'times'})).ok,false);assert.equal(ambiguous.state.timeClicks.length,0);ambiguous.dom.window.close();
 const ignored=portal({optionShape:'label',ignoreTimeClick:true});await ignored.control({...r,action:'open'});await ignored.control({...r,action:'date'});assert.equal((await ignored.control({...r,action:'times'})).ok,false);assert.equal(ignored.state.saves,0);ignored.dom.window.close();
 console.log('PASS: observed new-frequency/date/automatic-period/multiple-times/save/password DOM, native/custom selectors, readonly date/calendar, no roster writes and context/date/missing-time guards.');
 const ui=new JSDOM(readFile('attendance.html'),{url:'chrome-extension://test/attendance.html?siageTab=7',runScripts:'outside-only'}),w=ui.window,d=w.document,p=portal({optionShape:'observed',modalHidesBackground:true}),storage={},journalWrites=[];
 let leaseAvailable=true;
 Object.defineProperty(w.navigator,'locks',{value:{request:async(name,options,callback)=>{assert.equal(name,'eduqr-siage-lesson-writes');return callback(leaseAvailable?{name}:null);}}});
 w.chrome={tabs:{get:async()=>({url:p.w.location.href})},runtime:{sendMessage:async()=>({})},storage:{session:{get:async()=>({})},local:{get:async key=>({[key]:storage[key]}),set:async entries=>{Object.assign(storage,JSON.parse(JSON.stringify(entries)));for(const [key,value] of Object.entries(entries))if(key.startsWith('eduqrAttendanceJournal:'))journalWrites.push(JSON.parse(JSON.stringify(value)));}}},scripting:{executeScript:async request=>{
  if(request.files){assert.deepEqual(Array.from(request.files),['scanner.js']);return [{result:p.scan()}];}
  assert.ok(['automateAttendanceControl','paginateSiage'].includes(request.func.name));return [{result:await p.w.eval('('+request.func.toString()+')')(request.args[0])}];
 }}};
 w.EduQRCredentials={load:async scope=>{assert.equal(scope,JSON.stringify([2026,context.scope]));return null;},save:async()=>{throw Error('Credential saving requires opt-in');}};
 for(const file of ['core.js','batch.js','pagination.js','automation.js','attendance-controls.js','attendance-runner.js','attendance-plan.js','attendance.js','module-navigation.js'])w.eval(readFile(file));
 await settle();assert.match(d.getElementById('classLabel').textContent,/3ª Série D/);
 d.getElementById('pasteText').value='DATA\tTEMPOS\n16/12/2026\t1,2\n17/12/2026\t3,9';d.getElementById('importDates').click();await settle();
 d.getElementById('password').value='senha-ficticia';await d.getElementById('register').onclick();
 assert.match(d.getElementById('notice').textContent,/Execução concluída/);assert.equal(p.state.saves,2);assert.equal(p.state.confirms,2);assert.deepEqual(p.state.saveTargets,[{date:'16/12/2026',times:[2]},{date:'17/12/2026',times:[3,9]}]);
 assert.equal(p.state.rosterClicks,0);assert.equal(p.state.periodEvents,0);assert.equal(d.getElementById('password').value,'');assert.ok(!JSON.stringify(storage).includes('senha-ficticia'));assert.ok(journalWrites.some(j=>j['2026-12-16']?.status==='saving'));assert.match(d.getElementById('progress').textContent,/2 data\(s\) registrada/);
 d.getElementById('password').value='senha-ficticia';await d.getElementById('register').onclick();assert.equal(p.state.saves,2);assert.match(d.getElementById('progress').textContent,/2 já registrada/);
 leaseAvailable=false;d.getElementById('password').value='senha-ficticia';await d.getElementById('register').onclick();assert.match(d.getElementById('notice').textContent,/outro registro automático/);assert.equal(p.state.saves,2);assert.equal(d.getElementById('password').value,'');
 leaseAvailable=true;let nativePrompts=0;w.confirm=()=>{nativePrompts++;throw Error('Native browser prompts must not be used for attendance retries');};
 const journalKey='eduqrAttendanceJournal:'+JSON.stringify([2026,context.scope,context.routeId]);
 async function beginRetry(date){
  d.getElementById('clearDates').click();await settle();
  storage[journalKey]={...(storage[journalKey]||{}),[date]:{status:'uncertain',times:[1,2],at:Date.now()}};
  d.getElementById('pasteText').value=date.split('-').reverse().join('/')+'\t1,2';d.getElementById('importDates').click();await settle();
  const opens=p.state.opens,saves=p.state.saves;d.getElementById('password').value='senha-ficticia';let completed=false;
  const completion=d.getElementById('register').onclick();completion.then(()=>completed=true);
  for(let n=0;n<200&&d.getElementById('retryReview').hidden;n++)await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(d.getElementById('retryReview').hidden,false,d.getElementById('notice').textContent);assert.equal(completed,false);
  assert.match(d.getElementById('retryDates').textContent,new RegExp(date.split('-').reverse().join('/')));
  assert.equal(d.getElementById('register').disabled,true);assert.equal(p.state.opens,opens);assert.equal(p.state.saves,saves);assert.equal(storage[journalKey][date].status,'uncertain');assert.equal(nativePrompts,0);
  return {completion};
 }
 let retry=await beginRetry('2026-12-18');d.getElementById('cancelRetry').click();await retry.completion;
 assert.equal(p.state.saves,2);assert.equal(storage[journalKey]['2026-12-18'].status,'uncertain');assert.equal(d.getElementById('retryReview').hidden,true);assert.equal(d.getElementById('password').value,'');
 retry=await beginRetry('2026-12-18');d.getElementById('approveRetry').click();await retry.completion;
 assert.equal(p.state.saves,3);assert.equal(storage[journalKey]['2026-12-18'].status,'registered');assert.match(d.getElementById('notice').textContent,/Execução concluída/);
 retry=await beginRetry('2026-12-19');p.state.rows.push({date:'19/12/2026',times:[1,2]});p.list();d.getElementById('approveRetry').click();await retry.completion;
 assert.equal(p.state.saves,3,'Rechecking after inline approval must detect a record that appeared while waiting');assert.equal(storage[journalKey]['2026-12-19'].status,'existing');
 retry=await beginRetry('2026-12-20');d.getElementById('stop').click();await retry.completion;
 assert.equal(p.state.saves,3);assert.equal(storage[journalKey]['2026-12-20'].status,'uncertain');assert.equal(d.getElementById('retryReview').hidden,true);assert.equal(d.getElementById('password').value,'');assert.equal(nativePrompts,0);
 console.log('PASS: inline retry approval waits without opening/saving or clearing history; cancel/stop preserve uncertainty, explicit approval continues, post-approval reread prevents duplicates, no native prompts and password erased.');
 ui.window.close();p.dom.window.close();console.log('PASS: full frequency UI + real scanner/control DOM simulation, missing-time-only writes, two sequential saves/passwords, delayed list refresh, positive date/all-times verification, durable journal, no plaintext storage and duplicate-free rerun.');
})().catch(error=>{console.error(error);process.exitCode=1;});
