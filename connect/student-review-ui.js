'use strict';
(()=>{
 const $=id=>document.getElementById(id),M=ConnectStudentMatch;
 let p=null,result=null,generation=0;
 const labels={matched:'Nome e matrícula correspondem','source-missing':'Sem matrícula no EduQR','destination-missing':'Sem matrícula no destino','name-mismatch':'Matrícula igual, nome divergente','registration-mismatch':'Nome igual, matrículas diferentes','ambiguous-name':'Nome ambíguo','not-found':'Não encontrado'};
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 function row(host,values,style){const tr=el('tr');for(const v of values)tr.append(el('td',v));if(style)tr.lastChild.className=style;host.append(tr)}
 function invalidate(message=''){result=null;$('report').hidden=true;$('results').replaceChildren();$('counts').replaceChildren();$('extras').replaceChildren();$('conclusion').textContent='';$('compareStatus').textContent=message}
 function controls(){$('studentFile').disabled=!$('studentConsent').checked;$('studentCompare').disabled=!p||!$('studentConsent').checked||!$('studentConfirm').checked||!$('studentTarget').value.trim()}
 function reset(){generation++;p=null;$('studentFile').value='';$('studentTarget').value='';$('studentConfirm').checked=false;$('studentScope').textContent='';$('studentScope').hidden=true;$('destination').hidden=true;$('studentStatus').textContent='Nenhum arquivo carregado.';invalidate();controls()}
 $('studentConsent').onchange=reset;$('studentClear').onclick=()=>{$('studentConsent').checked=false;reset()};
 $('studentFile').onchange=async()=>{
  const f=$('studentFile').files[0],ticket=++generation;p=null;$('studentScope').textContent='';$('studentScope').hidden=true;$('destination').hidden=true;$('studentTarget').value='';$('studentConfirm').checked=false;invalidate();controls();
  $('studentStatus').textContent='Nenhum arquivo carregado.';if(!f||!$('studentConsent').checked)return;
  try{if(f.size>1048576)throw Error('Arquivo acima de 1 MB.');const text=await f.text();if(ticket!==generation||!$('studentConsent').checked)return;p=M.parse(text);const l=p.link;
   $('studentStatus').textContent=p.students.length+' estudante(s) no arquivo. Vínculo manual, não confirmado pelo SIAGE.';
   $('studentScope').textContent='EduQR: '+l.local.className+' · '+l.local.subject+' | SIAGE: '+[l.remote.school,l.remote.stage,l.remote.className,l.remote.subject,l.remote.shift,l.remote.structure,l.remote.semester==='anual'?'Anual':l.remote.semester+'º semestre',l.year].join(' · ');
   $('studentScope').hidden=false;$('destination').hidden=false;
  }catch(e){if(ticket===generation)$('studentStatus').textContent=e.message}finally{controls()}
 };
 $('studentTarget').oninput=()=>{$('studentConfirm').checked=false;invalidate('Lista alterada. Confira novamente.');controls()};
 $('studentConfirm').onchange=()=>{invalidate();controls()};
 function renderRows(){if(!result)return;$('results').replaceChildren();const filter=$('filter').value;
  for(const r of result.rows.filter(r=>filter==='all'||(filter==='matched'?r.status==='matched':r.status!=='matched')))row($('results'),[r.name,r.registration||'—',r.targetName||'—',r.targetRegistration||'—',labels[r.status]+(r.status==='ambiguous-name'?' ('+r.sameNameCandidates+')':'')],r.status==='matched'?'ready':'blocked');
 }
 $('filter').onchange=renderRows;
 $('studentCompare').onclick=()=>{
  if(!p||!$('studentConsent').checked)return;invalidate();
  try{result=M.compare(p,$('studentTarget').value,$('studentConfirm').checked);
   for(const [v,l] of [[result.total,'EduQR'],[result.matched,'Correspondentes'],[result.blocked,'Pendências'],[result.unmatchedDestination,'Destino não confirmado']]){const d=el('div');d.className='count';d.append(el('strong',String(v)),el('span',l));$('counts').append(d)}
   $('conclusion').textContent=result.namesOnly?'A lista contém apenas nomes. Não existe identificação segura para lançamento.':result.blocked||result.unmatchedDestination?'Há pendências ou diferenças na composição da turma. Não prossiga sem resolvê-las.':'As duas listas fornecidas correspondem por matrícula e nome. Isso não verifica o SIAGE, nem autoriza lançamentos.';
   $('filter').value='all';renderRows();for(const r of result.extras)row($('extras'),[r.name,r.registration||'—']);$('extraDetails').hidden=!result.extras.length;$('report').hidden=false;$('compareStatus').textContent='Conferência local concluída. Nenhum registro foi alterado.';
  }catch(e){$('compareStatus').textContent=e.message}
 };
 controls();
})();
