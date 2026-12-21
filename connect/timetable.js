/* Planejamento de horários pessoais. Não registra aula nem frequência. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectTimetable=api})(globalThis,function(){
 'use strict';
 const periods=['1','2','3','4'],limit=100;
 const clean=(s,max)=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f<>]/.test(s);
 const validEntry=e=>e&&periods.includes(e.period)&&Number.isInteger(e.weekday)&&e.weekday>=1&&e.weekday<=5&&Number.isInteger(e.slot)&&e.slot>=1&&e.slot<=20&&clean(e.className,100)&&clean(e.subject,100);
 const key=e=>e.period+'|'+e.weekday+'|'+e.slot;
 function validDate(v){return typeof v==='string'&&/^2027-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v}
 function validate(data){
  if(!data||data.version!==1||data.year!==2027||!Array.isArray(data.entries)||data.entries.length>400||!Array.isArray(data.exclusions)||data.exclusions.length>366)throw Error('Horário inválido.');
  const keys=new Set(),counts={},dates=new Set();
  for(const e of data.entries){if(!validEntry(e)||keys.has(key(e)))throw Error('Horário inválido ou aula sobreposta.');keys.add(key(e));counts[e.period]=(counts[e.period]||0)+1;if(counts[e.period]>limit)throw Error('Limite de horários por bimestre.')}
  for(const e of data.exclusions){if(!e||!validDate(e.date)||!clean(e.reason,100)||dates.has(e.date))throw Error('Exceção inválida ou repetida.');dates.add(e.date)}
  return {version:1,year:2027,entries:data.entries.map(({period,weekday,slot,className,subject})=>({period,weekday,slot,className,subject})),exclusions:data.exclusions.map(({date,reason})=>({date,reason}))};
 }
 const empty=()=>({version:1,year:2027,entries:[],exclusions:[]});
 function add(data,entry){return validate({...data,entries:[...data.entries,entry]})}
 function remove(data,entry){return validate({...data,entries:data.entries.filter(e=>key(e)!==key(entry))})}
 function copyPeriod(data,from,to){
  if(!periods.includes(from)||!periods.includes(to)||from===to)throw Error('Escolha bimestres diferentes.');
  if(data.entries.some(e=>e.period===to))throw Error('O bimestre de destino já possui horários. Remova ou edite manualmente.');
  const source=data.entries.filter(e=>e.period===from);if(!source.length)throw Error('O bimestre de origem não contém horários.');
  return validate({...data,entries:[...data.entries,...source.map(e=>({...e,period:to}))]});
 }
 function addExclusion(data,date,reason,calendar){
  if(!calendar.classify(date)?.instructional)throw Error('Selecione uma data letiva prevista em 2027.');
  return validate({...data,exclusions:[...data.exclusions,{date,reason}]});
 }
 const removeExclusion=(data,date)=>validate({...data,exclusions:data.exclusions.filter(e=>e.date!==date)});
 function suggest(data,period,calendar,allowedClasses){
  if(!periods.includes(period))throw Error('Selecione o bimestre.');
  const v=validate(data),excluded=new Set(v.exclusions.map(x=>x.date)),entries=v.entries.filter(e=>e.period===period&&(!allowedClasses||allowedClasses.includes(e.className)));
  return calendar.days(2027,period).filter(d=>d.instructional&&!excluded.has(d.date)).flatMap(d=>entries.filter(e=>e.weekday===d.scheduleWeekday).sort((a,b)=>a.slot-b.slot).map(e=>({date:d.date,slot:e.slot,className:e.className,subject:e.subject,special:d.special,event:d.label,status:'Prevista'})));
 }
 // Protótipo: preferência local por conta, não altera o payload sincronizado do EduQR.
 function storageKey(owner){if(!clean(owner,150))throw Error('Conta não identificada.');return 'eduqr-connect-timetable:2027:'+owner}
 function load(storage,owner){const raw=storage.getItem(storageKey(owner));return raw===null?empty():validate(JSON.parse(raw))}
 function save(storage,owner,data){const v=validate(data);storage.setItem(storageKey(owner),JSON.stringify(v));return v}
 return {empty,validate,add,remove,copyPeriod,addExclusion,removeExclusion,suggest,storageKey,load,save};
});
