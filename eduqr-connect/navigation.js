/* Explicitly confined navigation: recognised read-only SIAGE controls, never a form submit. */
function navigateSiage(r){
  'use strict';
  const fail=reason=>({ok:false,reason});
  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\uE000-\uF8FF]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
  const tx=e=>(e?.innerText||e?.textContent||'').replace(/\s+/g,' ').trim();
  const visible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const modalVisible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).opacity!=='0'&&!e.closest('[hidden],[aria-hidden="true"]')&&!(e.closest('.modal')&&!e.closest('.modal').classList.contains('show'));
  const base='/diario/minhas-turmas/listagem-turmas';
  if(location.origin!=='https://professor.see.pb.gov.br'||location.pathname!==r.path)return fail('A tela do SIAGE mudou.');
  const header=[...document.querySelectorAll('a')].find(e=>visible(e)&&norm(tx(e)).startsWith('ano letivo:'));
  const headerText=tx(header);
  const year=Number(headerText.match(/\b(20\d{2})\b/)?.[1]||0)||null;
  let scope=null;if(header){let h=2166136261;for(const ch of headerText)h=Math.imul(h^ch.charCodeAt(0),16777619);scope=(h>>>0).toString(16);}
  if(!year||year!==r.year||scope!==r.scope)return fail('O ano letivo ou a sessão mudou.');
  const dialogs=[...document.querySelectorAll('[role="dialog"],.modal.show')].filter(modalVisible).filter((e,_,a)=>!a.some(x=>x!==e&&x.contains(e)));
  function allowed(e,expectedHref){
    if(!visible(e)||e.disabled||e.closest('[aria-disabled="true"],.disabled,[disabled]'))return false;
    if(e.tagName==='BUTTON')return e.getAttribute('type')==='button'||!e.closest('form');
    if(e.tagName==='A'){
      const href=e.getAttribute('href');if(href===null||href===''||href==='#')return true;
      try{const u=new URL(href,location.href);return !!expectedHref&&u.origin===location.origin&&u.pathname===expectedHref&&!u.search;}catch{return false;}
    }
    return e.getAttribute('role')==='tab'&&!e.closest('form');
  }
  const doClick=(list,expectedHref)=>{
    const candidates=[...new Set(list)].filter(e=>allowed(e,expectedHref));
    if(candidates.length!==1)return fail('Não foi localizado um único controle de navegação seguro.');
    candidates[0].click();return {ok:true};
  };
  const modalCalendar=d=>[...d.querySelectorAll('h1,h2,h3,h4,h5,h6')].some(e=>visible(e)&&norm(tx(e))==='calendario anual');
  const route=location.pathname.match(/^\/diario\/minhas-turmas\/listagem-turmas\/turma\/([^/]+)(?:\/([^/]+))?\/?$/);
  if(r.action==='close-calendar'){
    if(!route||route[1]!==r.classId||route[2]!=='registro-aula'||dialogs.length!==1||!modalCalendar(dialogs[0]))return fail('O calendário anual aberto não foi reconhecido.');
    return doClick([...dialogs[0].querySelectorAll('button')].filter(e=>norm(tx(e))==='voltar'));
  }
  if(dialogs.length)return fail('Há uma janela aberta no SIAGE. Feche-a antes de continuar.');
  if(r.action==='open-class'){
    if(location.pathname!==base||!r.target)return fail('A listagem de turmas não está aberta.');
    // Only the exact displayed row is eligible, never an ordinal or guessed route.
    if([...document.querySelectorAll('input[placeholder="dd/mm/aaaa"],input[role="searchbox"]')].filter(modalVisible).some(e=>e.value.trim()!=='')||
      [...document.querySelectorAll('.ui-multiselect-label')].filter(visible).some(e=>!/^selecione$/i.test(tx(e))))return fail('Os filtros estão ativos.');
    const table=[...document.querySelectorAll('table')].filter(visible).find(t=>['escola','etapa','turma','turno','componente curricular','carga horaria'].every(h=>[...t.querySelectorAll('th')].some(x=>norm(tx(x))===h)));
    if(!table)return fail('A tabela de turmas não foi reconhecida.');
    const fields=['school','stage','label','shift','subject','structure'];
    const matched=[...table.querySelectorAll('tbody tr')].filter(visible).filter(row=>{
      const cells=[...row.querySelectorAll(':scope > td')];return cells.length>=9&&fields.every((key,i)=>norm(tx(cells[i]))===norm(r.target[key]));
    });
    if(matched.length!==1)return fail('A turma não foi localizada de forma inequívoca nesta página.');
    const row=matched[0];
    const controls=[...row.querySelectorAll('button')].filter(e=>e.id==='btn-visualizar'&&norm(e.getAttribute('title')||e.getAttribute('aria-label'))==='visualizar');
    // The actual portal uses btn-visualizar with title/label Visualizar. Never press alternative row actions.
    return doClick(controls);
  }
  if(!route||route[1]!==r.classId)return fail('O diário aberto não corresponde à turma selecionada.');
  if(r.action==='open-calendar'){
    if(route[2]!=='registro-aula')return fail('Abra primeiro os registros de aula.');
    return doClick([...document.querySelectorAll('button')].filter(e=>norm(tx(e))==='calendario escolar anual'));
  }
  if(r.action==='lesson'||r.action==='attendance'){
    const segment=r.action==='lesson'?'registro-aula':'frequencia';
    if(route[2]===segment)return {ok:true,already:true};
    const label=r.action==='lesson'?'registro de aula':'frequencia';
    const expected=base+'/turma/'+r.classId+'/'+segment;
    const candidates=[...document.querySelectorAll('[role="tab"],#registro-aula-2025,#frequencia')].filter(e=>norm(tx(e))===label);
    // Some component versions render the ID on a wrapping li with a child tab.
    const normalized=candidates.map(e=>['A','BUTTON'].includes(e.tagName)||e.getAttribute('role')==='tab'?e:e.querySelector('[role="tab"],a,button')).filter(Boolean);
    return doClick(normalized,expected);
  }
  if(r.action==='directory'){
    return doClick([...document.querySelectorAll('a[href]')].filter(e=>{
      try{const u=new URL(e.href);return u.origin===location.origin&&u.pathname===base&&!u.search&&norm(tx(e))==='listagem de turmas';}catch{return false;}
    }),base);
  }
  return fail('Ação não permitida.');
}
if(typeof module==='object'&&module.exports)module.exports=navigateSiage;
