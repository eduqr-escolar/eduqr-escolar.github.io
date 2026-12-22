/* Experimental draft-only adapter. Invoked explicitly in an already-open, empty NEW lesson form.
   This function is self-contained because Chrome serializes it for isolated-world injection. */
async function prepareLessonDraft(draft){
  'use strict';
  const fail=(reason,partial=false)=>({ok:false,reason,partial});
  const visible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&!e.disabled;
  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
  if(location.origin!=='https://professor.see.pb.gov.br')return fail('Abra o portal oficial do SIAGE.');
  const route=location.pathname.match(/\/diario\/minhas-turmas\/listagem-turmas\/turma\/([^/]+)\/registro-aula(?:\/|$)/);
  if(!route||route[1]!==draft.routeId)return fail('Abra o novo registro de aula da turma correta no SIAGE.');
  const year=[...document.querySelectorAll('a')].find(e=>norm(e.textContent).startsWith('ano letivo:'))?.textContent.match(/\b(20\d{2})\b/)?.[1];
  if(year!==String(draft.year))return fail('O ano selecionado no SIAGE é diferente do planejamento.');
  const buttons=[...document.querySelectorAll('button')].filter(visible);
  // Reject an editing view, ambiguous form, or any save-like control not recognized.
  if(buttons.some(e=>norm(e.innerText||e.textContent)==='atualizar')||!buttons.some(e=>norm(e.innerText||e.textContent)==='salvar')||
     /ultima atualizacao em/i.test(norm(document.body.innerText||document.body.textContent)))return fail('O formulário de novo registro não foi confirmado. Não foi feito nenhum preenchimento.');
  const dateFields=[...document.querySelectorAll('input[placeholder="dd/mm/aaaa"]')].filter(e=>e.getClientRects().length>0);
  const date=dateFields.length===1?dateFields[0].value:'';
  if(date!==draft.displayDate)return fail('Confira a data do novo registro no SIAGE.');
  const periodFields=[...document.querySelectorAll('app-autocomplete[name="periodo"] input')].filter(e=>e.getClientRects().length>0);
  if(periodFields.length!==1||norm(periodFields[0].value)!==norm(draft.periodLabel))return fail('Confira o período selecionado no SIAGE.');
  const mode=document.getElementById(draft.mode==='Avaliação'?'option-AVALIACAO':'option-AULA');
  const type=document.getElementById('option-AVULSO');
  const getContent=()=>document.getElementById('textarea-objetosConhecimento');
  const getObservation=()=>document.getElementById('observacoes');
  const content=getContent(),observation=getObservation();
  // Only known controls, in an empty form. Never overwrite text the teacher typed.
  if(!visible(mode)||!visible(type)||!visible(content)||!visible(observation))return fail('Os campos esperados não estão disponíveis. Use o rascunho copiado.');
  if((content.value.trim()&&content.value.trim()!==draft.content)||(observation.value.trim()&&observation.value.trim()!==draft.observations))return fail('O formulário contém texto diferente. Não sobrescrevi os dados.');
  const methodBox=document.querySelector('app-autocomplete[name="metodologia"]');
  const methodArea=methodBox?.parentElement;
  const dropdown=methodBox?.querySelector('button');
  if(!visible(dropdown)||!methodArea)return fail('O seletor de metodologia não foi localizado. Use o rascunho copiado.');
  const selected=()=>[...methodArea.querySelectorAll('*')].some(e=>e.children.length===0&&visible(e)&&norm(e.textContent)===norm(draft.method)&&!e.closest('[role="listbox"]'));
  // The text entry and clicks below affect only draft controls; there is intentionally no save click, Enter key, fetch or form submission.
  try{
    if(!mode.checked)mode.click();if(!type.checked)type.click();
    // Angular may replace an input when a radio is changed.
    await new Promise(r=>setTimeout(r,100));
    const c=getContent(),o=getObservation();
    if(!visible(c)||!visible(o))return fail('O formulário mudou após selecionar modo/tipo. Revise manualmente.',true);
    const set=(e,v)=>{const setter=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')?.set;setter.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
    if(c.value.trim()&&c.value.trim()!==draft.content||o.value.trim()&&o.value.trim()!==draft.observations)return fail('O formulário já contém texto diferente.',true);
    set(c,draft.content);set(o,draft.observations);
    if(!selected()){
      const current=document.querySelector('app-autocomplete[name="metodologia"] button');
      if(!visible(current))return fail('Conteúdo preparado; selecione a metodologia manualmente.',true);
      current.click();
      let option=null;
      for(let n=0;n<20;n++){
        const options=[...document.querySelectorAll('[role="option"]')].filter(e=>visible(e)&&norm(e.textContent)===norm(draft.method));
        if(options.length===1){option=options[0];break;}
        await new Promise(r=>setTimeout(r,100));
      }
      if(!option)return fail('Conteúdo preparado; metodologia não localizada. Selecione-a manualmente.',true);
      option.click();
      await new Promise(r=>setTimeout(r,100));
    }
    if(!selected())return fail('Conteúdo preparado; confira a metodologia escolhida no formulário.',true);
    if(getContent()?.value!==draft.content||getObservation()?.value!==draft.observations)return fail('O portal não confirmou todos os campos. Revise o rascunho.',true);
    return {ok:true,reason:'Rascunho preenchido no formulário. Confira os campos e decida se deseja salvar no próprio SIAGE.'};
  }catch{return fail('O formulário não pôde ser preenchido completamente. Confira o que foi preparado, sem salvar automaticamente.',true);}
}
if(typeof module==='object'&&module.exports)module.exports=prepareLessonDraft;
