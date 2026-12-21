/* Módulo SIAGE opcional. A previsão de horários nunca cria aulas realizadas. */
function connectDashboard(){
 const owner=user?.id;if(!owner)return;
 const host=$('view'),T=ConnectTimetable,C=SchoolCalendar;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const section=title=>{const n=el('section');n.append(el('h2',title));host.append(n);return n};
 const button=(title,fn,alt=false)=>{const b=el('button',title);b.type='button';if(alt)b.className='alt';b.onclick=fn;return b};
 const label=(text,input)=>{const n=el('label',text);n.append(input);return n};
 const option=(label,value)=>new Option(label,value);
 const dayNames=['','Segunda','Terça','Quarta','Quinta','Sexta'];
 const status=el('p');status.setAttribute('role','status');
 host.replaceChildren();const intro=section('Integração SIAGE · Beta');intro.append(el('p','Prepare registros para conferência. Nenhum dado é enviado ao SIAGE nesta versão.'),status);
 const actions=el('div');actions.className='connect-actions';actions.append(button('Preparar notas',()=>go('Notas')),button('Preparar aulas',()=>go('Registro de aulas')),button('Importar estudantes',()=>{uiPrefs.classMode='students';go('Turmas')},true));intro.append(actions);
 const linkHost=section('Vínculos de turmas com o SIAGE (Homologação)');mountConnectClassLinks(linkHost,owner,()=>EduQRClasses.list(db,owner).map(className=>({className,subject:EduQRClasses.subject(db,owner,className)})).filter(p=>p.subject),className=>ConnectAttendance.roster(EduQRSchool.students(db,owner),className));
 let data;try{data=T.load(localStorage,owner)}catch(e){status.textContent='Não foi possível acessar o horário local. Dados anteriores preservados. '+e.message;return}
 let period=['1','2','3','4'].includes(uiPrefs.connectPeriod)?uiPrefs.connectPeriod:'1';
 let classFilter='',subjectFilter='',monthFilter='';
 const calendar=section('Calendário letivo 2027');const stats=el('div');stats.className='grid'; const calendarStatus=el('p');
 const periodSelect=el('select');periodSelect.append(...['1','2','3','4'].map(p=>option(p+'º bimestre',p)));periodSelect.value=period;calendar.append(label('Bimestre',periodSelect),stats,calendarStatus);
 const schedule=section('Meu horário semanal');schedule.append(el('p','Cadastro por bimestre, salvo apenas neste navegador e nesta conta durante a beta. Use como planejamento; alterações não modificam notas, presenças ou aulas realizadas.'));
 const form=el('form');form.className='connect-form';
 const classSelect=el('select');classSelect.required=true;classSelect.append(option('Selecione',''),...turmas.map(t=>option(t,t)));
 const subject=el('select');subject.required=true;
 const linked=()=>EduQRClasses.selectSubject(subject,db,owner,classSelect.value,subject.value);linked();classSelect.onchange=linked;
 const weekday=el('select');weekday.append(...dayNames.slice(1).map((d,i)=>option(d,String(i+1))));
 const slot=el('input');slot.type='number';slot.min='1';slot.max='20';slot.step='1';slot.value='1';slot.required=true;
 const add=el('button','Adicionar horário');add.type='submit';add.disabled=!turmas.length;
 form.append(label('Turma',classSelect),label('Disciplina',subject),label('Dia da semana',weekday),label('Número da aula',slot),add);schedule.append(form);
 const weekly=el('div');weekly.className='lesson-scroll';schedule.append(weekly);
 const copier=el('div');copier.className='connect-form';const dest=el('select');const copyButton=button('Copiar horários para outro bimestre',()=>{try{commit(T.copyPeriod(data,period,dest.value),'Horários copiados. Confira antes de usar.')}catch(e){status.textContent=e.message}},true);copier.append(label('Bimestre de destino',dest),copyButton);schedule.append(copier);
 const exceptions=section('Feriados locais e suspensões');exceptions.append(el('p','Informe somente dias sem aulas confirmados pela escola. O calendário estadual permanece inalterado.'));
 const exForm=el('form');exForm.className='connect-form';const exDate=el('input');exDate.type='date';exDate.min='2027-01-01';exDate.max='2027-12-31';exDate.required=true;
 const reason=el('input');reason.maxLength=100;reason.required=true;reason.placeholder='Motivo';
 const exAdd=el('button','Adicionar dia sem aulas');exAdd.type='submit';exForm.append(label('Data',exDate),label('Motivo',reason),exAdd);exceptions.append(exForm);const exList=el('div');exceptions.append(exList);
 const attendanceHost=section('Controle de frequência');attendanceHost.id='connectAttendanceSection';const attendanceBody=el('div');attendanceHost.append(attendanceBody);const attendanceRefresh=mountConnectAttendance(attendanceBody,owner,()=>T.suggest(data,period,C,turmas));attendanceHost.append(button('Atualizar datas da chamada',()=>attendanceRefresh(),true));
 const syncHost=section('Sincronização entre dispositivos (Homologação)');mountConnectSync(syncHost,owner);
 const historyHost=section('Histórico de preparações');mountConnectHistory(historyHost,owner);
 const forecast=section('Previsão de aulas');forecast.append(el('p','Datas sugeridas pelo horário e calendário. Não são aulas ministradas. Eventos especiais devem ser conferidos pelo professor.'));
 const filters=el('div');filters.className='connect-form';const cFilter=el('select'),sFilter=el('select'),mFilter=el('select');filters.append(label('Turma',cFilter),label('Disciplina',sFilter),label('Mês',mFilter));forecast.append(filters);const forecastStats=el('p'),forecastList=el('div');forecastList.className='lesson-scroll connect-forecast';const batchHost=el('div');forecast.append(forecastStats,forecastList,batchHost);
 function commit(next,message){if(user?.id!==owner)return;data=T.save(localStorage,owner,next);status.textContent=message;draw()}
 function cell(tr,tag,content){const c=el(tag);if(typeof content==='string')c.textContent=content;else c.append(content);tr.append(c);return c}
 function table(headers){const t=el('table');t.className='lesson-table';const head=el('thead'),r=el('tr'),body=el('tbody');headers.forEach(h=>cell(r,'th',h));head.append(r);t.append(head,body);return {t,body}}
 function draw(){
  const ds=C.days(2027,period),blocked=new Set(data.exclusions.map(x=>x.date)),instructional=ds.filter(d=>d.instructional);
  stats.replaceChildren();for(const [k,v] of [['Dias letivos estaduais',instructional.length],['Dias disponíveis',instructional.filter(d=>!blocked.has(d.date)).length],['Horários por semana',data.entries.filter(e=>e.period===period).length]]){const n=el('div',k);n.className='stat';n.append(el('b',String(v)));stats.append(n)}
  calendarStatus.textContent='Bimestre: '+ds[0]?.date.split('-').reverse().join('/')+' a '+ds.at(-1)?.date.split('-').reverse().join('/');
  dest.replaceChildren(...['1','2','3','4'].filter(p=>p!==period).map(p=>option(p+'º bimestre',p)));
  const entries=data.entries.filter(e=>e.period===period),slots=[...new Set(entries.map(e=>e.slot))].sort((a,b)=>a-b);weekly.replaceChildren();
  if(!slots.length)weekly.append(el('p','Nenhum horário cadastrado neste bimestre.'));
  else{const {t,body}=table(['Aula',...dayNames.slice(1)]);for(const n of slots){const r=el('tr');cell(r,'th',n+'ª');for(let d=1;d<=5;d++){const entry=entries.find(x=>x.slot===n&&x.weekday===d);if(!entry){cell(r,'td','—');continue}const box=el('div');box.append(el('strong',entry.className),el('p',entry.subject));const rm=button('Remover',()=>{try{if(confirm('Remover apenas este horário de planejamento?'))commit(T.remove(data,entry),'Horário removido.')}catch(e){status.textContent=e.message}},true);box.append(rm);cell(r,'td',box)}body.append(r)}weekly.append(t)}
  exList.replaceChildren();for(const x of data.exclusions.slice().sort((a,b)=>a.date.localeCompare(b.date))){const row=el('div');row.className='line';row.append(el('span',x.date.split('-').reverse().join('/')+' · '+x.reason),button('Remover',()=>{try{commit(T.removeExclusion(data,x.date),'Exceção removida.')}catch(e){status.textContent=e.message}},true));exList.append(row)}
  cFilter.replaceChildren(option('Todas',''),...Array.from(new Set(entries.filter(e=>turmas.includes(e.className)).map(e=>e.className))).sort().map(t=>option(t,t)));cFilter.value=classFilter;if(cFilter.value!==classFilter)classFilter='';
  sFilter.replaceChildren(option('Todas',''),...Array.from(new Set(entries.filter(e=>turmas.includes(e.className)).map(e=>e.subject))).sort().map(s=>option(s,s)));sFilter.value=subjectFilter;if(sFilter.value!==subjectFilter)subjectFilter='';
  const months=[...new Set(ds.map(x=>x.date.slice(0,7)))];mFilter.replaceChildren(option('Bimestre completo',''),...months.map(m=>option(ConnectMonthly.months[Number(m.slice(5))-1],m)));mFilter.value=monthFilter;if(mFilter.value!==monthFilter){monthFilter='';mFilter.value=''}
  drawForecast();
 }
 function drawForecast(){
  const all=T.suggest(data,period,C,turmas),filters={month:monthFilter,className:classFilter,subject:subjectFilter},rows=ConnectMonthly.filter(all,filters),totals=ConnectMonthly.summarize(rows,C.date());
  forecastStats.textContent=totals.total+' aula(s) prevista(s) · '+totals.elapsed+' com data já alcançada · '+totals.future+' futura(s) · '+totals.special+' em programação especial. Nenhum registro realizado foi criado.';
  mountConnectMonthly(batchHost,{year:2027,period,className:classFilter,subject:subjectFilter},all,filters,owner);
  forecastList.replaceChildren();if(!rows.length){forecastList.append(el('p','Cadastre horários ou ajuste os filtros.'));return}
  const {t,body}=table(['Data','Aula','Turma','Disciplina','Calendário']);for(const x of rows){const r=el('tr');for(const v of [x.date.split('-').reverse().join('/'),String(x.slot),x.className,x.subject,x.event+(x.special?' · Conferir':'')])cell(r,'td',v);body.append(r)}forecastList.append(t);
 }
 periodSelect.onchange=()=>{period=periodSelect.value;uiPrefs.connectPeriod=period;uiSave();draw()};
 cFilter.onchange=()=>{classFilter=cFilter.value;drawForecast()};sFilter.onchange=()=>{subjectFilter=sFilter.value;drawForecast()};mFilter.onchange=()=>{monthFilter=mFilter.value;drawForecast()};
 form.onsubmit=e=>{e.preventDefault();try{const t=classSelect.value,s=subject.value;if(!turmas.includes(t)||!s)throw Error('Selecione turma e disciplina.');if(EduQRClasses.subject(db,owner,t)&&EduQRClasses.subject(db,owner,t)!==s)throw Error('Disciplina não vinculada.');commit(T.add(data,{period,weekday:Number(weekday.value),slot:Number(slot.value),className:t,subject:s}),'Horário cadastrado.')}catch(err){status.textContent=err.message}};
 exForm.onsubmit=e=>{e.preventDefault();try{commit(T.addExclusion(data,exDate.value,reason.value.trim(),C),'Dia sem aulas incluído.');exForm.reset()}catch(err){status.textContent=err.message}};
 draw();
}
