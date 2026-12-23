/* Read-only DOM adapter of the observed SIAGE 2026 pages. No click, network, cookies or student roster. */
(function(){
  'use strict';
  if(location.origin!=='https://professor.see.pb.gov.br')return null;
  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
  const visible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const tx=e=>(e?.innerText||e?.textContent||'').replace(/\s+/g,' ').trim();
  const iso=(y,m,d)=>{const s=[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');const dt=new Date(s+'T12:00:00Z');return !isNaN(dt)&&dt.toISOString().slice(0,10)===s?s:null;};
  // SIAGE formats its table dates according to the browser locale. Do not guess ambiguous dates.
  const parts=s=>String(s??'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const detectOrder=dates=>{
    let dmy=false,mdy=false;
    for(const value of dates){const m=parts(value);if(!m)continue;
      const a=Number(m[1]),b=Number(m[2]);
      if(a>12&&a<=31&&b>=1&&b<=12)dmy=true;
      if(b>12&&b<=31&&a>=1&&a<=12)mdy=true;
    }
    return dmy&&mdy?'conflict':dmy?'DMY':mdy?'MDY':null;
  };
  const tableDate=(s,order)=>{const m=parts(s);if(!m||!['DMY','MDY'].includes(order))return null;return order==='DMY'?iso(m[3],m[2],m[1]):iso(m[3],m[1],m[2]);};
  // A frequency row can refer to a single time or an explicit list of times.
  // Do not infer ranges or guess unknown labels. The official row count is unchanged.
  const times=s=>{
    const n=norm(s);
    if(!n)return null;
    const normalized=n.replace(/(tempos?)\s+(?=[1-9]\s*[º°ªo.]|contraturno)/g,'$1,');
    const tokens=normalized.split(/\s*(?:[,;]|\s+e\s+|(?<=tempo)\s*\/)\s*/);
    const values=tokens.map(t=>{
      if(t==='contraturno')return t;
      return t.match(/^([1-9])\s*(?:[º°ªo.]\s*)?(?:tempos?)?$/)?.[1]||null;
    });
    if(values.some(v=>v===null))return null;
    return [...new Set(values)];
  };
  const safeTimeLabel=s=>{
    const n=norm(s);
    return n.length<=120&&/^(?:[\d\sº°ª.,;:/–—-]|tempos?|contraturno|e|o)+$/.test(n)?s.slice(0,120):null;
  };
  const labels=[...document.querySelectorAll('nav a,nav button,[role="menuitem"],a,button,h1,h2,h3,h4,h5,h6,label,[role="tab"]')].filter(visible).map(e=>norm(tx(e)||e.getAttribute('aria-label')));
  const has=r=>labels.some(s=>r.test(s));
  const login=!/^\/diario\/minhas-turmas\/listagem-turmas\/turma\/[^/]+\/(?:registro-aula|frequencia)(?:\/|$)/.test(location.pathname)&&[...document.querySelectorAll('input[type="password"]')].some(visible);
  const header=[...document.querySelectorAll('a')].find(e=>visible(e)&&norm(tx(e)).startsWith('ano letivo:'));
  const year=Number(tx(header).match(/\b(20\d{2})\b/)?.[1]||0)||null;
  const route=location.pathname;
  const detail=route.match(/\/diario\/minhas-turmas\/listagem-turmas\/turma\/([^/]+)/);
  const diagnostic={login,logout:has(/^(sair|encerrar sessao|logout)$/),turmas:has(/\bturmas?\b/),aulas:has(/\baulas?\b|diario de classe/),conteudos:has(/\bconteudos?\b|objetos de conhecimento/)||[...document.querySelectorAll('textarea')].some(e=>visible(e)&&norm(e.placeholder).includes('objetos de conhecimento')),frequencia:has(/\bfrequencias?\b|\bchamada\b/),pendencias:has(/\bpendencias?\b|notificacoes pendentes|calendario escolar anual/)};
  // Derive a local-only context tag from the displayed year/enrollment header; never retain that text.
  let scope=null;if(header){let h=2166136261;for(const ch of tx(header)){h=Math.imul(h^ch.charCodeAt(0),16777619)}scope=(h>>>0).toString(16);}
  const modalVisible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).opacity!=='0'&&!e.closest('[hidden],[aria-hidden="true"]')&&!(e.closest('.modal')&&!e.closest('.modal').classList.contains('show'));
  const output={year,scope,login,diagnostic,path:route,screen:'other',classes:[]};
  output.blockingDialog=[...document.querySelectorAll('[role="dialog"],.modal.show')].some(modalVisible);
  if(login){output.screen='login';return output;}
  if(!year)return output;
  const tables=[...document.querySelectorAll('table')].filter(modalVisible);
  const headers=t=>[...t.querySelectorAll('thead th, tr:first-child th')].map(e=>norm(tx(e)));
  const findTable=required=>tables.find(t=>required.every(n=>headers(t).includes(n)));
  const rows=t=>[...t.querySelectorAll('tbody tr')].map(r=>[...r.querySelectorAll(':scope > td')].map(tx));
  function metadata(t){
    const parent=t.parentElement?.parentElement||document.body;
    const rootText=tx(parent), pageText=tx(document.body);
    const match=(rootText.match(/Exibindo\s+(\d+)\s+de\s+(\d+)\s+registros/i)||pageText.match(/Exibindo\s+(\d+)\s+de\s+(\d+)\s+registros/i));
    const nav=[...document.querySelectorAll('nav,[role="navigation"]')].find(e=>visible(e)&&/pagination/i.test(e.getAttribute('aria-label')||''));
    const active=nav?.querySelector('[aria-current="page"],li.current,li.active,li.page-item.active,.active');
    const activeNumber=active&&tx(active).match(/(\d+)\s*$/);
    const currentNode=nav&&[...nav.querySelectorAll('li,a,span')].find(e=>/You.re on page/i.test(e.textContent)&&/\d+\s*$/.test(e.textContent));
    const sr=currentNode?.textContent.match(/You.re on page\s*(\d+)\s*$/i);
    const count=match?Number(match[1]):null,total=match?Number(match[2]):null;
    const page=activeNumber?Number(activeNumber[1]):sr?Number(sr[1]):(total!==null&&count===total?1:null);
    // If filters are nonempty, their values are never exported and the list cannot prove absence.
    const filters=[...document.querySelectorAll('input[placeholder="dd/mm/aaaa"],input[role="searchbox"]')].filter(modalVisible);
    const filtered=filters.some(e=>e.value.trim()!=='')||[...document.querySelectorAll('.ui-multiselect-label')].filter(visible).some(e=>!/^selecione$/i.test(tx(e)));
    return {page,total,filtered};
  }
  const list=findTable(['escola','etapa','turma','turno','componente curricular','carga horaria']);
  if(list&&!detail){
    output.screen='classes';output.classList=metadata(list); output.classes=rows(list).filter(r=>r.length>=9).map(r=>({school:r[0],stage:r[1],label:r[2],shift:r[3],subject:r[4],structure:r[5],weekly:Number(r[8])||null}));return output;
  }
  if(detail){
    output.routeId=detail[1];
    const heading=[...document.querySelectorAll('h4')].filter(visible).find(e=>tx(e).includes(' - ')&&!norm(tx(e)).includes('calendario'));
    const strong=[...document.querySelectorAll('strong')].filter(visible).find(e=>norm(tx(e))==='componente curricular:');
    let subject='';
    if(strong){
      const next=strong.nextSibling; if(next)subject=String(next.textContent||'').trim();
      if(!subject){const p=tx(strong.parentElement);subject=p.replace(/^Componente Curricular:\s*/i,'').split(/Turno:|Sala:|Tipo ou Estrutura/i)[0].trim();}
    }
    const label=tx(heading).split(' - ').slice(1).join(' - ').trim();
    if(label&&subject)output.context={id:detail[1],label,subject};
    const lesson=findTable(['data','periodo','modo de aula','tipo de aula','acoes']);
    if(lesson){
      const data=rows(lesson).filter(r=>r.length>=4),dateOrder=detectOrder(data.map(r=>r[0]));
      output.screen='lesson-list';output.lessonList={...metadata(lesson),dateOrder,rows:data.map(r=>({dateRaw:r[0],date:tableDate(r[0],dateOrder),period:r[1],mode:r[2],type:r[3]}))};
    }
    const attendance=findTable(['data','periodo','tempo','presenca','responsavel','acoes']);
    if(attendance){
      const data=rows(attendance).filter(r=>r.length>=5),dateOrder=detectOrder(data.map(r=>r[0]));
      output.screen='attendance-list';output.attendanceList={...metadata(attendance),dateOrder,rows:data.map(r=>{
        const t=times(r[2]);
        return {dateRaw:r[0],date:tableDate(r[0],dateOrder),period:r[1],time:t?.length===1?t[0]:null,times:t,timeLabel:safeTimeLabel(r[2])};
      })};
    }
    const annual=findTable(['mes/dias','01','31','total de dias registrados']);
    if(annual){
      // Read only named legend categories and displayed colours; no fixed PA/PB colour assumptions.
      const kindOf=value=>{
        const n=norm(value);
        if(!n||n.length>100)return null;
        if(/^(feriados?)(?:$|\s*[:–-])/.test(n))return 'holiday';
        if(/^(recesso(?: escolar)?)(?:$|\s*[:–-])/.test(n))return 'recess';
        if(/^(ferias(?: e matriculas)?|matriculas)(?:$|\s*[:–-])/.test(n))return 'vacation';
        if(/^(sabado e domingo|sabados e domingos|final de semana|fim de semana|sabado|domingo)$/.test(n))return 'weekend';
        if(/^(recuperacao(?: final)?)(?:$|\s*[:–-])/.test(n))return 'recovery';
        if(/^(inicio|fim)(?: do| de)? ano letivo$/.test(n))return 'boundary';
        if(/^(inicio|fim)(?: do| de)? [1-4]\s*[º°oa]?\s*(periodo|bimestre)$/.test(n))return 'boundary';
        if(/^(dia letivo|dias letivos|dia de aula)$/.test(n))return 'instructional';
        if(/^(sabado letivo|reposicao(?: de aula| de aulas)?|evento escolar|atividade especial)$/.test(n))return 'event';
        if(/^(dia nao letivo|dias nao letivos)$/.test(n))return 'noninstructional';
        return null;
      };
      const colorOf=e=>{
        const color=getComputedStyle(e).backgroundColor;
        return color&&color!=='transparent'&&!/^rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0(?:\.0+)?\s*\)$/.test(color)?color:null;
      };
      const white='rgb(255, 255, 255)',colorMap=new Map();
      const area=annual.closest('[role="dialog"],.modal.show,.modal-content')||annual.parentElement?.parentElement||document.body;
      // The text and swatch must occur together, outside the calendar table.
      for(const e of area.querySelectorAll('span,label,div,p,td,li,small,strong,b')){
        if(!visible(e)||annual.contains(e)||e.contains(annual))continue;
        const kind=kindOf(tx(e));if(!kind)continue;
        const candidates=new Set();
        const addColor=node=>{
          if(!node||!visible(node))return;
          const c=colorOf(node);if(c&&(kind==='instructional'||c!==white))candidates.add(c);
        };
        // Use the actual label container or an immediately associated adjacent swatch,
        // and at most two wrappers whose entire text is exactly the same label.
        let wrapper=e;
        for(let depth=0;depth<3&&wrapper&&wrapper!==area;depth++,wrapper=wrapper.parentElement){
          if(tx(wrapper)!==tx(e))break;
          addColor(wrapper);
          for(const node of wrapper.querySelectorAll('span,div,i,b,td,svg,rect'))if(!tx(node))addColor(node);
        }
        // A separate coloured swatch preceding the label (table or flex layout).
        const p=e.previousElementSibling;if(p&&!tx(p)){addColor(p);for(const n of p.querySelectorAll('span,div,i,b,svg,rect'))if(!tx(n))addColor(n);}
        if(candidates.size!==1)continue;
        const color=[...candidates][0];if(!colorMap.has(color))colorMap.set(color,new Set());colorMap.get(color).add(kind);
      }
      const months=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],days={},dayKinds={};
      for(const row of annual.querySelectorAll('tbody tr')){
        const cells=[...row.cells],month=months.indexOf(norm(tx(cells[0])))+1;if(!month||cells.length<32)continue;
        for(let i=1;i<=31;i++){
          const date=iso(year,month,i),cell=cells[i],marker=cell?.querySelector('.presenca');if(!date||!marker)continue;
          const explicit=new Set();
          for(const e of [marker,cell])for(const attr of ['title','aria-label','data-original-title','data-bs-original-title','data-title','ng-reflect-message']){
            const kind=kindOf(e.getAttribute(attr));if(kind)explicit.add(kind);
          }
          const color=colorOf(marker)||colorOf(cell),mapped=colorMap.get(color);
          const kind=explicit.size===1?[...explicit][0]:explicit.size>1?null:mapped?.size===1?[...mapped][0]:null;
          if(kind)dayKinds[date]=kind;
          days[date]=marker.classList.contains('presente')?'registered':kind==='instructional'||!kind&&explicit.size===0&&(!mapped||mapped.size===1)&&color===white?'regular':'special';
        }
      }
      const periodTable=findTable(['periodo','inicio do periodo','fim do periodo','dias letivos']);
      const data=periodTable?rows(periodTable):[],dateOrder=detectOrder(data.flatMap(r=>[r[1],r[2]]));
      const periods=data.map(r=>({number:Number(r[0]?.match(/[1-4]/)?.[0]),start:tableDate(r[1]||'',dateOrder),end:tableDate(r[2]||'',dateOrder)})).filter(p=>p.number&&p.start&&p.end&&p.start<=p.end);
      if(Object.keys(days).length>0){output.screen='annual-calendar';output.calendar={days,periods,dateOrder,dayKinds,legendKinds:[...new Set([...colorMap.values()].filter(s=>s.size===1).flatMap(s=>[...s]))]};}
    }
    // The portal opens this month/day dialog before navigating to the new form.
    const pickerHeading=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(modalVisible).find(e=>norm(tx(e))==='selecione um mes e uma data para o registro de aula');
    const picker=pickerHeading?.closest('[role="dialog"],.modal.show,.modal-content');
    if(picker&&modalVisible(picker)){
      output.screen='lesson-date-picker';
      const months=[...picker.querySelectorAll('select')].filter(visible);
      output.lessonPicker={month:months.length===1?norm(months[0].selectedOptions[0]?.textContent):null,
        days:[...picker.querySelectorAll('.calendario-dia,button,a,[role="button"]')].filter(e=>visible(e)&&/^\d{1,2}$/.test(tx(e))).map(e=>({day:Number(tx(e)),registered:!!e.closest('.registrado'),disabled:e.disabled||e.getAttribute('aria-disabled')==='true'}))};
    }
    if(output.screen==='other'&&(document.querySelector('#textarea-objetosConhecimento')||/\/registro-aula\/(registrar|cadastrar)\/?$/.test(route)&&[...document.querySelectorAll('input[placeholder="dd/mm/aaaa"]')].some(visible)))output.screen='lesson-form';
    if(output.screen==='other'&&document.querySelector('#mutiselect-tempo'))output.screen='attendance-form';
    if(output.screen==='other')output.screen='class-detail';
  }
  return output;
})();
