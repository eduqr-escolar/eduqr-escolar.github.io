/* Visible frequency controls mapped from the teacher's SIAGE flow. No roster writes. */
async function automateAttendanceControl(r){
 'use strict';
 const fail=reason=>({ok:false,reason});
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
 const text=e=>norm(e?.innerText||e?.textContent).replace(/[\uE000-\uF8FF]/g,'').trim();
 // A confirmation dialog can mark the background aria-hidden/inert. Keep
 // identity and read-only value checks distinct from interactive visibility.
 const rendered=e=>!!e&&e.isConnected&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).opacity!=='0'&&!e.closest('[hidden]')&&!(e.closest('.modal')&&!e.closest('.modal').classList.contains('show'));
 const shown=e=>rendered(e)&&!e.closest('[aria-hidden="true"],[inert]');
 const enabled=e=>shown(e)&&!e.disabled&&!e.closest('[aria-disabled="true"],.disabled');
 const list='/diario/minhas-turmas/listagem-turmas/turma/'+r.routeId+'/frequencia',form=list+'/cadastrar';
 const headerValue=()=>{const values=[...new Set([...document.querySelectorAll('a')].filter(e=>rendered(e)&&text(e).startsWith('ano letivo:')).map(h=>(h.innerText||h.textContent||'').replace(/\s+/g,' ').trim()))];return values.length===1?values[0]:'';};
 function context(){
  if(location.origin!=='https://professor.see.pb.gov.br'||![list,form].includes(location.pathname))throw Error('A turma ou tela do SIAGE mudou.');
  const header=headerValue();let hash=2166136261;for(const ch of header)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  if(!header||Number(header.match(/\b20\d{2}\b/)?.[0])!==r.year||(hash>>>0).toString(16)!==r.scope)throw Error('A conta ou o ano letivo mudou.');
 }
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const dialogs=()=>[...document.querySelectorAll('[role="dialog"],[role="alertdialog"],.modal.show,.swal2-popup,.swal-modal')].filter(shown);
 const change=field=>{for(const event of ['input','change','blur'])field.dispatchEvent(new Event(event,{bubbles:true}));};
 function dateField(background=false){const all=[...document.querySelectorAll('input[placeholder="dd/mm/aaaa"]')].filter(background?rendered:shown);if(all.length!==1)throw Error('O campo Data não foi identificado de forma única.');return all[0];}
 function widget(background=false){const el=document.getElementById('mutiselect-tempo');if(!(background?rendered:shown)(el))throw Error('O seletor de tempos não foi reconhecido.');return el;}
 function period(background=false){
  const visible=background?rendered:shown;
  const native=[...document.querySelectorAll('select')].filter(visible).filter(el=>[...el.options].some(o=>/^[1-4]\s*[º°oa]?\s*(periodo|bimestre)$/.test(norm(o.textContent))));
  if(native.length>1)throw Error('Mais de um campo Período foi identificado.');
  if(native.length)return Number(norm(native[0].selectedOptions[0]?.textContent).match(/^([1-4])\s*[º°oa]?\s*(?:periodo|bimestre)$/)?.[1])||null;
  let areas=[...document.querySelectorAll('app-autocomplete[name="periodo"]')].filter(visible);
  if(!areas.length){const labels=[...document.querySelectorAll('label')].filter(visible).filter(el=>text(el)==='periodo');
   if(labels.length===1){const label=labels[0],control=label.htmlFor&&document.getElementById(label.htmlFor);areas=[control||label.parentElement];}
  }
  if(areas.length!==1)return null;
  const el=areas[0],values=[el.value||'',text(el),...[...el.querySelectorAll('input')].filter(visible).map(e=>e.value)];
  const numbers=[...new Set(values.flatMap(value=>[...norm(value).matchAll(/\b([1-4])\s*[º°oa]?\s*(?:periodo|bimestre)\b/g)].map(m=>Number(m[1]))))];
  return numbers.length===1?numbers[0]:null;
 }
 const timeValue=value=>norm(value).match(/^([1-9])\s*[º°oa.]?\s*tempos?$/)?.[1]||null;
 function summary(background=false){
  const root=widget(background),native=root.tagName==='SELECT'?root:root.querySelector('select[multiple]');
  if(native)return [...native.selectedOptions].map(o=>timeValue(o.textContent)).filter(Boolean).sort();
  const labels=[...root.querySelectorAll('.ui-multiselect-label')].filter(background?rendered:shown);
  if(labels.length!==1)throw Error('A seleção dos tempos não foi confirmada no campo Tempo.');
  const value=text(labels[0]);if(value==='selecione')return [];
  const values=value.split(/\s*[,;]\s*/).map(timeValue);
  if(!values.length||values.some(v=>!v)||new Set(values).size!==values.length)throw Error('O texto dos tempos selecionados não foi reconhecido.');
  return values.sort();
 }
 function fields(background=false){
  if(location.pathname!==form||dateField(background).value!==r.displayDate||!period(background)||r.period&&period(background)!==r.period)throw Error('A data ou o período mudou antes da confirmação.');
  if(JSON.stringify(summary(background))!==JSON.stringify(r.times.map(String).sort()))throw Error('Os tempos selecionados não correspondem ao planejamento.');
 }
 function trigger(){
  const root=widget(),labels=[...root.querySelectorAll('.ui-multiselect-label')].filter(enabled);
  if(labels.length===1)return labels[0];
  const options=[...root.querySelectorAll('button,[role="combobox"]')].filter(enabled);
  const outer=options.filter(el=>!options.some(other=>other!==el&&other.contains(el)));
  if(outer.length!==1)throw Error('O botão para abrir os tempos não foi reconhecido.');return outer[0];
 }
 function timeOptions(){
  const root=widget(),id=root.getAttribute('aria-controls')||root.querySelector('[aria-controls]')?.getAttribute('aria-controls'),extra=id&&document.getElementById(id);
  const scopes=extra&&!root.contains(extra)?[root,extra]:[root];
  const candidates=[...new Set(scopes.flatMap(area=>[...area.querySelectorAll('li,[role="option"],label')]))].filter(shown).filter(el=>!el.closest('.ui-multiselect-label')&&timeValue(text(el)));
  const selected=summary();
  return candidates.filter(el=>!candidates.some(parent=>parent!==el&&parent.contains(el))).map(el=>{
   // A label can be a sibling of the checkbox component rather than its parent.
   // Expand only within the same time option, never into other times or the roster.
   const labelText=text(el);
   while(!el.matches('li,[role="option"],p-multiselectitem')&&el.parentElement&&el.parentElement!==root&&scopes.some(area=>area.contains(el.parentElement))&&text(el.parentElement)===labelText&&!el.querySelector('input[type="checkbox"],[aria-checked],[aria-selected]'))el=el.parentElement;
   const input=el.querySelector('input[type="checkbox"]')||(el.tagName==='LABEL'&&el.htmlFor?document.getElementById(el.htmlFor):null);
   // The real SIAGE diagnostic shows a div.ui-chkbox-box inside each
   // p-multiselectitem > li. Its parent host does not perform the selection.
   const boxes=[...el.querySelectorAll('.ui-chkbox-box')].filter(shown);
   if(boxes.length>1)throw Error('Mais de uma caixa corresponde ao mesmo tempo.');
   const checkbox=boxes[0]||(el.matches('[role="checkbox"]')?el:el.querySelector('[role="checkbox"]'));
   let checked=input?.type==='checkbox'?input.checked:undefined;
   const aria=[el,...el.querySelectorAll('[aria-checked],[aria-selected]')].flatMap(node=>[node.getAttribute('aria-checked'),node.getAttribute('aria-selected')]).filter(value=>['true','false'].includes(value));
   if(checked===undefined&&new Set(aria).size>1)throw Error('O SIAGE apresenta estados divergentes para uma caixa de tempo.');
   if(checked===undefined&&aria.length)checked=aria[0]==='true';
   // Some custom options have no native checkbox or ARIA state. In that case use
   // the field's explicit selected-time text, and verify that text after every click.
   if(checked===undefined)checked=selected.includes(timeValue(text(el)));
   return {el,input,checkbox,time:timeValue(text(el)),checked};
  });
 }
 try{
  context();
  if(r.action==='open'){
   if(location.pathname!==list||dialogs().length)throw Error('Deixe a listagem de Frequência aberta, sem janelas.');
   const choices=[...document.querySelectorAll('a,button,[role="button"]')].filter(enabled).filter(el=>!el.closest('tbody')).filter(el=>{
    if(![text(el),norm(el.getAttribute('aria-label')),norm(el.title)].includes('registrar frequencia'))return false;
    if(el.tagName==='A'&&el.getAttribute('href')&&el.getAttribute('href')!=='#'){const u=new URL(el.href,location.href);return u.origin===location.origin&&u.pathname===form&&!u.search&&!u.hash;}return true;
   });
   if(choices.length!==1)throw Error('O botão Registrar Frequência não foi identificado.');choices[0].click();return {ok:true};
  }
  if(location.pathname!==form)throw Error('Abra um novo registro de frequência da turma.');
  const parsed=String(r.displayDate||'').match(/^(\d{2})\/(\d{2})\/(20\d{2})$/),iso=parsed&&parsed[3]+'-'+parsed[2]+'-'+parsed[1];
  if(!parsed||Number(parsed[3])!==r.year||isNaN(new Date(iso))||new Date(iso).toISOString().slice(0,10)!==iso||!Array.isArray(r.times)||!r.times.length||r.times.some(t=>!Number.isInteger(t)||t<1||t>9)||new Set(r.times).size!==r.times.length)throw Error('Data ou tempos inválidos.');
  if(r.action==='password'){
   const inputs=[...document.querySelectorAll('input')].filter(shown).filter(el=>el.type==='password'||norm(el.placeholder)==='digite a senha');
   if(!inputs.length)return {ok:true,pending:false};
   if(inputs.length!==1||!r.password)throw Error('Confira o campo de senha no SIAGE.');
   const input=inputs[0];let dialog=input.closest('[role="dialog"],[role="alertdialog"],.modal.show,.swal2-popup,.swal-modal');
   if(!dialog)for(let el=input.parentElement;el&&el!==document.body;el=el.parentElement){if(/confirmacao da sua senha.*concluir o lancamento do registro/.test(text(el))){dialog=el;break;}}
   if(!dialog||!/confirmacao da sua senha.*concluir o lancamento do registro/.test(text(dialog))||dialogs().some(el=>!el.contains(input)&&!dialog.contains(el)))throw Error('A janela de confirmação de senha não foi reconhecida.');
   const buttons=[...dialog.querySelectorAll('button')].filter(shown).filter(el=>text(el)==='confirmar');
   if(buttons.length!==1||input.readOnly||input.disabled)throw Error('O botão Confirmar ou o campo de senha está indisponível.');
   fields(true);
   input.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,r.password);change(input);
   for(let n=0;n<20;n++){
    await wait(100);context();fields(true);
    if(!shown(dialog)||!shown(input)||input.value!==r.password)throw Error('A confirmação de senha mudou antes do envio.');
    if(enabled(buttons[0])){buttons[0].click();return {ok:true,pending:true};}
   }
   throw Error('O botão Confirmar não ficou disponível após a senha.');
  }
  if(dialogs().length||[...document.querySelectorAll('input[type="password"]')].some(shown))throw Error('Há uma janela aberta no SIAGE.');
  widget();
  if(r.action==='date'){
   let input=dateField();
   if(input.value&&input.value!==r.displayDate)throw Error('O formulário já contém outra data. Abra um novo registro.');
   if(input.value!==r.displayDate){
    const area=input.closest('p-calendar,.ui-calendar,.p-calendar')||input.parentElement;
    const buttons=[...area.querySelectorAll('button')].filter(enabled).filter(el=>el.type==='button');
    // Angular can discard a DOM-only value even when the input looks editable.
    // Prefer the portal's calendar so its own selection handler updates the model.
    if(buttons.length||input.readOnly||input.disabled){
     if(buttons.length!==1)throw Error('O botão do calendário de Data não foi reconhecido.');buttons[0].click();
     const months=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];let picked=false;
     const position=cal=>{
      const month=cal.querySelector('.ui-datepicker-month,.p-datepicker-month'),year=cal.querySelector('.ui-datepicker-year,.p-datepicker-year');
      return [months.indexOf(norm(month?.selectedOptions?.[0]?.textContent||month?.textContent))+1,Number(norm(year?.selectedOptions?.[0]?.textContent||year?.textContent))];
     };
     for(let step=0;step<37;step++){
      let cal=null,m=null,y=null;
      for(let n=0;n<40;n++){
       await wait(100);context();
       const calendars=[...document.querySelectorAll('.ui-datepicker,.p-datepicker')].filter(shown);
       if(calendars.length>1)throw Error('Há mais de um calendário de Data aberto.');
       if(calendars.length===1){const current=position(calendars[0]);if(current[0]&&Number.isInteger(current[1])&&current[1]>=2000){cal=calendars[0];[m,y]=current;break;}}
      }
      if(!cal)throw Error('O calendário não confirmou o mês e o ano.');
      const delta=(r.year-y)*12+Number(parsed[2])-m;
      if(!delta){
       const choices=[...cal.querySelectorAll('td a,td span,td button')].filter(enabled).filter(el=>text(el)===String(Number(parsed[1]))&&!el.querySelector('a,span,button')&&!el.closest('.ui-datepicker-other-month,.p-datepicker-other-month,.ui-state-disabled,.p-disabled'));
       if(choices.length!==1)throw Error('O dia não está disponível no calendário.');choices[0].click();picked=true;break;
      }
      const arrow=cal.querySelector(delta>0?'.ui-datepicker-next,.p-datepicker-next':'.ui-datepicker-prev,.p-datepicker-prev');
      if(!enabled(arrow))throw Error('A navegação do calendário está indisponível.');
      const before=[m,y].join('/');arrow.click();let changed=false;
      for(let n=0;n<30;n++){await wait(100);context();const current=[...document.querySelectorAll('.ui-datepicker,.p-datepicker')].filter(shown);if(current.length===1){const next=position(current[0]);if(next[0]&&Number.isInteger(next[1])&&next[1]>=2000&&next.join('/')!==before){changed=true;break;}}}
      if(!changed)throw Error('O calendário não confirmou a mudança de mês.');
     }
     if(!picked)throw Error('A data está fora do intervalo do calendário.');
    }else{input.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,r.displayDate);change(input);}
   }
   let stable=null;
   for(let n=0;n<40;n++){
    await wait(150);context();input=dateField();const value=period();
    if(input.value!==r.displayDate){stable=null;if(input.value)throw Error('O SIAGE apresentou outra data após a seleção.');continue;}
    if(value&&stable===value)return {ok:true,period:value};stable=value;
   }
   if(dateField().value!==r.displayDate)throw Error('O SIAGE não manteve a data após a seleção. Confira o campo Data no portal.');
   throw Error('O SIAGE não preencheu automaticamente o Período para a data.');
  }
  if(r.action==='times'){
   if(dateField().value!==r.displayDate||!r.period||period()!==r.period)throw Error('A data ou o período mudou antes da escolha dos tempos.');
   const root=widget(),target=r.times.map(String).sort(),selected=summary();
   if(selected.some(time=>!target.includes(time)))throw Error('O formulário contém tempos diferentes do planejamento.');
   if(JSON.stringify(selected)===JSON.stringify(target))return {ok:true};
   const native=root.tagName==='SELECT'?root:root.querySelector('select[multiple]');
   if(native){
    if(!native.multiple||!enabled(native))throw Error('O seletor não permite vários tempos.');
    for(const time of target){const options=[...native.options].filter(o=>timeValue(o.textContent)===time&&!o.disabled);if(options.length!==1)throw Error('Um tempo não está disponível no seletor.');}
    for(const option of native.options)option.selected=target.includes(timeValue(option.textContent));change(native);
   }else{
    trigger().click();
    for(const time of target){
     let item=null;
     for(let n=0;n<20;n++){await wait(100);context();const options=timeOptions(),matches=options.filter(o=>o.time===time);if(options.some(o=>o.checked&&!target.includes(o.time)))throw Error('Há outro tempo selecionado no SIAGE.');if(matches.length>1)throw Error('Há opções de tempos duplicadas.');if(matches.length===1){item=matches[0];break;}}
     if(!item)throw Error('O '+time+'º Tempo não foi localizado nas opções abertas.');
     if(!item.checked){
      const clickable=item.checkbox||item.el;
      if(!enabled(clickable)||item.input?.disabled||clickable.closest('.ui-state-disabled,.p-disabled'))throw Error('O tempo está indisponível.');clickable.click();
      let checked=false;
      for(let n=0;n<20;n++){await wait(100);context();const matches=timeOptions().filter(o=>o.time===time);if(matches.length===1&&matches[0].checked){checked=true;break;}}
      if(!checked)throw Error('O SIAGE não confirmou a marcação do tempo.');
     }
    }
    const options=timeOptions();if(options.filter(o=>o.checked).map(o=>o.time).sort().join(',')!==target.join(','))throw Error('As caixas marcadas não correspondem aos tempos planejados.');
    const closes=[...root.querySelectorAll('.ui-multiselect-close')].filter(enabled);
    if(closes.length>1)throw Error('Mais de um botão fecha a lista de tempos.');
    if(closes.length===1)closes[0].click();else trigger().click();
   }
   for(let n=0;n<20;n++){await wait(100);context();if(summary().join(',')===target.join(',')){fields();return {ok:true};}}
   throw Error('O campo Tempo não confirmou os tempos selecionados.');
  }
  if(r.action!=='save')throw Error('Ação de frequência desconhecida.');
  fields();const buttons=[...document.querySelectorAll('button')].filter(shown),saves=buttons.filter(el=>text(el)==='salvar');
  if(saves.length!==1||!enabled(saves[0])||buttons.some(el=>text(el)==='atualizar'))throw Error('O botão Salvar do novo registro não foi identificado.');
  const formEl=saves[0].closest('form');if(formEl&&!formEl.checkValidity())throw Error('Há campos obrigatórios não preenchidos.');
  if([...document.querySelectorAll('[aria-invalid="true"],.invalid-feedback')].some(shown))throw Error('O SIAGE indica campos inválidos.');
  context();fields();saves[0].click();return {ok:true};
 }catch(error){return fail(error.message||'Não foi possível confirmar os controles da frequência.');}
}
if(typeof module==='object'&&module.exports)module.exports=automateAttendanceControl;
