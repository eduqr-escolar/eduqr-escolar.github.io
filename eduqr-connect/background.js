/* Existing aggregate bridge plus explicit, temporary, scope-bound consent for class summaries and local schedules. */
importScripts('core.js','batch.js','pagination.js','navigation.js','general.js','connect.js');
chrome.runtime.onMessageExternal.addListener((message,sender,respond)=>{
  try{
    if(new URL(sender.url).origin!=='https://eduqr-escolar.github.io')return;
    if(message?.type==='EDUQR_CONNECT_PING'){
      respond({type:'EDUQR_CONNECT_PONG',version:chrome.runtime.getManifest().version,capabilities:['diagnostic','local-page-structure','diagnostic-summary','siage-classes-local','siage-schedule-local','siage-pending-local','lesson-draft-local','siage-summary-v1','siage-general-local','siage-review-v1','siage-pair-v1','siage-calendar-filter-v1'],siageConnected:false});return;
    }
    if(message?.type==='EDUQR_CONNECT_DIAGNOSTIC'){
      chrome.storage.session.get('siageDiagnostic').then(({siageDiagnostic:d})=>{
        const valid=d&&Date.now()-(d.startedAt||d.checkedAt)>=0&&Date.now()-(d.startedAt||d.checkedAt)<300000;
        respond({type:'EDUQR_CONNECT_DIAGNOSTIC_RESULT',diagnostic:valid?{checkedAt:d.checkedAt,scans:d.scans||1,...Object.fromEntries(['login','logout','turmas','aulas','conteudos','frequencia','pendencias'].map(k=>[k,d[k]===true]))}:null});
      }).catch(()=>respond({type:'EDUQR_CONNECT_DIAGNOSTIC_RESULT',diagnostic:null}));return true;
    }
    if(message?.type==='EDUQR_CONNECT_SIAGE_SUMMARY'){
      Promise.all([chrome.storage.session.get('eduqrWorkspace'),chrome.storage.local.get('eduqrSchedules')]).then(([{eduqrWorkspace:w},{eduqrSchedules:s=[]}])=>{
        if(w?.schema!==2||!w?.year||Date.now()-w.lastScan>=EduQRCore.TTL)return respond({type:'EDUQR_CONNECT_SIAGE_SUMMARY_RESULT',summary:null});
        const today=EduQRCore.today(),start=typeof message.from==='string'?message.from:today,end=typeof message.to==='string'?message.to:today;
        if(!EduQRCore.validISO(start)||!EduQRCore.validISO(end)||start>end||EduQRCore.dateRange(start,end).length>=367)return respond({type:'EDUQR_CONNECT_SIAGE_SUMMARY_RESULT',summary:null});
        respond({type:'EDUQR_CONNECT_SIAGE_SUMMARY_RESULT',summary:{year:w.year,checkedAt:w.lastScan,...EduQRCore.summarize(w,Array.isArray(s)?s:[],start,end)}});
      }).catch(()=>respond({type:'EDUQR_CONNECT_SIAGE_SUMMARY_RESULT',summary:null}));return true;
    }
    if(['EDUQR_CONNECT_DETAIL_V1','EDUQR_CONNECT_SCHEDULE_V1','EDUQR_CONNECT_DRAFT_V1'].includes(message?.type)){
      handlePaired(message,sender).then(respond).catch(()=>respond({ok:false,reason:'Não foi possível concluir a comunicação local.'}));return true;
    }
  }catch{}
});

/* The general consultation is exclusively started by the extension popup.
   The worker keeps the current snapshot, allowing the popup to be reopened. */
