/* Pure reconciliation logic: shared by the popup and isolated test suite. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EduQRCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
  const pad=n=>String(n).padStart(2,'0');
  const validISO=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return false;const d=new Date(s+'T12:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;};
  const iso=(year,month,day)=>{const s=year+'-'+pad(month)+'-'+pad(day);return validISO(s)?s:null};
  const display=s=>validISO(s)?s.split('-').reverse().join('/'):s;
  const today=()=>{const d=new Date();return iso(d.getFullYear(),d.getMonth()+1,d.getDate())};
  const dateRange=(start,end)=>{if(!validISO(start)||!validISO(end)||start>end)return [];const a=[];let d=new Date(start+'T12:00:00Z');while(d.toISOString().slice(0,10)<=end&&a.length<367){a.push(d.toISOString().slice(0,10));d.setUTCDate(d.getUTCDate()+1)}return a;};
  const weekday=s=>new Date(s+'T12:00:00Z').getUTCDay();
  const tempo=s=>{const t=norm(s);if(t==='contraturno')return 'contraturno';const m=t.match(/^([1-9])\s*[º°o]?\s*(?:tempo)?$/);return m?m[1]:null;};
  const timeLabel=t=>t==='contraturno'?'Contraturno':t+'º Tempo';
  const classKey=(year,c)=>[year,norm(c.school),norm(c.label),norm(c.subject)].join('|');
  const fresh=(year,scope=null)=>({schema:2,year,scope,classes:{},contexts:{},dateOrders:{},scans:0,lastScan:null,lastClassId:null,diagnostic:{}});
  const TTL=30*60*1000;
  const parseTableDate=(raw,order)=>{
    const m=String(raw??'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if(!m||!['DMY','MDY'].includes(order))return null;
    return order==='DMY'?iso(m[3],m[2],m[1]):iso(m[3],m[1],m[2]);
  };
  function normalizeList(ws,kind,scan){
    if(!scan)return null;ws.dateOrders||={};
    if(scan.dateOrder==='conflict'){
      delete ws.dateOrders[kind];for(const c of Object.values(ws.classes)){delete c[kind];if(kind==='lessons')delete c.lessonsObserved};return null;
    }
    if(['DMY','MDY'].includes(scan.dateOrder)){
      if(ws.dateOrders[kind]&&ws.dateOrders[kind]!==scan.dateOrder)for(const c of Object.values(ws.classes)){delete c[kind];if(kind==='lessons')delete c.lessonsObserved};
      ws.dateOrders[kind]=scan.dateOrder;
    }
    const order=scan.dateOrder||ws.dateOrders[kind];
    return {...scan,rows:scan.rows.map(r=>({...r,date:r.dateRaw!==undefined?parseTableDate(r.dateRaw,order):r.date}))};
  }
  function ledger(prev,scan,now){
    if(scan.filtered||!Number.isInteger(scan.page)||scan.page<1||!Number.isInteger(scan.total)||scan.total<0||!Array.isArray(scan.rows))return prev;
    let state=prev&&prev.total===scan.total&&now-prev.startedAt<TTL?prev:{startedAt:now,total:scan.total,pages:{}};
    const old=state.pages[scan.page];
    if(old&&JSON.stringify(old)!==JSON.stringify(scan.rows))state={startedAt:now,total:scan.total,pages:{}};
    state.pages[scan.page]=scan.rows;
    state.checkedAt=now;
    return state;
  }
  const validTime=t=>typeof t==='string'&&/^(?:[1-9]|contraturno)$/.test(t);
  const validTimes=r=>Array.isArray(r.times)?r.times.length>0&&r.times.every(validTime):r.time===undefined||validTime(r.time);
  function ledgerInfo(l,now=Date.now()){
    if(!l)return {complete:false,rows:[],pages:0,total:null,validCount:0,readCount:0,invalidDates:0,invalidTimes:0,issues:[]};
    const indices=Object.keys(l.pages).map(Number).sort((a,b)=>a-b);
    const rows=indices.flatMap(n=>l.pages[n]);
    const isValid=r=>validISO(r.date)&&validTimes(r);
    const complete=now-l.startedAt>=0&&now-l.startedAt<TTL&&indices.every((n,i)=>n===i+1)&&rows.length===l.total&&rows.every(isValid);
    const issues=[];
    for(const page of indices)l.pages[page].forEach((r,i)=>{
      if(issues.length>=8||isValid(r))return;
      const reasons=[];
      if(!validISO(r.date))reasons.push('Data não confirmada');
      if(!validTimes(r))reasons.push('Tempo não reconhecido');
      issues.push({page,line:i+1,reason:reasons.join(' e '),date:validISO(r.date)?display(r.date):/^\d{1,2}[/]\d{1,2}[/]\d{4}$/.test(r.dateRaw||'')?r.dateRaw:null,time:typeof r.timeLabel==='string'&&r.timeLabel.length<=120?r.timeLabel:null});
    });
    return {complete,rows,pages:indices.length,total:l.total,readCount:rows.length,validCount:rows.filter(isValid).length,invalidDates:rows.filter(r=>!validISO(r.date)).length,invalidTimes:rows.filter(r=>!validTimes(r)).length,issues,stale:now-l.startedAt>=TTL};
  }
  function matchClass(ws,c){
    if(!c)return null;
    if(ws.contexts[c.id])return ws.contexts[c.id];
    const matches=Object.entries(ws.classes).filter(([,x])=>norm(x.label)===norm(c.label)&&norm(x.subject)===norm(c.subject));
    const id=matches.length===1?matches[0][0]:ws.year+'|siage:'+c.id;
    ws.contexts[c.id]=id;
    ws.classes[id]={...(ws.classes[id]||{}),label:c.label||'Turma sem identificação',subject:c.subject||'',school:ws.classes[id]?.school||'',routeId:c.id};
    return id;
  }
  function merge(ws,scan,now=Date.now(),options={}){
    if(!scan||!scan.year||scan.login)return {ws:ws||fresh(null),classId:null};
    ws=ws?.schema===2&&ws?.year===scan.year&&(ws.scope??null)===(scan.scope??null)?ws:fresh(scan.year,scan.scope??null);
    ws.scans++; ws.lastScan=now;
    for(const [k,v] of Object.entries(scan.diagnostic||{}))ws.diagnostic[k]=!!(ws.diagnostic[k]||v);
    for(const c of scan.classes||[]){
      if(!c.label||!c.subject)continue;
      const key=classKey(scan.year,c);
      const linked=Object.entries(ws.classes).filter(([,x])=>x.routeId&&norm(x.label)===norm(c.label)&&norm(x.subject)===norm(c.subject));
      // Only attach an imported class to a previously visited context when the match is unique.
      const existing=ws.classes[key]?key:linked.length===1&&linked[0][1].school===''?linked[0][0]:key;
      ws.classes[existing]={...ws.classes[existing],...c};
    }
    const classId=matchClass(ws,scan.context);
    if(classId){
      ws.lastClassId=classId;
      const c=ws.classes[classId];c.scanAt=now;
      for(const [kind,list] of [['lessons',scan.lessonList],['attendance',scan.attendanceList]]){
        if(!list)continue;
        if(options.freshCoverage){delete c[kind];if(kind==='lessons')delete c.lessonsObserved;}
        const normalized=normalizeList(ws,kind,list);
        if(!normalized){delete c[kind];continue;}
        // A filtered list proves presence, never absence or complete pagination.
        // Retain dates only: knowledge content is irrelevant to duplicate detection.
        if(kind==='lessons'){
          if(!normalized.filtered)delete c.lessonsObserved;
          else {
            const observed=Object.fromEntries(Object.entries(c.lessonsObserved||{}).filter(([,at])=>now-at>=0&&now-at<TTL));
            for(const r of normalized.rows)if(validISO(r.date))observed[r.date]=now;
            c.lessonsObserved=Object.fromEntries(Object.entries(observed).slice(-10000));
          }
        }
        const previous=c[kind];
        // Re-interpret earlier ambiguous dates only after direct evidence established the same table's order.
        if(previous&&ws.dateOrders[kind]){
          for(const page of Object.values(previous.pages))for(const r of page)if(r.dateRaw!==undefined&&!r.date)r.date=parseTableDate(r.dateRaw,ws.dateOrders[kind]);
        }
        c[kind]=ledger(previous,normalized,now);
      }
      if(scan.calendar?.days&&Object.keys(scan.calendar.days).length>0)c.calendar={...scan.calendar,checkedAt:now};
    }
    return {ws,classId};
  }
  // A regular period is explicit calendar evidence, not a hard-coded date or a weekday assumption.
  function verifiedPeriods(calendar,year){
    if(!Array.isArray(calendar?.periods)||calendar.periods.length!==4||!calendar.periods.every(p=>p&&typeof p==='object'))return null;
    const p=[...calendar.periods].sort((a,b)=>a.number-b.number);
    return p.every((x,i)=>x.number===i+1&&validISO(x.start)&&validISO(x.end)&&x.start.slice(0,4)===String(year)&&x.end.slice(0,4)===String(year)&&x.start<=x.end&&(i===0||p[i-1].end<x.start))?p:null;
  }
  const excludedKinds={holiday:'Feriado',recess:'Recesso escolar',vacation:'Férias ou matrículas',weekend:'Fim de semana indicado no calendário',noninstructional:'Dia não letivo'};
  const specialKinds={recovery:'Recuperação: conferir eventual registro específico',boundary:'Início ou encerramento de período/ano: conferir',event:'Atividade especial: conferir'};
  const freshCalendar=(c,now)=>c?.calendar&&Number.isFinite(c.calendar.checkedAt)&&now-c.calendar.checkedAt>=0&&now-c.calendar.checkedAt<TTL?c.calendar:null;
  function calendarDay(c,date,year,now=Date.now()){
    const cal=freshCalendar(c,now),raw=cal?.days?.[date],kind=cal?.dayKinds?.[date],periods=verifiedPeriods(cal,year),period=periods?.find(p=>date>=p.start&&date<=p.end)?.number||null;
    if(!['registered','regular','special'].includes(raw))return {type:'unknown',reason:'Calendário não consultado, incompleto ou expirado',period:null};
    if(Object.hasOwn(excludedKinds,kind))return {type:'excluded',reason:excludedKinds[kind],period};
    if(Object.hasOwn(specialKinds,kind))return {type:'special',reason:specialKinds[kind],period};
    if(periods&&!period){
      if(kind==='instructional')return {type:'special',reason:'Dia indicado como letivo fora dos períodos regulares; confira o calendário',period:null};
      // Do not prescribe a regular lesson outside the confirmed periods. Unknown
      // coloured days remain visible as an exceptional date in the excluded list.
      const outside=date<periods[0].start?'Antes do primeiro período letivo':date>periods.at(-1).end?'Após o último período letivo regular':'Entre períodos letivos';
      return {type:'excluded',reason:outside+(raw==='special'&&!kind?' · marcação especial sem legenda reconhecida; confira eventuais atividades':''),period:null,exception:raw==='special'&&!kind};
    }
    if(raw==='special'&&kind!=='instructional')return {type:'special',reason:'Marcação especial do calendário não reconhecida',period};
    if(!periods)return {type:'unknown',reason:'Os quatro períodos letivos não estão confirmados',period:null};
    return {type:'regular',reason:'Dia letivo no período consultado',period};
  }
  function lessonRegistered(c,date,now=Date.now()){
    if(!validISO(date))return false;
    const lessons=ledgerInfo(c?.lessons,now),at=c?.lessonsObserved?.[date];
    return freshCalendar(c,now)?.days?.[date]==='registered'||
      (Number.isFinite(c?.lessons?.startedAt)&&now-c.lessons.startedAt>=0&&!lessons.stale&&lessons.rows.some(r=>r.date===date))||
      (Number.isFinite(at)&&now-at>=0&&now-at<TTL);
  }
  function evaluate(ws,schedules,from,to,now=Date.now(),localToday=today()){
    const rows=[];if(!ws?.year||!validISO(from)||!validISO(to)||from>to)return rows;
    for(const date of dateRange(from,to)){
      if(date>localToday||date.slice(0,4)!==String(ws.year))continue;
      for(const s of schedules.filter(x=>x.year===ws.year&&(x.scope??null)===(ws.scope??null)&&x.weekday===weekday(date))){
        const c=ws.classes[s.classId];if(!c)continue;
        const lessons=ledgerInfo(c.lessons,now),att=ledgerInfo(c.attendance,now);
        const day=calendarDay(c,date,ws.year,now);
        const lessonFound=lessonRegistered(c,date,now);
        const attFound=!att.stale&&att.rows.some(r=>r.date===date&&validTimes(r)&&(Array.isArray(r.times)?r.times.includes(s.time):r.time===s.time));
        const excluded=day.type==='excluded'&&!lessonFound&&!attFound;
        const unresolved=day.type==='special'||day.type==='excluded'?'calendar-review':'unknown';
        // Positive evidence remains visible, even on a holiday or outside the regular periods.
        // Absence is only suggested on a verified regular day with complete coverage.
        const lesson=lessonFound?'registered':excluded?'excluded':day.type==='regular'&&lessons.complete?'pending':unresolved;
        const attendance=attFound?'registered':excluded?'excluded':day.type==='regular'&&att.complete?'pending':unresolved;
        rows.push({date,classId:s.classId,label:c.label,subject:c.subject,time:s.time,lesson,attendance,calendarKind:day.type,calendarReason:day.reason,calendarException:!!day.exception,period:day.period,lessonDayGranularity:true});
      }
    }
    return rows.sort((a,b)=>a.date.localeCompare(b.date)||a.label.localeCompare(b.label)||a.time.localeCompare(b.time));
  }
  const periodFor=(c,date,now=Date.now())=>freshCalendar(c,now)?.periods?.find(p=>date>=p.start&&date<=p.end)?.number||null;
  const statusLabel={registered:'Registrado',pending:'Possível pendência',unknown:'Não verificado','calendar-review':'Revisar calendário',excluded:'Fora da rotina letiva'};
  const isExcluded=r=>r.lesson==='excluded'&&r.attendance==='excluded';
  const needsReview=r=>['unknown','calendar-review'].includes(r.lesson)||['unknown','calendar-review'].includes(r.attendance);
  function summarizeRows(rows){
    return {scheduled:rows.length,lessonPending:new Set(rows.filter(x=>x.lesson==='pending').map(x=>x.classId+'|'+x.date)).size,attendancePending:rows.filter(x=>x.attendance==='pending').length,unverified:rows.filter(needsReview).length,excluded:rows.filter(isExcluded).length,excludedSpecial:rows.filter(r=>isExcluded(r)&&r.calendarException).length,regular:rows.filter(r=>r.calendarKind==='regular').length};
  }
  function summarize(ws,schedules,from,to,now=Date.now()){
    return {classes:Object.keys(ws?.classes||{}).length,...summarizeRows(evaluate(ws,schedules,from,to,now))};
  }
  return {norm,validISO,iso,display,today,dateRange,weekday,tempo,timeLabel,classKey,fresh,merge,ledgerInfo,lessonRegistered,evaluate,summarize,summarizeRows,verifiedPeriods,calendarDay,isExcluded,needsReview,periodFor,parseTableDate,statusLabel,TTL};
});
