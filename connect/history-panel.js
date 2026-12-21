/* Visualização local de arquivos preparados, sem simular status oficial. */
function mountConnectHistory(host,owner){
 const H=ConnectHistory,el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 host.id='connectHistoryPanel';host.replaceChildren();const note=el('p','Este histórico registra preparações de arquivo neste navegador. Não confirma download, transmissão ou recebimento pelo SIAGE. Não armazena nomes, matrículas, valores de notas nem conteúdo de aula.');
 const totals=el('div');totals.className='grid';const controls=el('div');controls.className='connect-actions';
 const type=el('select');type.setAttribute('aria-label','Filtrar tipo de preparação');for(const [v,l] of [['','Todos'],['grades','Notas'],['lessons','Aulas'],['attendance','Frequências']])type.append(new Option(l,v));
 const refresh=el('button','Atualizar histórico');refresh.type='button';refresh.className='alt';
 const clear=el('button','Limpar histórico local');clear.type='button';clear.className='alt';
 controls.append(type,refresh,clear);
 const status=el('p');status.setAttribute('role','status');const list=el('div');list.className='lesson-scroll connect-forecast';
 host.append(note,totals,controls,status,list);
 function draw(){
  if(user?.id!==owner)return;totals.replaceChildren();list.replaceChildren();
  try{
   const h=H.load(localStorage,owner),s=H.summary(h);for(const [k,v] of [['Arquivos preparados',s.packages],['Notas incluídas',s.grades],['Aulas incluídas',s.lessons],['Frequências incluídas',s.attendance],['Possíveis repetições',s.repeated]]){const n=el('div',k);n.className='stat';n.append(el('b',String(v)));totals.append(n)}
   const rows=h.events.filter(e=>!type.value||e.kind===type.value).slice().reverse();clear.disabled=!h.events.length;
   if(!rows.length){list.append(el('p','Nenhuma preparação neste filtro.'));return}
   const table=el('table');table.className='lesson-table';const head=el('thead'),r=el('tr'),body=el('tbody');for(const x of ['Data','Tipo','Turma / disciplina','Bimestre','Registros','Possíveis repetições','Situação'])r.append(el('th',x));head.append(r);
   for(const e of rows){const row=el('tr');for(const v of [new Date(e.at).toLocaleString('pt-BR'),e.kind==='grades'?'Notas · '+(EduQRConnect.label[e.field]||e.field):e.kind==='attendance'?'Frequências':'Aulas',e.className+' · '+e.subject,e.year+' · '+e.period+'º',String(e.keys.length),String(e.repeated),'Preparado — não enviado'])row.append(el('td',v));body.append(row)}
   table.append(head,body);list.append(table);
  }catch(e){status.textContent='Não foi possível abrir o histórico: '+e.message;clear.disabled=true}
 }
 type.onchange=()=>{status.textContent='';draw()};refresh.onclick=()=>{status.textContent='';draw()};
 clear.onclick=()=>{if(user?.id!==owner)return;if(confirm('Limpar apenas o histórico local de preparações? Isso também reinicia os avisos de repetição deste navegador. Nenhum registro escolar será excluído.')){try{H.clear(localStorage,owner);status.textContent='Histórico local limpo.';draw()}catch(e){status.textContent=e.message}}};
 host.refreshConnectHistory=draw;draw();return draw;
}
