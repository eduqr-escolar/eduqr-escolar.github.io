/* Painel de vínculo manual. Dados só no navegador da conta; não sincronizados. */
function mountConnectClassLinks(host,owner,getPairs,getRoster){
 const L=ConnectClassLinks,el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const label=(text,control)=>{const l=el('label',text);l.append(control);return l};
 const btn=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b};
 host.replaceChildren();
 host.append(el('p','Homologação 2027: use dados fictícios. Associe uma turma cadastrada do EduQR à turma e ao componente do SIAGE, após conferir a escola, a etapa, o turno e o ano letivo. Nenhum vínculo libera lançamento.'));
 const status=el('p');status.setAttribute('role','status');host.append(status);
 const form=el('form');form.className='connect-form';const select=el('select');select.required=true;form.append(label('Turma e disciplina do EduQR',select));
 const year=el('select');year.required=true;year.append(new Option('Confirme o ano do SIAGE',''),new Option('2027','2027'));form.append(label('Ano letivo do destino',year));
 const fields={};for(const [k,title,max] of [['school','Escola no SIAGE',150],['stage','Etapa',150],['className','Nome da turma no SIAGE',150],['shift','Turno',50],['subject','Componente curricular',100],['structure','Tipo ou estrutura curricular',150],['url','Endereço da turma aberta no SIAGE',500]]){const n=el('input');n.maxLength=max;n.required=true;n.autocomplete='off';fields[k]=n;form.append(label(title,n))}
 fields.url.placeholder='https://professor.see.pb.gov.br/diario/…';
 const semester=el('select');semester.required=true;semester.append(new Option('Selecione',''),new Option('Anual (não semestral)','anual'),new Option('1º semestre','1'),new Option('2º semestre','2'));form.append(label('Organização do componente',semester));
 const confirmed=el('input');confirmed.type='checkbox';confirmed.required=true;const check=el('label');check.append(confirmed,document.createTextNode(' Conferi a turma, componente, escola, etapa, turno, semestre, ano e endereço no destino.'));form.append(check);
 const submit=el('button','Salvar vínculo local');submit.type='submit';form.append(submit);host.append(form);
 const list=el('div');list.className='lesson-scroll';host.append(list);
 let data=null,pairs=[],busy=false;
 const isCurrent=()=>user?.id===owner&&host.isConnected;
 function refresh(){
  if(!isCurrent())return;try{data=L.load(localStorage,owner);pairs=getPairs();select.replaceChildren(new Option('Selecione',''),...pairs.filter(p=>!L.find(data,{...p,year:L.YEAR},pairs)).map((p,i)=>new Option(p.className+' · '+p.subject,JSON.stringify(p))));
   submit.disabled=select.options.length===1;list.replaceChildren();
   if(!data.links.length)list.append(el('p','Nenhum vínculo cadastrado.'));
   for(const e of data.links){const row=el('div');row.className='connect-link-row';const valid=L.active(e,pairs);
    row.append(el('strong',e.local.className+' · '+e.local.subject),el('p','SIAGE: '+e.remote.school+' · '+e.remote.className+' · '+e.remote.subject+' · '+e.remote.shift+' · '+(e.remote.semester==='anual'?'Anual':e.remote.semester+'º semestre')),el('p',valid?'Vínculo manual — ainda não verificado no portal.':'Inativo: turma ou disciplina mudou no EduQR.'));
    const exp=btn('Exportar vínculo para conferir na extensão',()=>{try{const current=L.load(localStorage,owner),found=L.find(current,{...e.local,year:L.YEAR},getPairs());if(!isCurrent()||!found||JSON.stringify(found)!==JSON.stringify(e))throw Error('Vínculo mudou. Atualize a tela.');const url=URL.createObjectURL(new Blob([JSON.stringify(L.exportLink(found),null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download='EduQR-Connect-vinculo-turma.json';document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}}catch(err){status.textContent=err.message}});exp.disabled=!valid;
    const roster=btn('Preparar lista de estudantes para conferência',()=>{try{
     if(!isCurrent()||!confirm('Preparar uma lista local com nomes e matrículas para homologação? Use somente estudantes fictícios. Nenhum dado será enviado ao SIAGE.'))return;
     const found=L.find(L.load(localStorage,owner),{...e.local,year:L.YEAR},getPairs());
     if(!isCurrent()||!found||JSON.stringify(found)!==JSON.stringify(e))throw Error('Vínculo mudou. Atualize a tela.');
     const p=ConnectStudentMatch.prepare(found,getRoster(found.local.className)),url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download='EduQR-Connect-estudantes-turma.json';document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
     status.textContent='Lista de estudantes preparada. Não foi enviada ao SIAGE.';
    }catch(err){status.textContent=err.message}});roster.disabled=!valid;
    row.append(exp,roster,btn('Remover vínculo',()=>{if(!confirm('Remover somente a associação local? A turma e os registros não serão alterados.'))return;mutate(current=>L.remove(current,e.local),'Vínculo removido.')}));list.append(row);
   }
  }catch(err){data=null;submit.disabled=true;status.textContent=err.message+' Dados preservados.'}
 }
 async function mutate(fn,message){
  if(busy||!isCurrent()||!data)return;busy=true;form.inert=true;list.inert=true;
  const expected=data.revision;
  try{const perform=()=>{if(!isCurrent())throw Error('Conta ou tela mudou.');const current=L.load(localStorage,owner);if(current.revision!==expected)throw Error('Cadastro atualizado em outra tela.');return L.save(localStorage,owner,fn(current),expected)};
   if(navigator.locks?.request)await navigator.locks.request(L.key(owner),perform);else perform();
   if(isCurrent()){form.reset();status.textContent=message}
  }catch(err){status.textContent=err.message}finally{busy=false;form.inert=false;list.inert=false;refresh()}
 }
 for(const n of [select,year,semester,...Object.values(fields)])n.addEventListener('input',()=>{confirmed.checked=false});
 form.onsubmit=e=>{e.preventDefault();if(!data||!confirmed.checked)return;
  try{const local=JSON.parse(select.value),remote={...Object.fromEntries(Object.entries(fields).filter(([k])=>k!=='url').map(([k,v])=>[k,v.value.trim()])),classId:L.parseClassUrl(fields.url.value),semester:semester.value},targetYear=Number(year.value);
   const confirmedNow=confirmed.checked;mutate(current=>L.add(current,local,remote,targetYear,confirmedNow,getPairs()),'Vínculo manual salvo apenas neste navegador.');
  }catch(err){status.textContent=err.message}
 };
 refresh();
}
