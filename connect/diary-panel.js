/* Uma única aba do Painel, com rascunho de chamada por exceção. */
function connectDiaryView(){
 const owner=user?.id;if(!owner)return;
 const host=$('view'),D=ConnectDiary,A=ConnectAttendance,T=ConnectTimetable,C=SchoolCalendar;
 const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n};
 const button=(t,fn,alt=false)=>{const b=el('button',t);b.type='button';if(alt)b.className='alt';b.onclick=fn;return b};
 const label=(t,n)=>{const l=el('label',t);l.append(n);return l};
 const input=(v='',max=1000)=>{const n=el('input');n.value=v;n.maxLength=max;return n};
 const select=(values)=>{const n=el('select');values.forEach(([v,l])=>n.append(new Option(l,v)));return n};
 const fmt=d=>d.split('-').reverse().join('/');
 const roster=s=>A.roster(EduQRSchool.students(db,owner),s.className);
 const alive=()=>{if(user?.id!==owner||!body.isConnected)throw Error('A tela ou conta mudou.')};
 const F=()=>D.forecast(T,C,T.load(localStorage,owner),turmas);
 const state=()=>D.load(localStorage,owner),att=()=>A.load(localStorage,owner);
 const locked=async(key,fn)=>{alive();if(navigator.locks?.request)return navigator.locks.request(key,()=>{alive();return fn()});return fn()};
 host.innerHTML=panelTabs('siage');const panel=el('section');panel.id='connectDiaryToday';panel.className='siage-diary';
 panel.append(el('h2','SIAGE · Diário de classe'),el('p','Planeje as aulas e confira os registros locais de aula e frequência. Beta: sem consulta ou envio ao SIAGE oficial.'));
 const status=el('p');status.setAttribute('role','status');
 const cards=el('div');cards.className='grid siage-stats';const tabs=el('div');tabs.className='connect-actions';
 const body=el('div');const config=el('details');const configHost=el('div');config.append(el('summary','Configurar horários, calendário e ferramentas de integração'),configHost);
 panel.append(cards,tabs,status,body,config);host.append(panel);
 let screen='today',day=C.date(),period='1',classFilter='',subjectFilter='',dirty=false,editing=null,pendingClass='',pendingPeriod='',pendingKind='';
 const guard=()=>!dirty||confirm('Descartar alterações não salvas?');
 const notice=(s)=>status.textContent=s;
 function change(next){if(!guard())return;dirty=false;editing=null;screen=next;draw()}
 for(const [k,l] of [['today','Hoje'],['pending','Pendências'],['plan','Planejamento anual'],['portal','Conferência SIAGE']]){const b=button(l,()=>{if(k==='today'&&screen!=='today')day=C.date();change(k)},true);b.dataset.mode=k;tabs.append(b)}
 config.ontoggle=()=>{if(config.open&&!configHost.hasChildNodes())connectDashboard(configHost);if(!config.open&&!dirty)draw()};
 function stat(title,value){const n=el('div',title);n.className='stat';n.append(el('b',String(value)));return n}
 function counts(rows,h,a){return rows.reduce((n,r)=>{const x=D.status(h,a,r.scope);n.lesson+=+x.lesson;n.attendance+=+x.attendance;return n},{lesson:0,attendance:0})}
 function draw(){
  if(!body.isConnected)return;
  try{const f=F(),h=state(),a=att(),today=C.date(),now=f.filter(r=>r.date===today),n=counts(now,h,a),past=D.pending(f,h,a,today);
   cards.replaceChildren(stat('Aulas hoje',now.length),stat('Aulas confirmadas hoje',n.lesson),stat('Chamadas completas hoje',n.attendance),stat('Pendências anteriores locais',past.length));
   for(const b of tabs.children){const active=b.dataset.mode===screen;b.className=active?'':'alt';b.setAttribute('aria-pressed',String(active))}
   body.replaceChildren();
   if(!f.length){body.append(el('p','Cadastre o horário semanal nas configurações abaixo para gerar as datas letivas de 2027.'));body.append(button('Configurar horários',()=>{config.open=true;config.scrollIntoView({block:'start'})},true))}
   if(screen==='plan')planning(f,h);else if(screen==='portal')mountConnectPortalList(body,owner,F,()=>EduQRClasses.list(db,owner).map(className=>({className,subject:EduQRClasses.subject(db,owner,className)})).filter(p=>p.subject));else list(f,h,a,past);
  }catch(e){notice(e.message)}
 }
 function list(f,h,a,past){
  if(screen==='today'){
   const date=el('input');date.type='date';date.min='2027-01-01';date.max='2027-12-31';date.value=day.startsWith('2027-')?day:'';
   date.onchange=()=>{if(!guard()){date.value=day.startsWith('2027-')?day:'';return}day=date.value||C.date();dirty=false;editing=null;draw()};
   const row=el('div');row.className='connect-form';row.append(label('Data do diário',date),button('Voltar para hoje',()=>{if(!guard())return;day=C.date();dirty=false;editing=null;draw()},true),button('Atualizar',()=>{if(guard()){dirty=false;editing=null;draw()}},true));body.append(row);
   if(!day.startsWith('2027-'))body.append(el('p','O diário de 2027 estará disponível para confirmação nas datas letivas; o planejamento pode ser preenchido desde já.'));
  }else{
   body.append(el('p','Datas anteriores com aula ou frequência ainda não confirmada neste EduQR. Não representa a situação do SIAGE oficial.'));
   const row=el('div');row.className='connect-form';
   const cs=select([['','Todas as turmas'],...turmas.map(t=>[t,t])]);cs.value=pendingClass;
   const ps=select([['','Todos os bimestres'],...['1','2','3','4'].map(p=>[p,p+'º bimestre'])]);ps.value=pendingPeriod;
   const ks=select([['','Todas as pendências'],['lesson','Registro de aula'],['attendance','Frequência']]);ks.value=pendingKind;
   const apply=()=>{if(!guard()){cs.value=pendingClass;ps.value=pendingPeriod;ks.value=pendingKind;return}pendingClass=cs.value;pendingPeriod=ps.value;pendingKind=ks.value;dirty=false;editing=null;draw()};
   cs.onchange=ps.onchange=ks.onchange=apply;row.append(label('Turma',cs),label('Bimestre',ps),label('Tipo de pendência',ks));body.append(row);
  }
  const rows=screen==='pending'?past.filter(r=>(!pendingClass||r.className===pendingClass)&&(!pendingPeriod||r.scope.period===pendingPeriod)&&(!pendingKind||!D.status(h,a,r.scope)[pendingKind])):f.filter(r=>r.date===day);
  if(screen==='pending')body.append(el('p',rows.length+' pendência(s) no filtro.'));
  if(!rows.length){body.append(el('p',screen==='pending'?'Não há pendências locais anteriores neste filtro.':'Não há aulas previstas nesta data.'));return}
  for(const r of rows){
   const v=D.status(h,a,r.scope),card=el('article');card.className='siage-day-card';
   const header=el('div');header.append(el('strong',fmt(r.date)+' · '+r.slot+'ª aula · '+r.className),el('p',r.subject+(r.special?' · '+r.event:'')));
   const planned=D.find(h.plans,r.scope);const actual=D.find(h.lessons,r.scope);
   header.append(el('p',actual?.title||planned?.title||'Conteúdo ainda não planejado'));
   const badges=el('div');badges.className='siage-status';badges.append(el('span',v.lesson?'Aula confirmada':'Aula pendente'),el('span',v.attendance?'Frequência completa':'Frequência pendente'));badges.children[0].dataset.complete=String(v.lesson);badges.children[1].dataset.complete=String(v.attendance);
   card.append(header,badges);
   if(v.lesson||v.attendance){
    const actions=el('div');actions.className='connect-actions';
    if(v.lesson)actions.append(button('Preparar arquivo de aula',()=>prepareFile('lessons',[r.scope],card),true));
    if(v.attendance)actions.append(button('Preparar arquivo de frequência',()=>prepareFile('attendance',[r.scope],card),true));
    card.append(actions);
   }
   if(r.date>C.date())card.append(el('p','Data futura — disponível no planejamento.'));
   else card.append(button('Conferir aula e frequência',()=>{if(!guard())return;editing=r.scope;dirty=false;draw()},true));
   body.append(card);
   if(editing&&D.same(editing,r.scope))daily(card,r,h);
  }
 }
 async function prepareFile(kind,scopes,anchor){
  const s=scopes[0];if(anchor.dataset.preparing==='true')return;
  if(dirty){notice('Salve ou descarte as mudanças antes de preparar o arquivo.');return}
  const make=()=>kind==='lessons'?D.prepareLessons(state(),scopes,F(),C,ConnectWorkflows):A.prepare(att(),s,roster(s),C,F());
  try{
   alive();anchor.dataset.preparing='true';const p=make(),snapshot=JSON.stringify(p);
   const sameSnapshot=()=>{try{alive();return anchor.isConnected&&!dirty&&JSON.stringify(make())===snapshot}catch{return false}};
   const summary=kind==='lessons'?'Preparar '+p.rows.length+' aula(s) confirmada(s) de '+s.className+'?':(()=>{const n=A.summary(p.rows);return 'Preparar frequência de '+s.className+'? '+n.present+' presentes, '+n.absent+' faltas, '+n.missing+' sem matrícula.'})();
   const out=await connectPrepareDownload({p,owner,filename:'EduQR-Connect-'+(kind==='lessons'?'aula':'frequencia')+'-'+(scopes.length===1?s.date+'-A'+s.slot:'2027-B'+s.period+'-lote')+'.json',message:summary+' Revise no ambiente de conferência. Nenhum envio ao SIAGE.',isCurrent:sameSnapshot});
   if(!out.cancelled)notice('Arquivo preparado para conferência. Nenhum envio ao SIAGE.');
  }catch(e){notice(e.message)}finally{delete anchor.dataset.preparing}
 }
 function planning(f,h){
  const controls=el('div');controls.className='connect-form';
  const ps=select([['all','Ano inteiro'],...['1','2','3','4'].map(p=>[p,p+'º bimestre'])]);ps.value=period;
  const cs=select([['','Selecione a turma'],...turmas.map(t=>[t,t])]);cs.value=classFilter;
  const subjects=[...new Set(f.filter(r=>r.className===classFilter).map(r=>r.subject))];const ss=select([['','Todas as disciplinas'],...subjects.map(t=>[t,t])]);ss.value=subjectFilter;
  const onfilter=()=>{if(!guard()){ps.value=period;cs.value=classFilter;ss.value=subjectFilter;return}period=ps.value;if(classFilter!==cs.value){classFilter=cs.value;subjectFilter=''}else subjectFilter=ss.value;dirty=false;draw()};
  ps.onchange=cs.onchange=ss.onchange=onfilter;controls.append(label('Período',ps),label('Turma',cs),label('Disciplina',ss));body.append(controls);
  const rows=f.filter(r=>r.className===classFilter&&(period==='all'||r.scope.period===period)&&(!subjectFilter||r.subject===subjectFilter));
  if(!rows.length){body.append(el('p','Selecione uma turma com horário cadastrado para preencher os conteúdos por aula.'));return}
  body.append(el('p',rows.length+' aula(s) previstas · '+rows.filter(r=>D.find(h.plans,r.scope)).length+' planejada(s). A metodologia padrão é Aula dialogada; poderá ser alterada na conferência.'));
  const form=el('form'),wrap=el('div');wrap.className='lesson-scroll';const edits=[];
  for(const r of rows){
    const old=D.find(h.plans,r.scope)||D.defaults(),actual=D.find(h.lessons,r.scope),field=input(actual?.title||old.title);field.placeholder='Conteúdo / objeto de conhecimento';field.disabled=!!actual;
    const row=el('div');row.className='siage-plan-row';row.append(label(fmt(r.date)+' · '+r.slot+'ª aula · '+r.subject,field));if(actual)row.append(el('small','Aula confirmada'));
    field.oninput=()=>{dirty=true};if(!actual)edits.push({r,old,field});wrap.append(row)
  }
  const bulk=el('details');bulk.className='siage-bulk';bulk.append(el('summary','Preencher vários conteúdos de uma vez'));
  const paste=el('textarea');paste.rows=5;paste.placeholder='Um conteúdo por linha';paste.maxLength=500000;
  const preview=el('div');preview.setAttribute('role','status');
  const draftRows=()=>edits.map(x=>({scope:x.r.scope,title:x.field.value,confirmed:false}));
  let proposal=null,signature='';
  const accept=button('Aplicar ao rascunho',()=>{
   try{
    if(!proposal||signature!==JSON.stringify(draftRows())||new Set(rows.map(r=>r.subject)).size!==1)throw Error('O planejamento mudou. Gere outra prévia.');
    for(const x of proposal){const target=edits.find(z=>D.same(z.r.scope,x.scope));if(!target||target.field.value.trim())throw Error('Uma aula não está mais vazia. Gere nova prévia.')}
    for(const x of proposal){edits.find(z=>D.same(z.r.scope,x.scope)).field.value=x.title}
    dirty=true;proposal=null;accept.disabled=true;preview.replaceChildren(el('p','Conteúdos aplicados somente ao formulário. Confira e clique em Salvar planejamento.'));paste.value='';
   }catch(e){preview.textContent=e.message}
  },true);accept.disabled=true;
  const generate=button('Visualizar distribuição',()=>{
   proposal=null;accept.disabled=true;preview.replaceChildren();
   try{
    if(new Set(rows.map(r=>r.subject)).size!==1)throw Error('Selecione uma disciplina para distribuir os conteúdos.');
    const draft=draftRows();proposal=D.previewFill(draft,paste.value);signature=JSON.stringify(draft);
    preview.append(el('p',proposal.length+' aula(s) serão preenchidas. Nenhuma aula já preenchida será alterada.'));
    const list=el('ol');list.className='lesson-scroll';
    for(const x of proposal)list.append(el('li',fmt(x.scope.date)+' · '+x.scope.slot+'ª aula — '+x.title));
    preview.append(list);accept.disabled=false;
   }catch(e){preview.textContent=e.message}
  },true);
  paste.oninput=()=>{proposal=null;accept.disabled=true;dirty=true;preview.replaceChildren()};
  bulk.append(el('p','Cole a sequência de conteúdos do seu plano de ensino. A distribuição segue as datas das aulas ainda vazias.'),label('Conteúdos',paste),generate,preview,accept);
  const save=el('button','Salvar planejamento');save.type='submit';form.append(bulk,wrap,save);body.append(form);
  const confirmed=rows.filter(r=>D.find(h.lessons,r.scope));
  if(confirmed.length&&period!=='all'&&new Set(confirmed.map(r=>r.subject)).size===1){
   body.append(button('Preparar '+confirmed.length+' aula(s) confirmada(s) do filtro',()=>prepareFile('lessons',confirmed.map(r=>r.scope),form),true));
  }else if(confirmed.length)body.append(el('p','Para preparar um lote de aulas confirmadas, selecione um bimestre e uma disciplina.'));

  form.onsubmit=async e=>{e.preventDefault();if(form.inert)return;form.inert=true;try{
   if(paste.value.trim()&&!confirm('Salvar as alterações dos campos e descartar a lista colada ainda não aplicada?'))return;
   const changes=edits.filter(x=>x.field.value.trim()!==x.old.title).map(x=>({...x.old,scope:x.r.scope,title:x.field.value}));
   if(!changes.length){notice('Não há alterações no planejamento.');return}
   await locked(D.key(owner),()=>D.save(localStorage,owner,D.plan(state(),changes,F(),h.revision)));
   dirty=false;notice('Planejamento salvo neste navegador.');draw();
  }catch(e){notice(e.message)}finally{form.inert=false}};
 }
 function confirmation(txt){const c=el('input');c.type='checkbox';c.required=true;return {c,l:label(txt,c)}}
 function daily(card,r,h){
  let lessonDirty=false,callDirty=false;
  const s=r.scope,actual=D.find(h.lessons,s),draft=actual||D.find(h.plans,s)||D.defaults();
  const form=el('form');form.className='siage-editor';const title=input(draft.title);title.required=true;const method=input(draft.methodology,300);method.required=true;
  const mode=select([['Aula','Aula'],['Avaliação','Avaliação']]);mode.value=draft.mode;
  const obs=el('textarea');obs.maxLength=1000;obs.value=draft.observations;const yes=confirmation('Confirmo que esta aula ocorreu e que os dados correspondem ao realizado.');
  const special=confirmation('Confirmo a realização da aula na programação especial.');
  const save=el('button',actual?'Atualizar aula local':'Confirmar aula local');save.type='submit';
  form.append(el('h3','Registro de aula'),label('Conteúdo / objeto de conhecimento',title),label('Modo',mode),el('p','Tipo: Avulso'),label('Metodologia',method),label('Observações (opcional)',obs),yes.l);if(r.special)form.append(special.l);form.append(save);card.append(form);
  form.oninput=()=>{dirty=true;lessonDirty=true};
  const local=el('p');local.setAttribute('role','status');card.append(local);
  form.onsubmit=async e=>{e.preventDefault();if(form.inert)return;form.inert=true;try{
    if(!yes.c.checked)throw Error('Confirme a realização da aula.');
    if(callDirty&&!confirm('Salvar a aula e descartar as mudanças ainda não salvas na frequência?'))return;
    await locked(D.key(owner),()=>D.save(localStorage,owner,D.confirmLesson(state(),{scope:s,title:title.value,methodology:method.value,mode:mode.value,observations:obs.value},F(),C,h.revision,yes.c.checked,special.c.checked)));
    dirty=false;notice('Aula confirmada localmente. Nenhum lançamento oficial.');draw()
   }catch(e){local.textContent=e.message}finally{form.inert=false}};
  try{
   const loaded=A.loadSheet(att(),s,roster(s));const rows=D.attendanceDraft(loaded);
   const call=el('form');call.className='siage-editor';call.append(el('h3','Frequência'),el('p',loaded.revision?'Frequência anterior preservada; confira antes de alterar.':'Todos pré-selecionados como presentes no rascunho. Marque as faltas ocorridas antes de confirmar.'));
   const sum=el('p'),list=el('div');list.className='lesson-scroll';
   const update=()=>{const n=A.summary(rows);sum.textContent=n.present+' presentes · '+n.absent+' faltas · '+n.pending+' não lançadas'};
   for(const x of rows){const n=select([['present','Presente'],['absent','Falta'],['pending','Não lançada']]);n.value=x.status;n.setAttribute('aria-label','Frequência de '+x.name);n.onchange=()=>{x.status=n.value;dirty=true;callDirty=true;update()};const line=el('div');line.className='siage-att-row';line.append(el('span',x.name),n);list.append(line)}
   const confirmCall=confirmation('Conferi a lista e as faltas; confirmo a frequência real da aula.');const specialCall=confirmation('Confirmo a realização da aula na programação especial.');
   const saveCall=el('button','Confirmar frequência local');saveCall.type='submit';call.append(sum,list,confirmCall.l);if(r.special)call.append(specialCall.l);call.append(saveCall);card.append(call);update();
   call.oninput=()=>{dirty=true;callDirty=true};
   call.onsubmit=async e=>{e.preventDefault();if(call.inert)return;call.inert=true;try{
    if(lessonDirty&&!confirm('Salvar a frequência e descartar as mudanças ainda não salvas na aula?'))return;
    if(rows.some(x=>x.status==='pending'))throw Error('Confira todos os estudantes antes de confirmar.');
    await locked(A.key(owner),()=>A.save(localStorage,owner,A.saveSheet(att(),s,roster(s),rows,loaded.revision,C,F(),confirmCall.c.checked,specialCall.c.checked)));
    dirty=false;notice('Frequência confirmada localmente. Nenhum lançamento oficial.');draw()
   }catch(e){local.textContent=e.message}finally{call.inert=false}};
  }catch(e){card.append(el('p',e.message))}
 }
 draw();
}
