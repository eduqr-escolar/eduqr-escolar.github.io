/* Preparação local das aulas: as marcações não são datas oficiais. */
function mountConnectLessons(host,rows,available,year,period){
 host.replaceChildren();if(!['1','2','3','4'].includes(period))return;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const details=el('details'),summary=el('summary','Integração SIAGE — aulas (Beta)'),note=el('p','Selecione uma turma e disciplina. Somente aulas marcadas como realizadas podem ser preparadas. Informe manualmente a data efetiva e o número da aula; o registro de marcação não comprova a data da aula.');
 details.append(summary,note);host.append(details);
 const pairs=[];
 for(const r of rows)for(const c of r.classes)if(available.includes(c)&&Object.hasOwn(r.checks,c)&&!pairs.some(p=>p.className===c&&p.subject===r.subject))pairs.push({className:c,subject:r.subject});
 if(!pairs.length){details.append(el('p','Nenhuma aula realizada nos filtros atuais.'));return}
 const choose=el('select');choose.setAttribute('aria-label','Turma e disciplina para integração');choose.append(new Option('Selecione turma e disciplina',''));pairs.forEach((p,i)=>choose.append(new Option(p.className+' · '+p.subject,String(i))));
 const form=el('form'),list=el('div'),status=el('p');status.setAttribute('role','status');
 const button=el('button','Preparar arquivo de aulas');button.type='submit';button.disabled=true;
 details.append(choose,form,status);form.append(list,button);
 let fields=[];
 choose.onchange=()=>{
  fields=[];list.replaceChildren();status.textContent='';button.disabled=true;if(choose.value==='')return;
  const p=pairs[Number(choose.value)];
  for(const r of rows.filter(r=>r.subject===p.subject&&r.classes.includes(p.className)&&Object.hasOwn(r.checks,p.className))){
   const line=el('div');line.style.cssText='border-bottom:1px solid #d6e0e7;padding:10px 0';
   const checked=el('input');checked.type='checkbox';const label=el('label');label.append(checked,document.createTextNode(' '+r.title+' · '+r.category));
   const date=el('input');date.type='date';date.disabled=true;date.max=SchoolCalendar.date();date.setAttribute('aria-label','Data efetiva de '+r.title);
   const slot=el('input');slot.type='number';slot.min='1';slot.max='20';slot.step='1';slot.disabled=true;slot.placeholder='Número da aula';slot.setAttribute('aria-label','Número da aula de '+r.title);
   checked.onchange=()=>{date.disabled=slot.disabled=!checked.checked;date.required=slot.required=checked.checked;button.disabled=!fields.some(f=>f.checked.checked)};
   line.append(label,el('label','Data efetiva'),date,el('label','Número da aula'),slot);list.append(line);fields.push({lessonId:r.id,checked,date,slot});
  }
 };
 form.onsubmit=e=>{
  e.preventDefault();try{
   if(!user||choose.value==='')return;
   const scope={...pairs[Number(choose.value)],year,period};
   const selected=fields.filter(f=>f.checked.checked).map(f=>({lessonId:f.lessonId,date:f.date.value,slot:Number(f.slot.value)}));
   const p=ConnectWorkflows.prepareLessons(scope,rows,selected,SchoolCalendar);
   if(!confirm('Preparar '+p.rows.length+' aula(s) reais de '+scope.className+' · '+scope.subject+'? Revise as datas e horários. Nenhum dado será enviado ao SIAGE.'))return;
   const url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download='EduQR-Connect-aulas-'+year+'-B'+period+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
   status.textContent='Arquivo preparado para revisão local.';
  }catch(err){status.textContent=err.message||'Falha ao preparar registros.'}
 };
}
