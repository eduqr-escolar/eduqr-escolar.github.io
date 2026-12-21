/* Conferência independente do diário local, sem marcar aula/frequência como salva. */
function mountConnectPortalList(host,owner,getForecast,getPairs){
 const P=ConnectPortalList,L=ConnectClassLinks,C=SchoolCalendar;
 const el=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n};
 const label=(t,n)=>{const w=el('label',t);w.append(n);return w};
 const button=(t,fn)=>{const n=el('button',t);n.type='button';n.className='alt';n.onclick=fn;return n};
 const formatDate=d=>d.split('-').reverse().join('/');
 const links=()=>L.load(localStorage,owner).links.filter(e=>L.active(e,getPairs()));
 let items=[],generation=0,busy=false;
 const valid=()=>user?.id===owner&&host.isConnected;
 host.replaceChildren();
 host.append(el('h3','Conferir listagem do SIAGE'),el('p','Importe os recortes de homologação exportados pela extensão após conferir o vínculo da turma. Esta comparação lê somente a página capturada: não confirma ausência de registros e não substitui o diário local.'));
 const consent=el('input');consent.type='checkbox';const file=el('input');file.type='file';file.accept='.json,application/json';file.disabled=true;
 const msg=el('p');msg.setAttribute('role','status');
 const output=el('div');host.append(label('Confirmo que são recortes de homologação autorizados.',consent),label('Arquivo de recorte SIAGE',file),msg,output);
 const update=()=>{file.disabled=!consent.checked||busy};
 function draw(){
  output.replaceChildren();
  if(!items.length){output.append(el('p','Nenhum recorte carregado. Primeiro vincule uma turma nas configurações e exporte a listagem pela extensão.'));return}
  let active;try{active=links()}catch(e){msg.textContent=e.message;return}
  const current=items.filter(p=>active.some(l=>P.matches(p,l)));
  const groups=[...new Set(current.map(p=>p.classId))];
  for(const id of groups){
   const snapshots=current.filter(p=>p.classId===id),first=snapshots[0],box=el('article');box.className='siage-day-card';
   box.append(el('strong',first.local.className+' · '+first.local.subject));
   const lessons=snapshots.find(p=>p.kind==='lessons'),attendance=snapshots.find(p=>p.kind==='attendance');
   for(const p of snapshots){
    const dates=p.rows.map(x=>x.date).sort();
    box.append(el('p',(p.kind==='lessons'?'Aulas':'Frequência')+': '+p.rows.length+' registro(s) visíveis · '+formatDate(dates[0])+' a '+formatDate(dates.at(-1))+' · captura em '+new Date(p.observedAt).toLocaleString('pt-BR',{timeZone:'America/Fortaleza'})));
   }
   const rows=getForecast().filter(r=>r.scope.className===first.local.className&&r.scope.subject===first.local.subject&&r.date<=C.date());
   const table=el('table');table.className='lesson-table';const head=el('tr');for(const title of ['Data e aula','Registro de aula','Frequência'])head.append(el('th',title));
   const thead=el('thead');thead.append(head);const body=el('tbody');
   function display(p,s){
    const x=P.compare(p,s);
    return x.state==='date-only'?x.count+' registro(s) na data · horário não confirmado':x.state==='seen'?'Visto neste recorte':x.state==='multiple'?'Mais de um registro · conferir':x.state==='not-seen'?'Não visto neste recorte':x.state==='outside-range'?'Fora do intervalo visível':'Sem consulta';
   }
   for(const r of rows){
    const tr=el('tr');tr.append(el('td',formatDate(r.date)+' · '+r.slot+'ª aula'),el('td',display(lessons,r.scope)),el('td',display(attendance,r.scope)));body.append(tr)
   }
   table.append(thead,body);const wrap=el('div');wrap.className='lesson-scroll';
   if(rows.length)wrap.append(table);else wrap.append(el('p','Nenhuma aula prevista até hoje para este vínculo.'));
   box.append(wrap);output.append(box);
  }
  if(current.length!==items.length)output.append(el('p','Um ou mais vínculos deixaram de estar ativos; esses recortes não foram comparados.'));
 }
 function clear(){generation++;items=[];file.value='';msg.textContent='Recortes removidos desta tela.';draw();update()}
 consent.onchange=()=>{if(!consent.checked)clear();update()};
 host.append(button('Limpar recortes',clear),el('p','Recortes ficam somente nesta tela. Não são sincronizados, enviados ao SIAGE ou utilizados para mudar o status de aula/frequência.'));
 file.onchange=async()=>{
  const f=file.files[0],ticket=++generation;file.value='';if(!f||!consent.checked||busy)return;busy=true;update();
  try{
   if(f.size>256*1024)throw Error('Recorte acima de 256 KB.');
   const p=P.validate(JSON.parse(await f.text()));
   if(ticket!==generation||!valid()||!consent.checked)return;
   const link=links().find(l=>P.matches(p,l));const checked=P.check(p,link,C);
   const existing=items.find(x=>x.classId===checked.classId&&x.kind===checked.kind);
   if(existing&&Date.parse(existing.observedAt)>Date.parse(checked.observedAt))throw Error('Já existe recorte mais recente desta listagem.');
   items=[...items.filter(x=>x.classId!==checked.classId||x.kind!==checked.kind),checked];draw();
   msg.textContent='Recorte carregado. O resultado não comprova que os registros não vistos estejam pendentes no SIAGE.';
  }catch(e){if(ticket===generation&&valid())msg.textContent=e.message}finally{busy=false;update()}
 };
 draw();
}