let generalRunner=null,generalState=null;
const generalBase='/diario/minhas-turmas/listagem-turmas';
async function saveGeneral(job){
  generalState=job;
  await chrome.storage.session.set({eduqrGeneralJob:job});
}
async function runGeneral(tabId,token,lessonsOnly=false){
  let {eduqrWorkspace:ws}=await chrome.storage.session.get('eduqrWorkspace');
  const inject=async options=>{
    const [res]=await chrome.scripting.executeScript({target:{tabId},...options});return res?.result||null;
  };
  const read=async()=>{
    const tab=await chrome.tabs.get(tabId);
    if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br')throw new Error('A aba oficial do SIAGE foi fechada ou alterada.');
    return inject({files:['scanner.js']});
  };
  const cache=()=>chrome.storage.session.set({eduqrWorkspace:ws});
  const exactKey=target=>{
    const found=Object.entries(ws?.classes||{}).filter(([,c])=>EduQRGeneral.key(c)===EduQRGeneral.key(target)&&['stage','shift','structure'].every(k=>EduQRCore.norm(c[k])===EduQRCore.norm(target[k])));
    return found.length===1?found[0][0]:null;
  };
  const consume=async(scan,options)=>{
    if(token.cancelled)throw new Error('Consulta interrompida pelo professor.');
    ws=EduQRCore.merge(ws,scan,Date.now(),options).ws;
    const now=Date.now(),{siageDiagnostic:old}=await chrome.storage.session.get('siageDiagnostic');
    const previous=old&&!old.login&&old.year===scan.year&&(old.scope??null)===(scan.scope??null)&&now-old.startedAt<300000&&now-old.startedAt>=0?old:null;
    const diagnostic={startedAt:previous?.startedAt||now,checkedAt:now,year:scan.year,scope:scan.scope??null,scans:(previous?.scans||0)+1};
    for(const k of ['login','logout','turmas','aulas','conteudos','frequencia','pendencias'])diagnostic[k]=!!(scan.diagnostic?.[k]||previous?.[k]);
    await chrome.storage.session.set({eduqrWorkspace:ws,siageDiagnostic:diagnostic});
  };
  return EduQRGeneral.run({
    lessonsOnly,read,turnPage:r=>inject({func:paginateSiage,args:[r]}),hop:r=>inject({func:navigateSiage,args:[r]}),
    collect:o=>EduQRBatch.collectAllPages(o),consume,
    async bind(target,context){
      const key=exactKey(target);if(!key||ws.contexts[context.id]&&ws.contexts[context.id]!==key||ws.classes[key].routeId&&ws.classes[key].routeId!==context.id)return null;
      ws.contexts[context.id]=key;ws.classes[key].routeId=context.id;await cache();return key;
    },
    async clearCoverage(targets){
      if(targets.some(t=>!exactKey(t)))throw new Error('Não foi possível conciliar todas as turmas locais.');
      // Revalidate against freshly scanned pages, never count old coverage as part of this operation.
      for(const c of Object.values(ws.classes)){delete c.lessons;if(!lessonsOnly)delete c.attendance;delete c.calendar;}
      await cache();
    },
    verify:(id,kind)=>EduQRCore.ledgerInfo(ws.classes[id]?.[kind]),
    report:saveGeneral,isCancelled:()=>token.cancelled
  });
}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(sender.id!==chrome.runtime.id||!['EDUQR_GENERAL_START','EDUQR_GENERAL_STATUS','EDUQR_GENERAL_STOP'].includes(message?.type))return;
  if(message.type==='EDUQR_GENERAL_START'){
    if(generalRunner){respond({ok:false,reason:'Já existe uma consulta geral em andamento.'});return;}
    if(!Number.isInteger(message.tabId)||message.tabId<=0){respond({ok:false,reason:'Não foi localizada uma aba do SIAGE.'});return;}
    const token={cancelled:false};generalRunner=token;
    generalState={status:'running',phase:'directory',classTotal:null,visited:0,completed:0,review:0,rows:[],startedAt:Date.now(),updatedAt:Date.now(),message:'Preparando consulta geral.'};
    respond({ok:true,job:generalState});
    (async()=>{
      try{
        await saveGeneral(generalState);
        const tab=await chrome.tabs.get(message.tabId);
        if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br'||new URL(tab.url).pathname!==generalBase)throw new Error('Abra a listagem de turmas no SIAGE.');
        if(globalThis.navigator?.locks){
          await navigator.locks.request('eduqr-siage-lesson-writes',{ifAvailable:true},async lease=>{
            if(!lease)throw Error('Aguarde o registro automático de aulas antes de consultar turmas.');
            await runGeneral(message.tabId,token,message.lessonsOnly===true);
          });
        }else await runGeneral(message.tabId,token,message.lessonsOnly===true);
      }catch(e){
        await saveGeneral({...generalState,status:'incomplete',phase:'stopped',finishedAt:Date.now(),message:'A consulta foi interrompida. Confira se a aba do SIAGE continua aberta.'}).catch(()=>{});
      }finally{generalRunner=null;}
    })();return;
  }
  if(message.type==='EDUQR_GENERAL_STOP'){
    if(generalRunner)generalRunner.cancelled=true;
    respond({ok:!!generalRunner});return;
  }
  if(generalRunner){respond({job:generalState});return;}
  chrome.storage.session.get('eduqrGeneralJob').then(async({eduqrGeneralJob:job})=>{
    if(job?.status==='running'){
      job={...job,status:'incomplete',phase:'stopped',finishedAt:Date.now(),rows:job.rows.map(r=>r.status==='running'?{...r,status:'incomplete'}:r),message:'A execução em segundo plano foi interrompida pelo navegador. Os resultados parciais foram mantidos.'};
      await saveGeneral(job);
    }
    respond({job:job||null});
  }).catch(()=>respond({job:null}));return true;
});


