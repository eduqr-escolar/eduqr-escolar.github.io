const assert=require('node:assert/strict'),R=require('../attendance-runner.js'),C=require('../core.js');
const context={year:2026,scope:'teacher',routeId:'test'},base='/diario/minhas-turmas/listagem-turmas/turma/test/frequencia';
const rows=[{date:'2026-12-16',times:[1,2]},{date:'2026-12-17',times:[3]}];
async function scenario(options={}){
 let screen='attendance-list',pending=null,cancelled=false,current=null;
 const data=options.existing?[...options.existing]:[],log=[],records={},journal=JSON.parse(JSON.stringify(options.journal||{}));let opens=0,saves=0,passwords=0,reads=0,readsBeforeOpen=0,page=1,navigations=0,navigationsBeforeOpen=0;
 const read=async()=>{reads++;const scan={...context,scope:options.changedScope&&screen==='attendance-form'?'other':context.scope,routeId:context.routeId,context:{id:context.routeId,label:'Turma teste',subject:'Sociologia'},path:screen==='attendance-list'?base:base+'/cadastrar',screen,login:false};
  if(screen==='attendance-list')scan.attendanceList={page,total:data.length,filtered:!!options.filtered,dateOrder:options.dateOrder||'DMY',rows:(options.paginated?data.slice((page-1)*2,page*2):data).map(row=>({date:C.parseTableDate(row.dateRaw,options.dateOrder||'DMY'),dateRaw:row.dateRaw,period:'4º Período',times:row.times.map(String)}))};return scan;};
 const control=async request=>{
  log.push(request.action);
  if(request.action==='open'){if(!opens){readsBeforeOpen=reads;navigationsBeforeOpen=navigations;}opens++;screen='attendance-form';return {ok:true};}
  if(request.action==='date')return options.noPeriod?{ok:false,reason:'Período automático não disponível'}:{ok:true,period:4};
  if(request.action==='times'){pending={dateRaw:request.displayDate,times:request.times};current=request;return {ok:true};}
  if(request.action==='save'){
   assert.equal(records[C.parseTableDate(pending.dateRaw,'DMY')].status,'saving');saves++;
   if(options.cancelAfterSave)cancelled=true;
   if(options.failSave)return {ok:false,reason:'Botão não confirmado'};
   return {ok:true};
  }
  if(request.action==='password'){
   passwords++;assert.equal(request.password,'senha-ficticia');screen='attendance-list';page=1;
   if(!options.noResult)data.push({...pending,times:options.partialResult?pending.times.slice(0,1):pending.times});
   return {ok:true,pending:true};
  }
  throw Error('Unexpected action');
 };
 let result,error;
 try{result=await R.run({context,rows:options.rows||rows,read,control,journal,dateOrder:options.configuredOrder||null,navigate:async request=>{assert.equal(request.from,page);page=request.to;navigations++;return {ok:true};},
  cancelled:()=>cancelled,password:()=>cancelled?'':'senha-ficticia',wait:async()=>{},authorizeRetry:async()=>!!options.authorizeRetry,
  record:async(date,entry)=>{if(options.failJournal&&entry.status==='saving')throw Error('Storage failure before save');records[date]=JSON.parse(JSON.stringify(entry));journal[date]=entry;},
  report:async state=>{if(options.cancelPreparing&&state.rows.some(row=>row.status==='preparing'))cancelled=true;}
 });}catch(e){error=e;}
 return {result,error,log,records,opens,saves,passwords,reads,data,journal,current,readsBeforeOpen,navigationsBeforeOpen};
}
(async()=>{
 let s=await scenario();assert.equal(s.result.registered,2);assert.equal(s.saves,2);assert.equal(s.passwords,2);assert.deepEqual(s.log,['open','date','times','save','password','open','date','times','save','password']);assert.deepEqual(s.records['2026-12-16'].times,[1,2]);
 assert.equal(s.readsBeforeOpen,3,'A stable single-page list is collected only once before the first click');
 s=await scenario({paginated:true,rows:[rows[0]],existing:[{dateRaw:'13/12/2026',times:[1]},{dateRaw:'14/12/2026',times:[1]},{dateRaw:'15/12/2026',times:[1]}]});assert.equal(s.result.registered,1);assert.equal(s.navigationsBeforeOpen,1,'The first click follows one complete two-page collection, not a duplicate scan');
 s=await scenario({existing:[{dateRaw:'16/12/2026',times:[1,2]}]});assert.equal(s.result.existing,1);assert.equal(s.saves,1);
 s=await scenario({existing:[{dateRaw:'16/12/2026',times:[1]}],rows:[rows[0]]});assert.deepEqual(s.current.times,[2]);assert.equal(s.result.registered,1);
 s=await scenario({partialResult:true});assert.equal(s.saves,1);assert.equal(s.passwords,1);assert.equal(s.result.status,'interrupted');assert.equal(s.records['2026-12-16'].status,'uncertain');assert.deepEqual(s.records['2026-12-16'].times,[1,2]);
 s=await scenario({noResult:true});assert.equal(s.saves,1);assert.equal(s.passwords,1);assert.equal(s.records['2026-12-16'].status,'uncertain');
 s=await scenario({failSave:true});assert.equal(s.saves,1);assert.equal(s.passwords,0);assert.equal(s.records['2026-12-16'].status,'uncertain');
 s=await scenario({cancelPreparing:true});assert.equal(s.saves,0);assert.equal(s.opens,0);assert.equal(s.result.status,'stopped');
 s=await scenario({cancelAfterSave:true});assert.equal(s.saves,1);assert.equal(s.passwords,0);assert.equal(s.result.status,'stopped');assert.equal(s.records['2026-12-16'].status,'uncertain');
 s=await scenario({changedScope:true});assert.equal(s.saves,0);assert.match(s.result.reason,/turma, conta/);
 s=await scenario({noPeriod:true});assert.equal(s.saves,0);assert.equal(s.result.status,'interrupted');
 s=await scenario({failJournal:true});assert.equal(s.saves,0);assert.match(s.result.reason,/Storage failure/);
 s=await scenario({journal:{'2026-12-16':{status:'uncertain',times:[1,2]}}});assert.equal(s.saves,0);assert.equal(s.opens,0);assert.match(s.error.message,/tentativa anterior/);
 s=await scenario({journal:{'2026-12-16':{status:'uncertain',times:[1,2]}},authorizeRetry:true});assert.equal(s.saves,2);
 s=await scenario({journal:{'2026-12-16':{status:'saving',times:[1,2]}},existing:[{dateRaw:'16/12/2026',times:[1,2]}]});assert.equal(s.saves,1);assert.equal(s.result.existing,1);
 s=await scenario({filtered:true});assert.equal(s.saves,0);assert.match(s.error?.message||s.result?.reason,/filtros/i);
 s=await scenario({dateOrder:'MDY',configuredOrder:'DMY',existing:[{dateRaw:'12/16/2026',times:[1]}]});assert.equal(s.saves,0);assert.match(s.error?.message||s.result?.reason,/formato/);
 s=await scenario({configuredOrder:'DMY',dateOrder:null,existing:[{dateRaw:'02/12/2026',times:[1]}]});assert.equal(s.result.registered,2);
 const future=new Date();future.setDate(future.getDate()+1);const date=[future.getFullYear(),String(future.getMonth()+1).padStart(2,'0'),String(future.getDate()).padStart(2,'0')].join('-');
 s=await scenario({rows:[{date,times:[1]}]});assert.equal(s.saves,0);assert.equal(s.result.review,1);
 console.log('PASS: sequential frequency engine, per-time existing/partial proof, missing results, single save/password, cancellation, changed account, missing period, durable storage failure, prior uncertainty/retry, filters, date formats and future dates.');
})().catch(error=>{console.error(error);process.exitCode=1;});
