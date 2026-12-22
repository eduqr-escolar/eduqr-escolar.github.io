/* General, read-only consultation orchestrator; UI and persistence are supplied as adapters. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EduQRGeneral=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const base='/diario/minhas-turmas/listagem-turmas';
  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
  const key=c=>[c.school,c.label,c.subject].map(norm).join('|');
  const matches=(a,b)=>key(a)===key(b)&&['stage','shift','structure'].every(k=>norm(a[k])===norm(b[k]));
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  const sameContext=(a,b)=>a?.year===b?.year&&(a?.scope??null)===(b?.scope??null);
  const validCalendar=(c,year)=>{
    if(!c?.days||!Array.isArray(c.periods)||c.periods.length!==4)return false;
    const days=Object.keys(c.days),expected=new Date(Date.UTC(year,1,29)).getUTCMonth()===1?366:365;
    if(days.length!==expected||days.some(d=>!d.startsWith(year+'-')||!['registered','regular','special'].includes(c.days[d])))return false;
    const p=[...c.periods].sort((a,b)=>a.number-b.number);
    return p.every((x,i)=>x.number===i+1&&x.start?.startsWith(year+'-')&&x.end?.startsWith(year+'-')&&x.start<=x.end&&(i===0||p[i-1].end<x.start));
  };
  function coverage(verified,total=null,readCount=null){
    return {records:verified.validCount,total:verified.total??total,read:verified.readCount??readCount??verified.rows?.length??0,
      complete:verified.complete,pages:verified.pages,invalidDates:verified.invalidDates||0,invalidTimes:verified.invalidTimes||0,issues:verified.issues||[]};
  }
  async function run({read,turnPage,hop,collect,consume,bind,clearCoverage,verify,report,isCancelled=()=>false,wait=delay,transitionMs=12000,pollMs=250,timeoutMs=12*60*1000,maxClasses=100,lessonsOnly=false}){
    const began=Date.now();let state={status:'running',phase:'directory',classTotal:null,visited:0,completed:0,review:0,rows:[],startedAt:began,updatedAt:began,message:'Localizando todas as turmas.'},initial=null,current=null;
    const cancelled=()=>isCancelled()||Date.now()-began>=timeoutMs;
    const cancellation=()=>isCancelled()?'Consulta interrompida pelo professor.':'Tempo limite da consulta geral atingido.';
    const confirm=()=>{if(cancelled())throw new Error(cancellation());};
    const refresh=async patch=>{Object.assign(state,patch,{updatedAt:Date.now()});await report(JSON.parse(JSON.stringify(state)));};
    const safeRead=async()=>{confirm();const s=await read();if(s?.login)throw new Error('A sessão do SIAGE foi encerrada.');if(initial&&s?.year&&!sameContext(initial,s))throw new Error('O ano letivo ou a conta mudou.');return s;};
    const signature=s=>JSON.stringify(s?.classes||[]);
    async function waitFor(predicate,allowedPath){
      const start=Date.now();let last=null,attempts=0;
      while(Date.now()-start<transitionMs&&attempts++<Math.ceil(transitionMs/pollMs)+1){
        const s=await safeRead();
        if(s?.path&&!allowedPath(s.path))throw new Error('A página foi alterada durante a consulta.');
        if(predicate(s)){
          const stamp=JSON.stringify([s.path,s.screen,s.context?.id,s.classList?.page,s.lessonList?.total,s.lessonList?.rows,s.attendanceList?.total,s.attendanceList?.rows,s.calendar?.days&&Object.keys(s.calendar.days).length,s.calendar?.periods,s.calendar?.dayKinds,s.calendar?.legendKinds,signature(s)]);
          if(stamp===last){current=s;return s;}last=stamp;
        }else last=null;
        await wait(pollMs);
      }
      throw new Error('O SIAGE não confirmou a mudança de tela dentro do prazo.');
    }
    async function move(action,extra,predicate,allowedPath){
      confirm();const r=await hop({action,path:current.path,year:initial.year,scope:initial.scope??null,...extra});
      if(!r?.ok)throw new Error(r?.reason||'Controle de navegação não reconhecido.');
      return waitFor(predicate,allowedPath);
    }
    async function goPage(target,total){
      if(current.screen!=='classes'||!Number.isInteger(current.classList?.page))throw new Error('A paginação de turmas não foi reconhecida.');
      while(current.classList.page!==target){
        confirm();const old=current.classList.page,next=old+(target>old?1:-1),oldSig=signature(current);
        const r=await turnPage({path:base,screen:'classes',year:initial.year,scope:initial.scope??null,from:old,to:next});
        if(!r?.ok)throw new Error(r?.reason||'Não foi possível acessar a página de turmas.');
        await waitFor(s=>s?.screen==='classes'&&s.classList?.page===next&&s.classList?.total===total&&!s.classList?.filtered&&signature(s)!==oldSig,p=>p===base);
      }
    }
    async function collectList(screen,row){
      await refresh({phase:screen==='lesson-list'?'lessons':'attendance',message:(screen==='lesson-list'?'Consultando aulas':'Consultando frequência')+' · '+row.label});
      let last=null;
      const outcome=await collect({read:safeRead,navigate:turnPage,consume:async(s,o)=>{
        confirm();last=s;await consume(s,{freshCoverage:o.first});const data=screen==='lesson-list'?s.lessonList:s.attendanceList;
        const field=screen==='lesson-list'?'lessons':'attendance';
        row[field]={...(row[field]||{}),page:data.page,total:data.total,read:(o.first?0:row[field]?.read||0)+data.rows.length,complete:false};
        await refresh({message:(screen==='lesson-list'?'Aulas':'Frequência')+' · '+row.label+' · página '+data.page});
      },isCancelled:cancelled});
      if(!outcome.ok)throw new Error(outcome.reason);
      current=last||current;const verified=await verify(row.classId,screen==='lesson-list'?'lessons':'attendance');
      const field=screen==='lesson-list'?'lessons':'attendance';
      row[field]=coverage(verified,outcome.total,outcome.records);
      row[field].read=outcome.records;
      // A completed traversal with unknown date/time labels is a data issue, not a navigation failure.
      await refresh({message:row.label+' · '+(field==='lessons'?'aulas':'frequência')+(verified.complete?' conferidas.':' percorridas; há registros a revisar.')});
      return verified.complete;
    }
    try{
      await refresh({});
      initial=await safeRead();current=initial;
      if(!initial||!initial.year||!initial.scope||initial.screen!=='classes'||initial.path!==base||initial.classList?.filtered)throw new Error('Abra a listagem de turmas, sem filtros, para iniciar a consulta geral.');
      const entries=[];
      const directory=await collect({read:safeRead,navigate:turnPage,consume:async s=>{
        confirm();current=s;await consume(s,{});
        for(const c of s.classes)entries.push({target:c,page:s.classList.page});
        state.classTotal=s.classList.total;
        await refresh({message:'Localizando turmas · '+entries.length+'/'+state.classTotal});
      },isCancelled:cancelled});
      if(!directory.ok)throw new Error(directory.reason);
      if(entries.length!==directory.total||entries.length>maxClasses)throw new Error('A listagem excede o limite de turmas ou não está completa.');
      if(new Set(entries.map(e=>key(e.target))).size!==entries.length)throw new Error('Há turmas com identificação repetida. Revise a listagem antes da consulta geral.');
      state.classTotal=entries.length;
      state.rows=entries.map(e=>({label:e.target.label,subject:e.target.subject,school:e.target.school,status:'waiting',lessons:null,attendance:null,calendar:null}));
      await clearCoverage(entries.map(e=>e.target));
      await refresh({phase:'classes',message:entries.length+' turmas localizadas. Iniciando os diários.'});
      const seenRoutes=new Set();
      for(let i=0;i<entries.length;i++){
        confirm();const e=entries[i],row=state.rows[i];
        row.status='running';await refresh({phase:'opening',currentIndex:i,currentLabel:row.label,message:'Abrindo turma '+(i+1)+' de '+entries.length+' · '+row.label});
        await goPage(e.page,entries.length);
        if(!current.classes.some(c=>matches(c,e.target)))throw new Error('A listagem mudou e a turma não está mais na página esperada.');
        const detailPrefix=base+'/turma/';
        await move('open-class',{target:e.target},s=>s?.screen==='class-detail'&&s.context?.id&&norm(s.context.label)===norm(e.target.label)&&norm(s.context.subject)===norm(e.target.subject),p=>p===base||p.startsWith(detailPrefix));
        const routeId=current.context.id,detail=detailPrefix+routeId;
        if(seenRoutes.has(routeId))throw new Error('Dois itens da listagem apontaram para o mesmo diário.');
        seenRoutes.add(routeId);
        row.classId=await bind(e.target,current.context);
        if(!row.classId)throw new Error('Não foi possível associar o diário à turma exata.');
        const sameClass=s=>s?.context?.id===routeId;
        await move('lesson',{classId:routeId},s=>sameClass(s)&&s.screen==='lesson-list'&&s.path===detail+'/registro-aula',p=>p===detail||p===detail+'/registro-aula');
        await collectList('lesson-list',row);
        await refresh({phase:'calendar',message:'Consultando calendário anual · '+row.label});
        await move('open-calendar',{classId:routeId},s=>sameClass(s)&&s.screen==='annual-calendar'&&!!s.calendar,p=>p===detail+'/registro-aula');
        const calendar=current.calendar;
        // The annual modal overlays the lesson list; only save its own data.
        row.calendar={dates:Object.keys(calendar.days||{}).length,periods:calendar.periods?.length||0,complete:validCalendar(calendar,initial.year)};
        if(row.calendar.complete)await consume({...current,lessonList:undefined,attendanceList:undefined},{});
        await move('close-calendar',{classId:routeId},s=>sameClass(s)&&s.screen==='lesson-list',p=>p===detail+'/registro-aula');
        // An incomplete calendar remains unverified; the next list can still be consulted safely.
        if(!lessonsOnly){await move('attendance',{classId:routeId},s=>sameClass(s)&&s.screen==='attendance-list'&&s.path===detail+'/frequencia',p=>p===detail+'/registro-aula'||p===detail+'/frequencia');
        await collectList('attendance-list',row);}
        row.status=row.lessons?.complete&&(lessonsOnly||row.attendance?.complete)&&row.calendar?.complete?'complete':'review';
        state.visited++;if(row.status==='complete')state.completed++;else state.review++;
        await refresh({phase:'returning',message:row.label+(row.status==='complete'?' concluída':' consultada com ressalvas')+' · '+state.visited+'/'+entries.length+' turmas.'});
        await move('directory',{classId:routeId},s=>s?.screen==='classes'&&s.path===base&&s.classList?.total===entries.length&&!s.classList?.filtered,p=>p===detail+(lessonsOnly?'/registro-aula':'/frequencia')||p===base);
      }
      // Later evidence can change a shared date format or expire earlier coverage.
      // Recheck every consulted class before presenting final totals.
      for(const row of state.rows){
        for(const kind of (lessonsOnly?['lessons']:['lessons','attendance'])){
          const old=row[kind],verified=await verify(row.classId,kind);
          row[kind]={...coverage(verified,old?.total,old?.read),read:old?.read??verified.readCount??0};
        }
        row.status=row.lessons.complete&&(lessonsOnly||row.attendance?.complete)&&row.calendar?.complete?'complete':'review';
      }
      state.completed=state.rows.filter(r=>r.status==='complete').length;
      state.review=state.visited-state.completed;
      await refresh({status:state.review?'review':'complete',phase:'done',currentIndex:null,currentLabel:null,finishedAt:Date.now(),message:state.review?'Todas as '+state.visited+' turmas foram percorridas: '+state.completed+' completas e '+state.review+' a revisar.':'Consulta geral concluída: '+state.completed+'/'+state.classTotal+' turmas.'});
      return state;
    }catch(e){
      const item=state.rows.find(x=>x.status==='running');if(item)item.status='incomplete';
      await refresh({status:isCancelled()?'cancelled':'incomplete',phase:'stopped',finishedAt:Date.now(),message:e?.message||'A consulta geral foi interrompida.'});
      return state;
    }
  }
  return {run,validCalendar,key};
});
