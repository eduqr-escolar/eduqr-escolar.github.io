/* UI de conferência individual, sem alterar os registros do EduQR. */
function mountConnectMonthly(host,scope,forecast,filters,owner){
 const M=ConnectMonthly,W=ConnectWorkflows,C=SchoolCalendar;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 host.replaceChildren();
 const title=el('h3','Preparar aulas por mês');host.append(title);
 const status=el('p');status.setAttribute('role','status');host.append(status);
 if(!filters.month||!scope.className||!scope.subject){status.textContent='Selecione um mês, uma turma e uma disciplina para preparar um lote específico.';return}
 const rows=M.filter(forecast,filters),today=C.date(),eligible=rows.filter(r=>r.date<=today);
 if(!eligible.length){status.textContent='Nenhuma aula prevista com data já alcançada. Aulas futuras não podem ser lançadas.';return}
 const warning=el('p','Use esta opção somente para aulas realmente ministradas. Se uma aula já foi preparada pelo Registro de aulas, não a exporte novamente. Este lote não altera a checklist nem o SIAGE.');host.append(warning);
 const form=el('form'),list=el('div');list.className='connect-batch-list';host.append(form);form.append(list);
 const fields=[];
 const makeField=(label,input)=>{const l=el('label',label);l.append(input);return l};
 const count=el('p','0 aulas selecionadas');const submit=el('button','Preparar lote de aulas');submit.type='submit';submit.disabled=true;
 form.append(count,submit);
 const update=()=>{const n=fields.filter(f=>f.selected.checked).length;count.textContent=n+' aula(s) selecionada(s) e declarada(s) realizadas.';submit.disabled=n===0};
 for(const r of eligible){
  const item=el('div');item.className='connect-batch-row';
  const heading=el('strong',r.date.split('-').reverse().join('/')+' · '+r.slot+'ª aula · '+r.event);item.append(heading);
  const selected=el('input');selected.type='checkbox';const checkLabel=el('label');checkLabel.append(selected,document.createTextNode(' Confirmo que ministrei esta aula'));item.append(checkLabel);
  const text=el('input');text.maxLength=500;text.disabled=true;text.placeholder='Conteúdo efetivamente ministrado';
  const category=el('select');category.disabled=true;for(const c of ['Aula','Atividade','Trabalho','Prova','Avaliação','Recuperação'])category.append(new Option(c,c));
  const pedagogy=connectPedagogyFields(()=>text.value);
  text.oninput=category.onchange=()=>pedagogy.invalidate();
  item.append(makeField('Conteúdo / descrição',text),makeField('Tipo de registro',category),pedagogy.element);
  const special=el('input');special.type='checkbox';special.disabled=true;
  if(r.special){const specialLabel=el('label');specialLabel.append(special,document.createTextNode(' Confirmo que ocorreu aula nessa programação especial'));item.append(specialLabel)}
  selected.onchange=()=>{pedagogy.setSelected(selected.checked);text.disabled=category.disabled=!selected.checked;text.required=selected.checked;special.disabled=!selected.checked||!r.special;special.required=selected.checked&&r.special;if(!selected.checked)special.checked=false;update()};
  list.append(item);fields.push({r,selected,text,category,special,pedagogy});
 }
 form.onsubmit=async e=>{
  e.preventDefault();try{
   if(user?.id!==owner||typeof forecast!=='object')return;
   const selected=fields.filter(f=>f.selected.checked).map(f=>({date:f.r.date,slot:f.r.slot,confirmed:true,specialConfirmed:f.special.checked,title:f.text.value,category:f.category.value,...f.pedagogy.read()}));
   const p=M.prepare(scope,rows,selected,C,W);
   const ownerNow=user.id;if(form.dataset.connectBusy==='1')return;form.dataset.connectBusy='1';form.inert=true;
   try{const result=await connectPrepareDownload({p,owner:ownerNow,filename:'EduQR-Connect-aulas-'+filters.month+'-B'+scope.period+'.json',message:'Preparar '+p.rows.length+' aula(s) confirmada(s) de '+scope.className+' · '+scope.subject+'? Não haverá lançamento no SIAGE.',isCurrent:()=>user?.id===ownerNow&&form.isConnected&&(ownerNow===owner)});if(!result.cancelled)status.textContent='Arquivo preparado. Histórico local atualizado. Nenhum envio foi realizado.';}finally{delete form.dataset.connectBusy;form.inert=false}
  }catch(err){status.textContent=err.message||'Não foi possível preparar o lote.'}
 };
}
