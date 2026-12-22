/* Local, opt-in bridge. Never returns official route identifiers, teacher or student identities, or source records. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.EduQRCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.EduQRConnect=api;})(globalThis,function(C){
  'use strict';
  const PAIR_TTL=20*60*1000, MAX_DAYS=92, MAX_ROWS=1200;
  const fresh=(ws,now=Date.now())=>!!ws?.scope&&ws.schema===2&&Number.isInteger(ws.year)&&Number.isFinite(ws.lastScan)&&now-ws.lastScan>=0&&now-ws.lastScan<C.TTL&&Object.keys(ws.classes||{}).length>0;
  const scopeMatches=(ws,g)=>!!ws&&!!g&&ws.year===g.year&&ws.scope===g.scope;
  const validSlot=(day,time)=>Number.isInteger(day)&&day>=0&&day<=6&&typeof time==='string'&&/^(?:[1-9]|contraturno)$/.test(time);
  const scoped=(ws,s)=>Array.isArray(s)?s.filter(x=>x&&x.year===ws?.year&&(x.scope??null)===(ws?.scope??null)&&Object.hasOwn(ws?.classes||{},x.classId)&&validSlot(x.weekday,x.time)):[];
  function makeGrant(ws,code,now=Date.now()){
    if(!fresh(ws,now)||typeof code!=='string'||!/^[a-f0-9]{24}$/.test(code))return null;
    const refs=Object.fromEntries(Object.keys(ws.classes).sort().slice(0,100).map((k,i)=>['c'+(i+1),k]));
    return {code,year:ws.year,scope:ws.scope,expiresAt:now+PAIR_TTL,refs,tabId:null,documentId:null};
  }
  function authorize(ws,g,code,sender,now=Date.now()){
    if(!fresh(ws,now)||!scopeMatches(ws,g)||g.expiresAt<=now||g.code!==code||!Number.isInteger(sender?.tab?.id)||sender.frameId!==undefined&&sender.frameId!==0)return null;
    const u=new URL(sender.url);
    if(u.origin!=='https://eduqr-escolar.github.io'||!['/','/index.html'].includes(u.pathname))return null;
    if(g.tabId!==null&&(g.tabId!==sender.tab.id||g.documentId&&g.documentId!==sender.documentId))return null;
    return {...g,tabId:sender.tab.id,documentId:sender.documentId||null};
  }
  const rangeOK=(from,to,year)=>C.validISO(from)&&C.validISO(to)&&from<=to&&from.slice(0,4)===String(year)&&to.slice(0,4)===String(year)&&C.dateRange(from,to).length<=MAX_DAYS;
  const clean=x=>String(x??'').slice(0,180);
  function changeSchedule(ws,schedules,grant,request,newId){
    const slots=Array.isArray(schedules)?schedules:[],id=grant.refs[request.ref];
    if(!id||!Object.hasOwn(ws.classes,id)||!validSlot(request.weekday,request.time))return {ok:false,reason:'Selecione uma turma, dia e tempo válidos.'};
    const scopeSlots=scoped(ws,slots),existing=scopeSlots.find(s=>s.classId===id&&s.weekday===request.weekday&&s.time===request.time);
    if(request.action==='remove'){if(!existing)return {ok:false,reason:'Horário não encontrado.'};return {ok:true,schedules:slots.filter(s=>s!==existing)};}
    if(request.action!=='add')return {ok:false,reason:'Ação inválida.'};
    if(existing)return {ok:false,reason:'Este horário já está cadastrado.'};
    const c=ws.classes[id];
    if(request.time!=='contraturno'&&scopeSlots.some(s=>s.classId!==id&&s.weekday===request.weekday&&s.time===request.time&&C.norm(ws.classes[s.classId].school)===C.norm(c.school)))return {ok:false,reason:'Já existe outra turma no mesmo dia e tempo nesta escola.'};
    return {ok:true,schedules:[...slots,{id:newId,year:ws.year,scope:ws.scope,classId:id,label:c.label,subject:c.subject,weekday:request.weekday,time:request.time}]};
  }
  function createDraft(ws,schedules,plans,grant,request,newId,now=Date.now(),today=C.today()){
    const id=grant.refs[request.ref],date=request.date,content=typeof request.content==='string'?request.content.trim():'';
    const methods=['Aula dialogada','Aula prática','Aula contextualizada','Avaliação','Outros'];
    if(!id||!Object.hasOwn(ws.classes,id)||!C.validISO(date)||date.slice(0,4)!==String(ws.year)||date>today||!content||content.length>2000||!methods.includes(request.method)||!['Aula','Avaliação'].includes(request.mode))return {ok:false,reason:'Confira turma, data, metodologia e conteúdo (até 2.000 caracteres).'};
    const period=C.periodFor(ws.classes[id],date,now);
    const pending=C.evaluate(ws,scoped(ws,schedules),date,date,now,today).some(r=>r.classId===id&&r.lesson==='pending');
    if(!period||!pending)return {ok:false,reason:'A aula não está confirmada como possível pendência no horário consultado. Refaça a consulta.'};
    const old=Array.isArray(plans)?plans:[];
    if(old.some(p=>p&&p.year===ws.year&&(p.scope??null)===ws.scope&&p.classId===id&&p.date===date))return {ok:false,reason:'Já existe planejamento local para essa turma e data. Revise-o na extensão.'};
    const c=ws.classes[id];
    return {ok:true,plans:[...old,{id:newId,year:ws.year,scope:ws.scope,classId:id,label:c.label,date,period:String(period),mode:request.mode,content,method:request.method,observations:''}]};
  }
  function details(ws,schedules,grant,{from,to,ref=''}={},now=Date.now(),today=C.today()){
    if(ws?.year&&!from&&!to){
      const first=ws.year+'-01-01',last=ws.year+'-12-31';
      to=today<first?first:today>last?last:today;
      const d=new Date(to+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-6);const x=d.toISOString().slice(0,10);
      from=x<first?first:x;
    }
    if(!fresh(ws,now)||!scopeMatches(ws,grant))return {ok:false,reason:'Refaça a consulta no SIAGE.'};
    if(!rangeOK(from,to,ws.year))return {ok:false,reason:'Escolha até 92 dias no ano consultado ('+ws.year+').'};
    if(ref&&!Object.hasOwn(grant.refs,ref))return {ok:false,reason:'Turma inválida.'};
    const ids=Object.fromEntries(Object.entries(grant.refs).filter(([,id])=>Object.hasOwn(ws.classes,id)).map(([code,id])=>[id,code]));
    const relevant=scoped(ws,schedules).filter(s=>ids[s.classId]);
    const classes=Object.entries(ids).map(([id,code])=>{
      const c=ws.classes[id],l=C.ledgerInfo(c.lessons,now),a=C.ledgerInfo(c.attendance,now),cal=c.calendar;
      const calendar=!!cal&&now-cal.checkedAt>=0&&now-cal.checkedAt<C.TTL&&Object.keys(cal.days||{}).length===(new Date(Date.UTC(ws.year,1,29)).getUTCMonth()===1?366:365)&&!!C.verifiedPeriods(cal,ws.year);
      const times=relevant.filter(x=>x.classId===id).map(x=>({weekday:x.weekday,time:x.time}));
      return {ref:code,label:clean(c.label),subject:clean(c.subject),school:clean(c.school),weekly:Number.isInteger(c.weekly)&&c.weekly>0?c.weekly:null,schedule:times,legendKinds:Array.isArray(cal?.legendKinds)?cal.legendKinds.length:0,lessons:{complete:l.complete,records:l.validCount},attendance:{complete:a.complete,records:a.validCount},calendar};
    }).sort((a,b)=>a.label.localeCompare(b.label,'pt-BR')||a.subject.localeCompare(b.subject,'pt-BR'));
    const selected=relevant.filter(s=>!ref||ids[s.classId]===ref);
    const all=C.evaluate(ws,selected,from,to,now,today);
    const rows=all.filter(r=>r.lesson!=='registered'||r.attendance!=='registered').sort((a,b)=>Number(C.isExcluded(a))-Number(C.isExcluded(b))).map(r=>({ref:ids[r.classId],date:r.date,time:r.time,period:r.period,lesson:r.lesson,attendance:r.attendance,calendarKind:r.calendarKind,calendarReason:r.calendarReason,calendarException:r.calendarException}));
    const chosen=ref?classes.filter(c=>c.ref===ref):classes;
    return {ok:true,year:ws.year,from,to,checkedAt:ws.lastScan,expiresAt:grant.expiresAt,classes,rows:rows.slice(0,MAX_ROWS),truncated:rows.length>MAX_ROWS,summary:{...C.summarizeRows(all),classesScheduled:classes.filter(c=>c.schedule.length).length,selectedClassesScheduled:chosen.filter(c=>c.schedule.length).length,selectedClasses:chosen.length,completeSchedules:classes.filter(c=>c.weekly!==null&&c.schedule.length===c.weekly).length,weeklyKnown:classes.filter(c=>c.weekly!==null).length,weeklySlotsExpected:classes.reduce((n,c)=>n+(c.weekly||0),0),weeklySlotsSaved:classes.reduce((n,c)=>n+c.schedule.length,0)}};
  }
  return {PAIR_TTL,MAX_DAYS,fresh,makeGrant,authorize,details,changeSchedule,createDraft,validSlot,scoped};
});
