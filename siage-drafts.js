/* Review several lessons before saving local drafts through Connect 0.6.1. */
(function(root){
  'use strict';
  const LIMIT=50,methods=['Aula dialogada','Aula prática','Aula contextualizada','Avaliação','Outros'];
  function mount({host,rows,classes,year,getPlan,send,isCurrent}){
    const doc=host.ownerDocument,byRef=new Map(classes.map(c=>[c.ref,c])),seen=new Set();
    const valid=rows.filter(r=>{
      const key=r.ref+'|'+r.date;
      if(r.lesson!=='pending'||!byRef.has(r.ref)||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||r.date.slice(0,4)!==String(year)||!Number.isInteger(Number(r.period))||Number(r.period)<1||Number(r.period)>4||seen.has(key))return false;
      seen.add(key);return true;
    }).sort((a,b)=>a.date.localeCompare(b.date)||a.ref.localeCompare(b.ref));
    const tag=(type,text)=>{const el=doc.createElement(type);if(text!==undefined)el.textContent=text;return el;};
    const field=(parent,label,control)=>{const el=tag('label',label);el.append(control);parent.append(el);return control;};
    const select=values=>{const el=tag('select');for(const [value,label] of values){const o=tag('option',label);o.value=value;el.append(o);}return el;};
    const button=(text,fn)=>{const el=tag('button',text);el.type='button';el.onclick=fn;return el;};
    const panel=tag('section');panel.className='card siage-batch-drafts';host.replaceChildren(panel);
    panel.append(tag('h4','Preparar aulas selecionadas · '+year));
    panel.append(tag('p','Escolha o conteúdo efetivamente ministrado em cada data. Confira os rascunhos antes de salvá-los na extensão. O registro oficial continua manual.'));
    if(!valid.length){panel.append(tag('p','Nenhuma aula com possível pendência e período confirmado foi selecionada.'));return;}
    if(valid.length>LIMIT)panel.append(tag('p','Prepare até '+LIMIT+' aulas por vez. As demais continuam na lista de pendências.'));
    const items=[];let busy=false,stopped=false;
    const current=()=>panel.isConnected&&isCurrent();
    const progress=tag('p');progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');
    const reviewLabel=tag('label'),review=tag('input');review.type='checkbox';review.style.width='22px';review.style.minHeight='22px';
    reviewLabel.append(review,doc.createTextNode(' Conferi as datas, os conteúdos e as metodologias destas aulas.'));
    function changed(){review.checked=false;}
    for(const row of valid.slice(0,LIMIT)){
      const cls=byRef.get(row.ref),box=tag('fieldset'),date=row.date.split('-').reverse().join('/');
      box.append(tag('legend',date+' · '+cls.label+' · '+cls.subject+(cls.school?' · '+cls.school:'')+' · '+row.period+'º período'));
      const content=tag('textarea');content.rows=3;content.maxLength=2000;content.required=true;
      content.placeholder='Conteúdo efetivamente ministrado';field(box,'Objetos de conhecimento',content);
      const series=cls.label.match(/^\s*([123])\s*[ªº°]?/),plan=getPlan(year)||{};
      if(series){
        const prefix=cls.subject==='Sociologia'?series[1]+':':cls.subject+':'+series[1]+':';
        const options=Object.entries(plan).filter(([key,value])=>key.startsWith(prefix)&&typeof value==='string'&&value.trim()&&/^([1-9]|[1-7][0-9]|80)$/.test(key.slice(prefix.length))).sort((a,b)=>Number(a[0].slice(prefix.length))-Number(b[0].slice(prefix.length)));
        if(options.length){
          const pick=field(box,'Conteúdo do planejamento '+year,select([['','Escolher conteúdo'],...options.map(([key,value])=>[key,'Aula '+key.slice(prefix.length)+' · '+value])]));
          pick.onchange=()=>{if(pick.value)content.value=plan[pick.value];changed();};
        }
      }
      const method=field(box,'Metodologia',select(methods.map(m=>[m,m])));
      const mode=field(box,'Modo de aula',select([['Aula','Aula'],['Avaliação','Avaliação']]));
      const state=tag('p','Aguardando revisão');state.setAttribute('role','status');box.append(state);
      for(const el of [content,method,mode])el.addEventListener('input',changed);
      const item={row,content,method,mode,box,state,status:'pending'};items.push(item);panel.append(box);
    }
    function summary(note=''){
      const saved=items.filter(i=>i.status==='saved').length,existing=items.filter(i=>i.status==='existing').length;
      progress.textContent=saved+' rascunho(s) salvo(s) no Connect · '+existing+' já existente(s) · '+items.length+' aula(s) selecionada(s).'+(note?' '+note:'');
    }
    const save=button('Salvar rascunhos no Connect',async()=>{
      if(busy)return;
      if(!current()){summary('Consulta ou tela alterada. Conecte novamente e confira as pendências.');return;}
      const pending=items.filter(i=>i.status!=='saved'&&i.status!=='existing');
      if(!pending.length)return;
      if(!review.checked){summary('Confirme a revisão das aulas antes de salvar.');return;}
      for(const item of pending){if(!item.content.value.trim()||item.content.value.trim().length>2000){summary('Preencha o conteúdo de todas as aulas selecionadas (até 2.000 caracteres por aula).');item.content.focus();return;}}
      const requests=pending.map(item=>({item,data:{ref:item.row.ref,date:item.row.date,content:item.content.value.trim(),method:item.method.value,mode:item.mode.value}}));
      busy=true;stopped=false;save.disabled=true;stop.disabled=false;review.disabled=true;items.forEach(i=>i.box.disabled=true);
      let note='';
      try{
        for(const {item,data} of requests){
          if(stopped||!current()){note='Preparação interrompida. Os rascunhos já salvos foram preservados.';break;}
          item.state.textContent='Salvando rascunho local…';
          try{
            const response=await send('EDUQR_CONNECT_DRAFT_V1',data);
            if(!response?.ok)throw Error(response?.reason||'Não foi possível confirmar o salvamento.');
            item.status='saved';item.state.textContent='Rascunho salvo no Connect. Lançamento oficial ainda pendente.';
          }catch(error){
            if(/^Já existe planejamento local para essa turma e data\./i.test(error.message||'')){
              item.status='existing';item.state.textContent='Já existe rascunho local. Revise-o na extensão; nenhum conteúdo foi substituído.';
            }else{
              item.status='error';item.state.textContent=error.message||'Falha ao confirmar o rascunho.';
              note='Processo interrompido. Confira o Connect antes de retomar; os rascunhos anteriores foram preservados.';break;
            }
          }
          if(current())summary('Salvamento somente local.');
        }
      }finally{
        busy=false;stop.disabled=true;review.disabled=false;
        const remaining=items.some(i=>!['saved','existing'].includes(i.status));
        for(const item of items)item.box.disabled=['saved','existing'].includes(item.status);
        save.disabled=!remaining||!current();save.textContent=remaining?'Retomar rascunhos restantes':'Rascunhos preparados';
        if(current())summary(note||'Abra a seção Rascunho do Connect para revisar. Nenhum registro oficial foi enviado.');
      }
    });
    const stop=button('Interromper preparação',()=>{stopped=true;stop.disabled=true;summary('Aguardando o rascunho em andamento terminar.');});stop.disabled=true;
    panel.append(reviewLabel,save,stop,progress);summary();
  }
  root.EduQRSiageDrafts=Object.freeze({mount,LIMIT});
})(globalThis);
