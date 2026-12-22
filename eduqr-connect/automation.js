/* Sequential official lesson writes. All portal operations are injected adapters. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EduQRAutomation=api;})(globalThis,function(){
 'use strict';
 async function run({rows,refresh,assess,open,prepare,save,confirm,record,report=async()=>{},cancelled=()=>false,journal={},max=100}){
  const result={status:'running',registered:0,existing:0,review:0,rows:[]};
  const dates=new Set();
  if(!Array.isArray(rows)||rows.length>max||rows.some(r=>!r?.date||dates.has(r.date)||!dates.add(r.date)))throw Error('Use até 100 datas distintas por execução.');
  const check=()=>{if(cancelled())throw Error('Automação interrompida pelo professor.');};
  async function phase(date,status,reason=''){
   const entryRecord={status,reason,at:Date.now()};await record(date,entryRecord);journal[date]=entryRecord;
   const entry=result.rows.find(r=>r.date===date);if(entry)Object.assign(entry,{status,reason});else result.rows.push({date,status,reason});
   await report(JSON.parse(JSON.stringify(result)));
  }
  let active=null,mayHaveSaved=false;
  try{
   for(const row of [...rows].sort((a,b)=>a.date.localeCompare(b.date))){
    check();active=row.date;mayHaveSaved=false;
    await refresh();check();
    const state=await assess(row);
    if(state.code==='registered'){result.existing++;await phase(active,'existing');continue;}
    if(['saving','uncertain'].includes(journal[active]?.status)){mayHaveSaved=true;throw Error('Há uma tentativa sem confirmação nesta data. Confira o diário antes de autorizar outra tentativa.');}
    if(state.code!=='ready'){result.review++;await phase(active,'review',state.label);continue;}
    await phase(active,'preparing');check();
    await open(row,state);check();
    const filled=await prepare(row,state);
    if(!filled?.ok)throw Error(filled?.reason||'Não foi possível confirmar todos os campos.');
    check();
    // Durable marker precedes the click, including loss of the extension window.
    await phase(active,'saving');check();mayHaveSaved=true;
    const saved=await save(row,state);
    if(!saved?.ok)throw Error(saved?.reason||'O clique em Salvar não foi confirmado.');
    // Even after cancellation, finish this read-only confirmation if possible.
    const found=await confirm(row);
    if(!found)throw Error('O SIAGE ainda não confirmou o registro. Não haverá reenvio automático.');
    mayHaveSaved=false;result.registered++;await phase(active,'registered');active=null;check();
   }
   result.status='completed';
  }catch(e){
   result.status=cancelled()?'stopped':'interrupted';result.reason=e?.message||'Automação interrompida.';
   if(active&&!['registered','existing'].includes(journal[active]?.status))await phase(active,mayHaveSaved||['saving','uncertain'].includes(journal[active]?.status)?'uncertain':'stopped',result.reason);
  }
  await report(JSON.parse(JSON.stringify(result)));return result;
 }
 return {run};
});
