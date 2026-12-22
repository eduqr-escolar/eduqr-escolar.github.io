/* Explicit automation controls, always checked again in the live portal before action. */
async function automateLessonControl(r){
 'use strict';
 const fail=reason=>({ok:false,reason});
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
 const visible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&!e.disabled;
 const text=e=>norm(e?.innerText||e?.textContent).replace(/[\uE000-\uF8FF]/g,'').trim();
 const shown=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const modalVisible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).opacity!=='0'&&!e.closest('[hidden],[aria-hidden="true"]')&&!(e.closest('.modal')&&!e.closest('.modal').classList.contains('show'));
 const list='/diario/minhas-turmas/listagem-turmas/turma/'+r.routeId+'/registro-aula';
 const formPath=p=>p===list+'/registrar'||p===list+'/cadastrar';
 if(location.origin!=='https://professor.see.pb.gov.br')return fail('A aba não está no SIAGE.');
 const header=[...document.querySelectorAll('a')].find(e=>visible(e)&&text(e).startsWith('ano letivo:'));
 const headerText=(header?.innerText||header?.textContent||'').replace(/\s+/g,' ').trim();
 let h=2166136261;for(const ch of headerText)h=Math.imul(h^ch.charCodeAt(0),16777619);
 if(!header||Number(headerText.match(/\b(20\d{2})\b/)?.[1])!==r.year||(h>>>0).toString(16)!==r.scope)return fail('A conta ou o ano mudou.');
 if(r.action==='password'){
  if(location.pathname===list)return {ok:true,pending:false};
  if(!formPath(location.pathname))return fail('A confirmação não está no formulário da turma.');
  const isPasswordField=e=>e.type==='password'||norm(e.getAttribute('placeholder'))==='digite a senha'||norm(e.getAttribute('name'))==='senha';
  const fields=[...document.querySelectorAll('input')].filter(e=>visible(e)&&isPasswordField(e)&&modalVisible(e));
  if(!fields.length)return {ok:true,pending:false};
  if(fields.length!==1)return fail('Há mais de um campo de senha no portal.');
  const field=fields[0];
  let dialog=field.closest('[role="dialog"],[role="alertdialog"],.modal.show,.ui-dialog,.p-dialog,.swal2-popup,.swal-modal,dialog');
  if(!dialog){
   // The SIAGE confirmation can be a custom Angular card without a dialog role.
   for(let node=field.parentElement;node&&node!==document.body&&node!==document.documentElement;node=node.parentElement){
    if(/confirmacao da sua senha.*concluir o lancamento do registro/.test(text(node))&&[...node.querySelectorAll('button')].some(e=>shown(e)&&text(e)==='confirmar')){dialog=node;break;}
   }
  }
  if(!dialog)dialog=field.closest('form');
  if(!dialog||!/senha/.test(text(dialog)))return fail('A confirmação de senha não foi reconhecida.');
  const roots=[...document.querySelectorAll('[role="dialog"],[role="alertdialog"],.modal.show,.ui-dialog,.p-dialog,.swal2-popup,.swal-modal')].filter(modalVisible);
  if(roots.some(e=>!e.contains(field)&&!e.contains(dialog)&&!dialog.contains(e)))return fail('Há outra janela aberta no portal.');
  const controls=[...dialog.querySelectorAll('button')].filter(e=>shown(e)&&/^(confirmar|salvar|registrar|assinar|confirmar registro)$/.test(text(e)));
  if(controls.length!==1||!r.password)return fail('Confira a confirmação de senha no SIAGE.');
  if(field.readOnly)return fail('O campo de confirmação de senha está bloqueado.');
  field.focus();
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,r.password);
  for(const type of ['input','change','blur'])field.dispatchEvent(new Event(type,{bubbles:true}));
  for(let n=0;n<20;n++){
   await new Promise(resolve=>setTimeout(resolve,100));
   if(!formPath(location.pathname)||!shown(dialog)||!shown(field))return fail('A confirmação de senha mudou antes do envio.');
   const liveHeader=[...document.querySelectorAll('a')].find(e=>shown(e)&&text(e).startsWith('ano letivo:'));
   if((liveHeader?.innerText||liveHeader?.textContent||'').replace(/\s+/g,' ').trim()!==headerText)return fail('A conta ou o ano mudou antes da confirmação.');
   if(field.value!==r.password)return fail('O campo de senha não confirmou o preenchimento.');
   const button=controls[0];
   if(visible(button)&&!button.closest('.disabled,[aria-disabled="true"]')){button.click();return {ok:true,pending:true};}
  }
  return fail('O botão Confirmar não ficou disponível após preencher a senha.');
 }
 if(r.action==='pick-date'){
  if(location.pathname!==list)return fail('A seleção de data não está na listagem da turma.');
  const titles=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(modalVisible).filter(e=>text(e)==='selecione um mes e uma data para o registro de aula');
  const dialog=titles.length===1?titles[0].closest('[role="dialog"],.modal.show,.modal-content'):null;
  if(!shown(dialog))return fail('A janela de mês e dia não foi reconhecida.');
  const dialogs=[...document.querySelectorAll('[role="dialog"],.modal.show')].filter(modalVisible);
  if(dialogs.some(e=>!e.contains(dialog)&&!dialog.contains(e)))return fail('Há outra janela aberta no SIAGE.');
  const parsed=String(r.displayDate||'').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if(!parsed||Number(parsed[3])!==r.year)return fail('A data planejada não pertence ao ano consultado.');
  const day=Number(parsed[1]),month=Number(parsed[2]),year=Number(parsed[3]);
  const check=new Date(Date.UTC(year,month-1,day));
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return fail('Data planejada inválida.');
  const names=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const requestedMonth=names[month-1];
  const gridMonth=()=>{
   const values=[...dialog.querySelectorAll('h1,h2,h3,h4,h5,h6,strong,b,div,p,span')]
    .filter(e=>shown(e)&&!e.closest('select,[role="listbox"],app-autocomplete,p-dropdown,[role="combobox"],.ui-dropdown,.p-dropdown'))
    .map(text).filter(t=>names.includes(t));
   const unique=[...new Set(values)];return unique.length===1?unique[0]:null;
  };
  // If the calendar already shows the requested month, do not operate its selector.
  if(gridMonth()!==requestedMonth){
   const selects=[...dialog.querySelectorAll('select')].filter(visible).filter(e=>[...e.options].some(o=>names.includes(norm(o.textContent))));
   if(selects.length>1)return fail('Há mais de um seletor de mês.');
   if(selects.length===1){
    const select=selects[0],options=[...select.options].filter(o=>norm(o.textContent)===requestedMonth&&!o.disabled);
    if(options.length!==1)return fail('O mês planejado não está disponível.');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,options[0].value);
    select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));
   }else{
    const candidates=[...dialog.querySelectorAll('app-autocomplete,p-dropdown,[role="combobox"],.ui-dropdown,.p-dropdown')].filter(shown);
    const widgets=candidates.filter(e=>!candidates.some(parent=>parent!==e&&parent.contains(e)));
    if(widgets.length!==1)return fail('O seletor de mês não foi identificado.');
    const widget=widgets[0];
    const toggles=[...widget.querySelectorAll('button,.ui-dropdown-trigger,.p-dropdown-trigger')].filter(visible);
    const triggers=toggles.filter(e=>!toggles.some(parent=>parent!==e&&parent.contains(e)));
    if(triggers.length>1)return fail('O seletor de mês possui controles ambíguos.');
    const trigger=triggers[0]||widget;if(!visible(trigger))return fail('O seletor de mês está indisponível.');
    trigger.click();
    let option=null;
    for(let n=0;n<20;n++){
     await new Promise(resolve=>setTimeout(resolve,100));
     const matches=[...document.querySelectorAll('[role="option"],.ui-dropdown-item,.p-dropdown-item')]
      .filter(e=>visible(e)&&text(e)===requestedMonth&&!e.closest('.disabled,.ui-state-disabled,.p-disabled,[aria-disabled="true"]'));
     const unique=matches.filter(e=>!matches.some(parent=>parent!==e&&parent.contains(e)));
     if(unique.length>1)return fail('Mais de uma opção corresponde ao mês planejado.');
     if(unique.length===1){option=unique[0];break;}
    }
    if(!option)return fail('O mês planejado não apareceu nas opções do seletor.');
    option.click();
   }
  }
  let stable=null;
  for(let n=0;n<24;n++){
   await new Promise(resolve=>setTimeout(resolve,150));
   if(!shown(dialog)||location.pathname!==list)return fail('A tela mudou durante a seleção de data.');
   // The calendar's displayed month must agree after any dropdown transition.
   if(gridMonth()!==requestedMonth)continue;
   const matches=[...dialog.querySelectorAll('.calendario-dia,button,a,[role="button"]')].filter(e=>shown(e)&&/^\d{1,2}$/.test(text(e))&&Number(text(e))===day);
   // A button/span inside a day container represents one target, not two dates.
   const candidates=matches.filter(e=>!matches.some(parent=>parent!==e&&parent.contains(e)));
   if(candidates.length!==1){stable=null;continue;}
   const target=candidates[0];
   if(target.closest('.registrado'))return fail('Esta data já está registrada no calendário. Consulte a lista antes de continuar.');
   if(!visible(target)||target.closest('.disabled,[disabled],[aria-disabled="true"]'))return fail('Esta data está indisponível para registro.');
   const stamp=dialog.innerHTML;
   if(stable!==stamp){stable=stamp;continue;}
   const registerButtons=()=>[...dialog.querySelectorAll('button,a,[role="button"]')].filter(e=>visible(e)&&text(e)==='registrar'&&!e.closest('.disabled,[aria-disabled="true"]'));
   const before=registerButtons().length;
   target.click();
   // This portal variant selects the day first and reveals Registrar afterwards.
   for(let step=0;step<25;step++){
    await new Promise(resolve=>setTimeout(resolve,100));
    if(formPath(location.pathname))return {ok:true};
    if(location.pathname!==list)return fail('A tela mudou após escolher o dia.');
    if(!shown(dialog))continue;
    const controls=registerButtons();
    if(controls.length>1)return fail('Mais de um botão Registrar foi encontrado na janela.');
    if(!controls.length)continue;
    if(gridMonth()!==requestedMonth)return fail('O mês mudou depois da seleção do dia.');
    const cells=[...dialog.querySelectorAll('.calendario-dia,button,a,[role="button"]')].filter(e=>shown(e)&&/^\d{1,2}$/.test(text(e))&&Number(text(e))===day);
    const dayCells=cells.filter(e=>!cells.some(parent=>parent!==e&&parent.contains(e)));
    if(dayCells.length!==1||dayCells[0].closest('.registrado,.disabled,[disabled],[aria-disabled="true"]'))return fail('O dia planejado deixou de estar disponível.');
    const marked=[...dialog.querySelectorAll('.calendario-dia.selected,.calendario-dia.selecionado,.calendario-dia.selecionada,.calendario-dia.active,[aria-selected="true"],[aria-pressed="true"]')].filter(e=>shown(e)&&/^\d{1,2}$/.test(text(e)));
    if(marked.some(e=>Number(text(e))!==day))return fail('O calendário indica uma data selecionada diferente da planejada.');
    if(before!==0&&!marked.some(e=>Number(text(e))===day))return fail('O portal não confirmou qual dia está selecionado.');
    const liveHeader=[...document.querySelectorAll('a')].find(e=>shown(e)&&text(e).startsWith('ano letivo:'));
    if((liveHeader?.innerText||liveHeader?.textContent||'').replace(/\s+/g,' ').trim()!==headerText)return fail('A conta ou o ano mudou antes de abrir o formulário.');
    controls[0].click();return {ok:true};
   }
   return fail('O botão Registrar não ficou disponível após selecionar o dia.');
  }
  return fail('O calendário não confirmou o mês e o dia planejados.');
 }
 if([...document.querySelectorAll('[role="dialog"],.modal.show')].some(modalVisible)||[...document.querySelectorAll('input[type="password"]')].some(e=>visible(e)&&!e.closest('[hidden],[aria-hidden="true"]')&&!(e.closest('.modal')&&!e.closest('.modal').classList.contains('show'))))return fail('Há uma janela ou tela de acesso aberta.');
 if(r.action==='open'){
  if(location.pathname!==list)return fail('Abra os registros de aula da turma selecionada.');
  const labels=/^(registrar(?: aulas?)?|cadastrar(?: aulas?)?|adicionar aula|novo registro(?: de aula)?|nova aula|novo)$/;
  const candidates=[...document.querySelectorAll('a,button,[role="button"]')].filter(e=>{
   if(!visible(e)||e.closest('tbody,[aria-disabled="true"],.disabled'))return false;
   if(e.tagName==='A'){
    const href=e.getAttribute('href');
    if(href&&href!=='#'){const u=new URL(href,location.href);return u.origin===location.origin&&formPath(u.pathname)&&!u.search&&!u.hash;}
   }
   return [text(e),norm(e.getAttribute('aria-label')),norm(e.getAttribute('title'))].some(t=>labels.test(t));
  });
  if(candidates.length!==1)return fail('O botão de novo registro não foi identificado.');
  candidates[0].click();return {ok:true};
 }
 if(!formPath(location.pathname))return fail('O formulário novo da turma não está aberto.');
 const dates=[...document.querySelectorAll('input[placeholder="dd/mm/aaaa"]')].filter(shown);
 const periods=[...document.querySelectorAll('select')].filter(e=>visible(e)&&[...e.options].some(o=>/^[1-4]\s*[º°oa]?\s*periodo$/.test(norm(o.textContent))));
 const periodInputs=[...document.querySelectorAll('app-autocomplete[name="periodo"] input')].filter(shown);
 const buttons=[...document.querySelectorAll('button')].filter(visible),saves=buttons.filter(e=>text(e)==='salvar');
 if(saves.length!==1||buttons.some(e=>text(e)==='atualizar')||dates.length!==1||periods.length+periodInputs.length!==1)return fail('Os controles do formulário novo não foram identificados.');
 const date=dates[0],period=periods[0],periodValue=()=>period?period.selectedOptions[0]?.textContent:periodInputs[0]?.value;
 if(r.action==='date'){
  const changed=e=>{for(const type of ['input','change','blur'])e.dispatchEvent(new Event(type,{bubbles:true}));};
  if(date.value!==r.displayDate){
  if(date.disabled||date.readOnly){
   const container=date.closest('p-calendar,.ui-calendar,.p-calendar')||date.parentElement;
   const triggers=[...container.querySelectorAll('button')].filter(e=>visible(e)&&e.type==='button'&&!/^(salvar|registrar|confirmar|cancelar)$/.test(text(e)));
   if(triggers.length!==1)return fail('O botão do calendário de data não foi identificado.');
   triggers[0].click();
   const months=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
   const [day,month,year]=r.displayDate.split('/').map(Number);
   let picked=false;
   for(let n=0;n<37;n++){
    await new Promise(resolve=>setTimeout(resolve,100));
    const calendars=[...document.querySelectorAll('.ui-datepicker,.p-datepicker')].filter(shown);
    if(calendars.length!==1)return fail('O calendário aberto não foi identificado.');
    const cal=calendars[0],monthText=norm(cal.querySelector('.ui-datepicker-month,.p-datepicker-month')?.textContent),yearText=norm(cal.querySelector('.ui-datepicker-year,.p-datepicker-year')?.textContent);
    const m=months.indexOf(monthText)+1,y=Number(yearText);
    if(!m||!Number.isInteger(y)||y<2000)return fail('O mês e o ano do calendário não foram reconhecidos.');
    const delta=(year-y)*12+month-m;
    if(!delta){
     const choices=[...cal.querySelectorAll('td a,td span,td button')].filter(e=>visible(e)&&text(e)===String(day)&&!e.closest('.ui-datepicker-other-month,.p-datepicker-other-month,.ui-state-disabled,.p-disabled,[aria-disabled="true"]')&&!e.querySelector('a,span,button'));
     if(choices.length!==1)return fail('O dia planejado não está disponível no calendário.');
     choices[0].click();picked=true;break;
    }
    const control=cal.querySelector(delta>0?'.ui-datepicker-next,.p-datepicker-next':'.ui-datepicker-prev,.p-datepicker-prev');
    if(!visible(control)||control.closest('.ui-state-disabled,.p-disabled,[aria-disabled="true"]'))return fail('A navegação do calendário não está disponível.');
    control.click();
   }
   if(!picked)return fail('A data está fora do intervalo de navegação do calendário.');
  }else{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(date,r.displayDate);changed(date);}
  }
  await new Promise(resolve=>setTimeout(resolve,150));
  if(norm(periodValue())!==norm(r.periodLabel)){
   if(period){
    const options=[...period.options].filter(o=>norm(o.textContent)===norm(r.periodLabel)&&!o.disabled);
    if(options.length!==1||period.disabled)return fail('O período planejado não está disponível.');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(period,options[0].value);changed(period);
   }else{
    const toggle=document.querySelector('app-autocomplete[name="periodo"] button');if(!visible(toggle))return fail('O período automático não corresponde ao planejamento.');
    toggle.click();await new Promise(resolve=>setTimeout(resolve,100));
    const options=[...document.querySelectorAll('[role="option"]')].filter(e=>visible(e)&&text(e)===norm(r.periodLabel));
    if(options.length!==1)return fail('O período planejado não foi localizado.');options[0].click();
   }
  }
  await new Promise(resolve=>setTimeout(resolve,150));
  if(date.value!==r.displayDate||norm(periodValue())!==norm(r.periodLabel))return fail('O SIAGE não manteve a data ou o período selecionado.');
  return {ok:true};
 }
 if(r.action!=='save')return fail('Ação desconhecida.');
 if(date.value!==r.displayDate||norm(periodValue())!==norm(r.periodLabel))return fail('A data ou o período mudou antes de salvar.');
 const content=document.getElementById('textarea-objetosConhecimento'),observation=document.getElementById('observacoes');
 const mode=document.getElementById(r.mode==='Avaliação'?'option-AVALIACAO':'option-AULA'),type=document.getElementById('option-AVULSO');
  const methodSelected=method=>{
    const native=[...document.querySelectorAll('select')].filter(e=>visible(e)&&[...e.options].some(o=>norm(o.textContent)===norm(method)));
    if(native.length)return native.length===1&&norm(native[0].selectedOptions[0]?.textContent)===norm(method);
    // SIAGE stores chosen methods in a separate list, after the autocomplete row.
    const lists=[...document.querySelectorAll('app-list-box[name="metodologiaData"]')].filter(visible);
    if(lists.length>1)return false;
    const fallback=document.querySelector('app-autocomplete[name="metodologia"]')?.parentElement;
    const area=lists[0]||fallback;if(!area)return false;
    const dropdown='[role="listbox"],[role="option"],.ui-autocomplete-panel,.p-autocomplete-panel,.ui-dropdown-panel,.p-dropdown-panel';
    return [area,...area.querySelectorAll('*')].some(e=>{
      if(!visible(e)||e.closest(dropdown))return false;
      const own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ');
      if(norm(own)===norm(method))return true;
      const copy=e.cloneNode(true);
      for(const icon of copy.querySelectorAll('button,svg,i,[aria-hidden="true"],.close,.pi,.fa,.ui-chips-token-icon'))icon.remove();
      return norm(copy.textContent)===norm(method);
    });
  };
 const selectedMethod=methodSelected(r.method);
 if(!visible(content)||!visible(observation)||content.value!==r.content||observation.value!==r.observations||!mode?.checked||!type?.checked||!selectedMethod)return fail('Os campos mudaram ou a metodologia não foi confirmada.');
 const form=saves[0].closest('form');
 if(form&&!form.checkValidity())return fail('Há campos obrigatórios não preenchidos no SIAGE.');
 if([...document.querySelectorAll('[aria-invalid="true"],.invalid-feedback')].some(visible))return fail('O SIAGE indica campos inválidos.');
 saves[0].click();return {ok:true};
}
if(typeof module==='object'&&module.exports)module.exports=automateLessonControl;
