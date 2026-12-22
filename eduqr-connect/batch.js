/* Read-only pagination coordinator. The supplied adapters are the only interaction boundary. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EduQRBatch=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const allowed=['classes','lesson-list','attendance-list'];
  function listOf(s){
    if(s?.screen==='classes')return {...s.classList,rows:s.classes};
    if(s?.screen==='lesson-list')return s.lessonList;
    if(s?.screen==='attendance-list')return s.attendanceList;
    return null;
  }
  const signature=s=>JSON.stringify(listOf(s)?.rows||[]);
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  function sameScope(a,b){
    return a?.year===b?.year&&(a?.scope??null)===(b?.scope??null)&&a?.path===b?.path&&a?.screen===b?.screen&&(a?.context?.id??null)===(b?.context?.id??null);
  }
  async function collectAllPages({read,navigate,consume,progress=()=>{},isCancelled=()=>false,wait=delay,timeoutMs=120000,pageWaitMs=10000,maxPages=100,pollMs=250}){
    const began=Date.now();let total=null,records=0,pages=0,started=false;
    const result=(ok,reason)=>({ok,reason,total,records,pages,started});
    const cancelled=()=>isCancelled()||Date.now()-began>=timeoutMs;
    const stopReason=()=>isCancelled()?'Consulta interrompida a pedido do professor.':'Tempo limite da consulta atingido.';
    const first=await read();
    if(!first||first.login||!allowed.includes(first.screen))return result(false,'Abra a listagem de turmas, aulas ou frequência, sem o calendário aberto.');
    if(first.screen!=='classes'&&!first.context?.id)return result(false,'A turma não foi identificada.');
    const original=first;
    const check=s=>{
      const l=listOf(s);
      if(!sameScope(original,s))return 'A turma, conta ou tela mudou.';
      if(!l||!Array.isArray(l.rows)||!Number.isInteger(l.total)||l.total<0||!Number.isInteger(l.page)||l.page<1)return 'A paginação da tabela não foi identificada.';
      if(l.filtered)return 'Há filtros ativos. Limpe os filtros para consultar a lista inteira.';
      if(l.dateOrder==='conflict')return 'Datas em formatos conflitantes. Confira a tabela antes de continuar.';
      if(total!==null&&l.total!==total)return 'A quantidade de registros mudou durante a consulta.';
      return null;
    };
    let issue=check(first);if(issue)return result(false,issue);
    total=listOf(first).total;
    if(total>10000)return result(false,'A lista ultrapassa o limite de 10.000 registros desta consulta.');
    let current=first;
    // Only a verified transition can be ingested; wait for both page index and a stable changed row signature.
    async function step(to){
      if(cancelled())throw new Error(stopReason());
      const from=listOf(current).page, oldSignature=signature(current);
      const nav=await navigate({path:original.path,screen:original.screen,year:original.year,scope:original.scope??null,from,to});
      if(!nav?.ok)throw new Error(nav?.reason||'O controle de paginação não respondeu.');
      const start=Date.now();let stable=null,attempts=0;
      while(Date.now()-start<pageWaitMs&&attempts++<Math.ceil(pageWaitMs/pollMs)+1){
        if(cancelled())throw new Error(stopReason());await wait(pollMs);
        const observed=await read();
        if(observed?.login)throw new Error('A sessão do SIAGE foi encerrada.');
        if(observed?.path!==original.path||observed?.year&&observed.year!==original.year||observed?.scope&&observed.scope!==original.scope||observed?.context?.id&&observed.context.id!==original.context?.id)throw new Error('A turma, conta ou tela mudou.');
        // The table may temporarily disappear while the SIAGE loads data.
        if(!sameScope(original,observed))continue;
        const l=listOf(observed);
        if(!l)continue;
        if(l.filtered)throw new Error('Os filtros mudaram durante a consulta.');
        if(l.total!==null&&l.total!==total)throw new Error('A quantidade de registros mudou durante a consulta.');
        if(l.dateOrder==='conflict')throw new Error('Datas em formatos conflitantes.');
        if(l.page!==to)continue;
        const sig=signature(observed);if(sig===oldSignature||!Array.isArray(l.rows)||!l.rows.length)continue;
        if(stable===sig){current=observed;return;}
        stable=sig;
      }
      throw new Error('A página '+to+' não confirmou a alteração dos registros. A consulta não foi considerada completa.');
    }
    try{
      // Navigate one page at a time backwards to page 1; nothing is consumed until reaching it.
      if(listOf(current).page>maxPages)return result(false,'A lista ultrapassa o limite de '+maxPages+' páginas.');
      while(listOf(current).page>1){progress({phase:'rewind',page:listOf(current).page,total,records,pages});await step(listOf(current).page-1);}
      issue=check(current);if(issue)return result(false,issue);
      const initial=listOf(current);
      const pageSize=initial.rows.length;
      if(total===0&&pageSize===0){
        if(cancelled())return result(false,stopReason());
        await consume(current,{first:true});started=true;pages=1;
        progress({phase:'collect',page:1,pageCount:1,total,records,pages});
        return result(true,'Consulta completa: nenhum registro.');
      }
      if(!pageSize||pageSize>total)return result(false,'A contagem de registros da primeira página não corresponde ao total.');
      const pageCount=Math.ceil(total/pageSize);
      if(pageCount>maxPages)return result(false,'A lista ultrapassa o limite de '+maxPages+' páginas.');
      const seen=new Set();
      for(let p=1;p<=pageCount;p++){
        if(cancelled())return result(false,stopReason());
        issue=check(current);if(issue)return result(false,issue);
        const l=listOf(current);
        if(l.page!==p||l.rows.length!==Math.min(pageSize,total-records))return result(false,'A contagem da página '+p+' não corresponde ao total esperado.');
        const sig=signature(current);
        if(seen.has(sig))return result(false,'Uma página repetiu exatamente os dados de uma página anterior.');
        seen.add(sig);
        await consume(current,{first:p===1});started=true;records+=l.rows.length;pages++;
        progress({phase:'collect',page:p,pageCount,total,records,pages});
        if(p<pageCount)await step(p+1);
      }
      if(records!==total)return result(false,'A quantidade consultada não corresponde ao total da lista.');
      return result(true,'Consulta completa: '+records+' de '+total+' registros.');
    }catch(e){return result(false,e?.message||'Consulta interrompida por uma alteração na página.');}
  }
  return {collectAllPages,listOf,sameScope,signature};
});
