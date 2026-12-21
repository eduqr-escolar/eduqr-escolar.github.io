/* Frequência local, seleção individual; não altera a checklist de atividades. */
function mountConnectAttendance(host,owner,getForecast){
 const A=ConnectAttendance,C=SchoolCalendar,el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 host.replaceChildren();
 const note=el('p','Beta: a frequência fica neste navegador, separada por conta. Não é sincronizada nem enviada ao SIAGE. Use apenas para testes em dispositivo autorizado. Nenhuma presença é presumida.');
 const choose=el('select');choose.setAttribute('aria-label','Turma e aula para frequência');const status=el('p');status.setAttribute('role','status');const sheet=el('div');
 const open=el('button','Abrir chamada');open.type='button';open.disabled=true;
 const controls=el('div');controls.className='connect-form';const filter=el('input');filter.type='date';filter.setAttribute('aria-label','Filtrar chamadas por data');const dateLabel=el('label','Filtrar por data (vazio = todas)');dateLabel.append(filter);const label=el('label','Data, aula e turma');label.append(choose);controls.append(dateLabel,label,open);host.append(note,controls,status,sheet);
 let active=null,changed=false,forecast=[],selectedDate='',initialized=false;
 const reset=()=>{active=null;changed=false;sheet.replaceChildren()};
 function refresh(){
  if(changed&&!confirm('Descartar as mudanças não salvas desta chamada?')){filter.value=selectedDate;return;}
  reset();const today=C.date(),all=getForecast().filter(r=>r.date<=today);
  if(!initialized){filter.value=all.some(r=>r.date===today)?today:'';initialized=true}
  filter.disabled=!all.length;selectedDate=filter.value;forecast=all.filter(r=>!selectedDate||r.date===selectedDate);
  choose.replaceChildren(new Option('Selecione',''),...forecast.map((r,i)=>new Option(r.date.split('-').reverse().join('/')+' · '+r.slot+'ª aula · '+r.className+' · '+r.subject,String(i))));open.disabled=true;
  status.textContent=forecast.length?'Escolha a data e a aula.':all.length?'Nenhuma aula prevista para esta data. Limpe o filtro para visualizar todas.':'Nenhuma aula prevista com data já alcançada neste bimestre.';
 }
 filter.onchange=refresh;
 choose.onchange=()=>{if(changed&&!confirm('Descartar mudanças não salvas?')){choose.value=active?.index??'';return}reset();open.disabled=choose.value==='';status.textContent=''};
 function getRoster(scope){if(!turmas.includes(scope.className))throw Error('Turma indisponível.');return A.roster(EduQRSchool.students(db,owner),scope.className)}
 function current(){if(!active||user?.id!==owner||!host.isConnected)throw Error('A tela ou conta mudou.');return active}
 open.onclick=()=>{
  if(user?.id!==owner||choose.value==='')return;
  if(changed&&!confirm('Descartar mudanças não salvas?'))return;
  try{const r=forecast[Number(choose.value)];const scope={year:2027,period:C.period(r.date,2027),className:r.className,subject:r.subject,date:r.date,slot:r.slot};A.checkScope(scope,C,getForecast());const students=getRoster(scope),h=A.load(localStorage,owner),loaded=A.loadSheet(h,scope,students);active={scope,revision:loaded.revision,rows:loaded.rows,index:choose.value};changed=false;draw()}catch(e){reset();status.textContent=e.message}
 };
 function draw(){
  const a=current();sheet.replaceChildren();status.textContent=a.revision?'Chamada local carregada.':'Nova chamada: todos começam como não lançados.';
  const form=el('form'),summary=el('p'),wrap=el('div');wrap.className='lesson-scroll';const table=el('table');table.className='lesson-table';const thead=el('thead'),tr=el('tr'),tbody=el('tbody');for(const s of ['Estudante','Frequência'])tr.append(el('th',s));thead.append(tr);table.append(thead,tbody);wrap.append(table);
  const confirmed=el('input');confirmed.type='checkbox';confirmed.checked=a.revision>0;confirmed.required=true;const confirmLabel=el('label');confirmLabel.append(confirmed,document.createTextNode(' Confirmo que esta aula ocorreu.'));
  const special=el('input');special.type='checkbox';special.checked=a.revision>0;const specialLabel=el('label');specialLabel.append(special,document.createTextNode(' Confirmo aula realizada na programação especial.'));
  const day=C.classify(a.scope.date);specialLabel.hidden=!day?.special;special.disabled=!day?.special;special.required=!!day?.special;
  const save=el('button','Salvar frequência local');save.type='submit';const exportButton=el('button','Preparar arquivo SIAGE');exportButton.type='button';exportButton.className='alt';
  confirmed.onchange=special.onchange=()=>{changed=true;update()};
  const rowControls=new Map();
  const mark=el('button','Marcar pendentes como presentes');mark.type='button';mark.className='alt';mark.onclick=()=>{try{const ref=current();if(ref!==a||!confirm('Confirma que TODOS os estudantes ainda não lançados estavam presentes? Faltas e presenças já registradas serão preservadas.'))return;const next=A.markPendingPresent(a.rows,true);for(let i=0;i<a.rows.length;i++){a.rows[i].status=next[i].status;rowControls.get(a.rows[i].studentId).value=next[i].status}changed=true;update()}catch(err){status.textContent=err.message}};
  for(const r of a.rows){const line=el('tr'),name=el('td',r.name),cell=el('td'),sel=el('select');sel.setAttribute('aria-label','Frequência de '+r.name);for(const v of ['pending','present','absent'])sel.append(new Option(A.label[v],v));sel.value=r.status;rowControls.set(r.studentId,sel);sel.onchange=()=>{r.status=sel.value;changed=true;update()};cell.append(sel);line.append(name,cell);tbody.append(line)}
  const update=()=>{const s=A.summary(a.rows);summary.textContent=s.present+' presente(s) · '+s.absent+' falta(s) · '+s.pending+' não lançado(s).';mark.disabled=s.pending===0;exportButton.disabled=changed||!a.revision||s.pending>0};
  form.append(el('h3',a.scope.className+' · '+a.scope.subject+' · '+a.scope.date.split('-').reverse().join('/')+' · '+a.scope.slot+'ª aula'),summary,mark,wrap,confirmLabel,specialLabel,save,exportButton);sheet.append(form);update();
  form.onsubmit=async e=>{e.preventDefault();if(form.inert)return;form.inert=true;try{
   const aRef=current(),perform=()=>{if(current()!==aRef)throw Error('A chamada mudou.');const students=getRoster(aRef.scope),old=A.load(localStorage,owner),next=A.saveSheet(old,aRef.scope,students,aRef.rows,aRef.revision,C,getForecast(),confirmed.checked,special.checked);A.save(localStorage,owner,next);aRef.revision++;changed=false;update();status.textContent='Frequência salva neste navegador. Nenhum envio realizado.'};
   if(navigator.locks?.request)await navigator.locks.request(A.key(owner),perform);else perform();
  }catch(err){status.textContent=err.message}finally{form.inert=false}};
  exportButton.onclick=async()=>{if(changed||form.inert)return;form.inert=true;try{
   const aRef=current(),saved=A.load(localStorage,owner),students=getRoster(aRef.scope),p=A.prepare(saved,aRef.scope,students,C,getForecast()),stats=A.summary(p.rows);
   if(A.loadSheet(saved,aRef.scope,students).revision!==aRef.revision)throw Error('A frequência mudou. Reabra a chamada.');
   const out=await connectPrepareDownload({p,owner,filename:'EduQR-Connect-frequencia-'+aRef.scope.date+'-A'+aRef.scope.slot+'.json',message:'Preparar '+stats.total+' frequência(s) de '+aRef.scope.className+'? '+stats.present+' presenças, '+stats.absent+' faltas, '+stats.missing+' sem matrícula. Nenhum lançamento no SIAGE.',isCurrent:()=>user?.id===owner&&host.isConnected&&active===aRef&&!changed&&A.loadSheet(A.load(localStorage,owner),aRef.scope,getRoster(aRef.scope)).revision===aRef.revision});
   if(!out.cancelled)status.textContent='Arquivo de frequência preparado para revisão. Nenhum envio realizado.';
  }catch(err){status.textContent=err.message}finally{form.inert=false}};
 }
 refresh();return refresh;
}
