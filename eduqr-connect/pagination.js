/* Clicks only the already rendered pagination controls. No submit, requests, or navigation outside the list. */
function paginateSiage(request) {
  'use strict';
  const fail=reason=>({ok:false,reason});
  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
  const tx=e=>(e?.innerText||e?.textContent||'').trim();
  const visible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  if(location.origin!=='https://professor.see.pb.gov.br'||location.pathname!==request.path)return fail('A página do SIAGE mudou.');
  const header=[...document.querySelectorAll('a')].find(e=>visible(e)&&norm(tx(e)).startsWith('ano letivo:'));
  const headerText=tx(header).replace(/\s+/g,' ').trim();
  const year=Number(headerText.match(/\b(20\d{2})\b/)?.[1]||0)||null;
  let scope=null;if(header){let h=2166136261;for(const ch of headerText){h=Math.imul(h^ch.charCodeAt(0),16777619)}scope=(h>>>0).toString(16);}
  if(year!==request.year||scope!==request.scope)return fail('O ano letivo ou a sessão do professor mudou.');
  if(!Number.isInteger(request.from)||!Number.isInteger(request.to)||request.to<1||Math.abs(request.to-request.from)!==1)return fail('Destino de paginação inválido.');
  const modalVisible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).opacity!=='0'&&!e.closest('[hidden],[aria-hidden="true"]')&&!(e.closest('.modal')&&!e.closest('.modal').classList.contains('show'));
  const base='/diario/minhas-turmas/listagem-turmas';
  if(request.screen==='classes'&&request.path!==base)return fail('Listagem de turmas não reconhecida.');
  if(request.screen==='lesson-list'&&!request.path.endsWith('/registro-aula'))return fail('Listagem de aulas não reconhecida.');
  if(request.screen==='attendance-list'&&!request.path.endsWith('/frequencia'))return fail('Listagem de frequência não reconhecida.');
  if(!['classes','lesson-list','attendance-list'].includes(request.screen))return fail('A paginação automática só funciona nas três listagens.');
  if([...document.querySelectorAll('[role="dialog"],.modal.show')].some(modalVisible))return fail('Feche o calendário ou qualquer janela aberta antes de consultar as páginas.');
  // Reject active filters; the actual values are never returned.
  if([...document.querySelectorAll('input[placeholder="dd/mm/aaaa"],input[role="searchbox"]')].filter(modalVisible).some(e=>e.value.trim()!=='')||
     [...document.querySelectorAll('.ui-multiselect-label')].filter(visible).some(e=>!/^selecione$/i.test(tx(e))))return fail('Os filtros estão ativos. Limpe-os antes da consulta.');
  const navs=[...document.querySelectorAll('nav,[role="navigation"],ul.ngx-pagination')].filter(e=>visible(e)&&/pagination/i.test(e.getAttribute('aria-label')||''));
  // Exclude nested copies of the same control, but reject separate ambiguous paginators.
  const unique=navs.filter(e=>!navs.some(other=>other!==e&&other.contains(e)));
  if(unique.length!==1)return fail('Não foi possível identificar um único controle de paginação.');
  const nav=unique[0];
  const active=nav.querySelector('[aria-current="page"],li.current,li.active,li.page-item.active,.active');
  const currentNode=[...nav.querySelectorAll('li,a,span')].find(e=>/You.re on page/i.test(e.textContent)&&/\d+\s*$/.test(e.textContent));
  const current=Number(tx(active).match(/(\d+)\s*$/)?.[1]||currentNode?.textContent.match(/You.re on page\s*(\d+)\s*$/i)?.[1]||0);
  if(current!==request.from)return fail('A página atual não corresponde à consulta. A navegação foi interrompida.');
  const allowed=e=>{
    if(!visible(e)||!nav.contains(e)||e.closest('[aria-disabled="true"],.disabled,[disabled]'))return false;
    if(e.tagName==='A'){
      const href=e.getAttribute('href');return href===null||href===''||href==='#';
    }
    return e.tagName==='BUTTON'&&e.getAttribute('type')==='button'&&!e.disabled;
  };
  const candidates=[...nav.querySelectorAll('a,button')].filter(allowed);
  const n=String(request.to);
  const numeric=candidates.filter(e=>[norm(tx(e)),norm(e.getAttribute('aria-label'))].some(t=>new RegExp('^(?:(?:page|pagina|go to page|ir para pagina)\\s*)?'+n+'$').test(t)));
  let control=numeric.length===1?numeric[0]:null;
  if(numeric.length>1)return fail('Mais de um controle aponta para a página desejada.');
  if(!control){
    const forward=request.to>request.from;
    const css=forward?'.pagination-next':'.pagination-previous';
    const re=forward?/^(?:page\s*)?(?:»|›|next|next page|proxima pagina|pagina seguinte)$/:/^(?:page\s*)?(?:«|‹|previous|previous page|pagina anterior|anterior)$/
    const matching=candidates.filter(e=>!!e.closest(css)||[norm(tx(e)),norm(e.getAttribute('aria-label')),norm(e.title)].some(t=>re.test(t)));
    if(matching.length!==1)return fail('O botão de avanço ou retorno não foi reconhecido.');
    control=matching[0];
  }
  control.click();
  return {ok:true,to:request.to};
}
if(typeof module==='object'&&module.exports)module.exports=paginateSiage;