// All detailed commands are serialized to avoid simultaneous grant or schedule changes.
let pairQueue=Promise.resolve();
function pairTask(fn){const result=pairQueue.then(fn);pairQueue=result.catch(()=>{});return result;}
function handlePaired(message,sender){return pairTask(async()=>{
  if(generalRunner)return {ok:false,reason:'Aguarde a conclusão da consulta geral.'};
  const {eduqrWorkspace:ws,eduqrPair:old}=await chrome.storage.session.get(['eduqrWorkspace','eduqrPair']);
  const g=EduQRConnect.authorize(ws,old,message.code,sender);
  if(!g)return {ok:false,reason:'Código inválido, expirado ou consulta desatualizada. Gere outro código na extensão.'};
  await chrome.storage.session.set({eduqrPair:g});
  const {eduqrSchedules:s=[]}=await chrome.storage.local.get('eduqrSchedules');
  if(message.type==='EDUQR_CONNECT_SCHEDULE_V1'){
    const change=EduQRConnect.changeSchedule(ws,s,g,message,crypto.randomUUID());
    if(!change.ok)return change;
    await chrome.storage.local.set({eduqrSchedules:change.schedules});
    return {ok:true};
  }
  if(message.type==='EDUQR_CONNECT_DRAFT_V1'){
    const {eduqrPlans:plans=[]}=await chrome.storage.local.get('eduqrPlans');
    const draft=EduQRConnect.createDraft(ws,s,plans,g,message,crypto.randomUUID());
    if(!draft.ok)return draft;
    await chrome.storage.local.set({eduqrPlans:draft.plans});
    return {ok:true};
  }
  return EduQRConnect.details(ws,s,g,message);
});}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(sender.id!==chrome.runtime.id||!['EDUQR_PAIR_START','EDUQR_PAIR_STOP','EDUQR_PAIR_STATUS'].includes(message?.type))return;
  pairTask(async()=>{
    if(message.type==='EDUQR_PAIR_STOP'){await chrome.storage.session.remove('eduqrPair');return {ok:true};}
    const {eduqrWorkspace:ws,eduqrPair:old}=await chrome.storage.session.get(['eduqrWorkspace','eduqrPair']);
    if(message.type==='EDUQR_PAIR_STATUS'){
      return {ok:true,active:!!old&&old.expiresAt>Date.now()&&EduQRConnect.fresh(ws)&&old.year===ws?.year&&old.scope===ws?.scope,expiresAt:old?.expiresAt||null};
    }
    if(generalRunner)return {ok:false,reason:'Aguarde a consulta geral terminar.'};
    const code=crypto.randomUUID().replace(/-/g,'').slice(0,24),grant=EduQRConnect.makeGrant(ws,code);
    if(!grant)return {ok:false,reason:'Consulte o SIAGE antes de liberar o acesso temporário.'};
    await chrome.storage.session.set({eduqrPair:grant});
    return {ok:true,code,expiresAt:grant.expiresAt,year:grant.year,extensionId:chrome.runtime.id};
  }).then(respond).catch(()=>respond({ok:false,reason:'Não foi possível liberar a conexão.'}));return true;
});
