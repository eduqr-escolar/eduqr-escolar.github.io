/* Previsão mensal e preparação explícita de aulas já ministradas. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectMonthly=api})(globalThis,function(){
 'use strict';
 const months=Object.freeze(['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']);
 const key=r=>r.date+'|'+r.slot;
 function filter(rows,{month='',className='',subject=''}={}){
  if(!Array.isArray(rows)||month&&!/^2027-(0[1-9]|1[0-2])$/.test(month))throw Error('Mês inválido.');
  return rows.filter(r=>(!month||r.date.startsWith(month+'-'))&&(!className||r.className===className)&&(!subject||r.subject===subject)).sort((a,b)=>a.date.localeCompare(b.date)||a.slot-b.slot);
 }
 function summarize(rows,today){
  return rows.reduce((acc,r)=>{acc.total++;if(r.date<=today)acc.elapsed++;else acc.future++;if(r.special)acc.special++;return acc},{total:0,elapsed:0,future:0,special:0});
 }
 function prepare(scope,forecast,entries,calendar,W){
  if(!scope||scope.year!==2027||!['1','2','3','4'].includes(scope.period)||!scope.className||!scope.subject)throw Error('Selecione uma turma, disciplina e bimestre.');
  if(!Array.isArray(entries)||!entries.length||entries.length>500)throw Error('Selecione aulas efetivamente ministradas.');
  const today=calendar.date(),source=new Map(forecast.filter(r=>r.className===scope.className&&r.subject===scope.subject).map(r=>[key(r),r]));
  const rows=entries.map(e=>{
   const r=source.get(key(e));if(!r||r.date!==e.date||r.slot!==e.slot||calendar.period(e.date,scope.year)!==scope.period)throw Error('Aula fora da previsão desta turma e disciplina.');
   const d=calendar.classify(r.date);if(!d?.instructional||r.date>today)throw Error('Não é permitido preparar aulas futuras ou dias não letivos.');
   if(e.confirmed!==true)throw Error('Confirme individualmente que a aula foi ministrada.');
   if(d.special&&e.specialConfirmed!==true)throw Error('Confirme a realização na programação especial.');
   return {lessonId:'agenda-'+r.date+'-'+r.slot,title:typeof e.title==='string'?e.title.trim():'',category:typeof e.category==='string'?e.category.trim():'',slot:r.slot,date:r.date,...(Object.hasOwn(e,'pedagogy')?{pedagogy:e.pedagogy}:{})};
  }).sort((a,b)=>a.date.localeCompare(b.date)||a.slot-b.slot);
  return W.validateLessons({format:'eduqr-connect',version:1,kind:'lessons',source:'confirmed-timetable',scope,rows});
 }
 return {filter,summarize,prepare,months,key};
});
