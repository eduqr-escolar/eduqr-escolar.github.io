/* Sequential frequency writes; the lesson engine supplies durable save/uncertainty handling. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'),require('./batch.js'),require('./automation.js'));
 else root.EduQRAttendanceRunner=factory(root.EduQRCore,root.EduQRBatch,root.EduQRAutomation);
})(globalThis,function(C,B,A){
 'use strict';
 async function run({context,rows,read,control,navigate,journal={},record,report,progress=()=>{},cancelled=()=>false,password=()=>'',authorizeRetry=async()=>false,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),dateOrder=null}){
  let ws=C.fresh(context.year,context.scope),classId=null,known=[],active=null;
  if(['DMY','MDY'].includes(dateOrder))ws.dateOrders.attendance=dateOrder;
  const base='/diario/minhas-turmas/listagem-turmas/turma/'+context.routeId+'/frequencia';
  const check=()=>{if(cancelled())throw Error('Automação interrompida pelo professor.');};
  async function scan(){
   const s=await read();
   if(!s||s.login||s.year!==context.year||s.scope!==context.scope||(s.routeId||s.context?.id)!==context.routeId||![base,base+'/cadastrar'].includes(s.path))throw Error('A turma, conta, ano ou tela mudou.');
   return s;
  }
  async function listReady(stop=true){
   let previous=null;
   for(let n=0;n<80;n++){
    if(stop)check();const s=await scan();
    if(s.screen==='attendance-list'&&!s.blockingDialog){const stamp=JSON.stringify(s.attendanceList);if(stamp===previous)return s;previous=stamp;}else previous=null;
    await wait(250);
   }
   throw Error('O SIAGE não liberou a listagem de frequência. Confira a tela antes de continuar.');
  }
  async function collect(stop=true){
   const result=await B.collectAllPages({read:async()=>{const s=await scan();if(s.blockingDialog){const e=Error('Aguardando o SIAGE fechar a confirmação.');e.transient=true;throw e;}return s;},navigate,
    consume:(s,options)=>{
     const observed=s.attendanceList?.dateOrder;if(['DMY','MDY'].includes(dateOrder)&&observed&&observed!==dateOrder)throw Error('O formato das datas da listagem difere da opção escolhida. Confira as opções de leitura.');
     ({ws,classId}=C.merge(ws,s,Date.now(),{freshCoverage:options.first}));
    },isCancelled:()=>stop&&cancelled(),progress,wait});
   if(!result.ok)throw Error(result.reason);
   const info=C.ledgerInfo(ws.classes[classId]?.attendance);
   if(!info.complete)throw Error('Há datas ou tempos não reconhecidos na listagem. Confira o formato e os registros antes de continuar.');
   known=info.rows;return known;
  }
  const present=day=>new Set(known.filter(row=>row.date===day).flatMap(row=>row.times||[row.time]));
  const contains=(day,times)=>{const set=present(day);return times.every(time=>set.has(String(time)));};
  const payload=(row,state)=>({...context,displayDate:C.display(row.date),times:state.times,period:state.period});
  // The engine already performs a full collection in refresh before its first
  // write. A preliminary collection is needed only to resolve an uncertain run.
  const pending=rows.filter(row=>['saving','uncertain'].includes(journal[row.date]?.status));
  if(pending.length){await listReady();await collect();check();}
  const uncertain=pending.filter(row=>!contains(row.date,journal[row.date].times||row.times));
  if(uncertain.length){
   if(!await authorizeRetry(uncertain.map(row=>row.date)))throw Error('Há uma tentativa anterior sem confirmação. Nenhuma frequência foi reenviada.');
   await listReady();await collect();check();
   for(const row of uncertain){const entry={status:'stopped',at:Date.now(),times:row.times,reason:'Nova tentativa autorizada pelo professor após consulta completa da turma.'};await record(row.date,entry);journal[row.date]=entry;}
  }
  const result=await A.run({rows,journal:{...journal},cancelled,
   refresh:async()=>{await listReady();await collect();},
   assess:row=>{
    if(!C.validISO(row.date)||row.date.slice(0,4)!==String(context.year)||!Array.isArray(row.times)||!row.times.length||row.times.some(t=>!Number.isInteger(t)||t<1||t>9)||new Set(row.times).size!==row.times.length)return {code:'review',label:'Data ou tempos inválidos'};
    const times=row.times.filter(time=>!present(row.date).has(String(time)));
    if(!times.length)return {code:'registered'};
    if(row.date>C.today())return {code:'future',label:'Data futura; aguardando o dia da aula'};
    return {code:'ready',times};
   },
   open:async(row,state)=>{
    active={row,state};check();let r=await control({...payload(row,state),action:'open'});if(!r?.ok)throw Error(r?.reason||'Não foi possível abrir uma nova frequência.');
    let form=false;for(let n=0;n<60;n++){check();const s=await scan();if(s.screen==='attendance-form'&&s.path===base+'/cadastrar'&&!s.blockingDialog){form=true;break;}await wait(250);}
    if(!form)throw Error('O SIAGE não confirmou a abertura da nova frequência.');
    check();r=await control({...payload(row,state),action:'date'});if(!r?.ok||![1,2,3,4].includes(r.period))throw Error(r?.reason||'O período automático não foi confirmado.');state.period=r.period;
   },
   prepare:async(row,state)=>{check();await scan();return control({...payload(row,state),action:'times'});},
   save:async(row,state)=>{check();await scan();return control({...payload(row,state),action:'save'});},
   confirm:async row=>{
    let sent=false,lastCollect=-8;
    for(let n=0;n<160;n++){
     const s=await scan();
     if(s.screen==='attendance-list'&&!s.blockingDialog){
      if(n-lastCollect>=8){
       lastCollect=n;
       try{await collect(false);if(contains(row.date,row.times))return true;}
       catch(error){if(!error.transient&&!/quantidade de registros mudou|contagem|paginacao|janela|Aguardando/.test(C.norm(error.message)))throw error;}
      }
     }else if(s.screen==='attendance-form'&&!sent&&!cancelled()&&password()){
      const reply=await control({...payload(row,active.state),action:'password',password:password()});
      if(!reply?.ok)throw Error(reply?.reason||'A confirmação de senha não foi reconhecida.');if(reply.pending)sent=true;
     }
     if(cancelled()&&!sent&&s.screen==='attendance-form')return false;
     await wait(250);
    }
    return false;
   },
   record:async(date,entry)=>{const row=rows.find(row=>row.date===date);await record(date,{...entry,times:row.times});},report
  });
  return result;
 }
 return {run};
});
