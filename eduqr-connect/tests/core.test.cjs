const assert=require('node:assert/strict');const C=require('../core.js');
const now=Date.parse('2026-12-21T12:00:00Z'),year=2026;
const a={school:'Escola Teste',label:'3ª Série D',subject:'Sociologia',weekly:2},context={id:'test-id',label:a.label,subject:a.subject};
const base={year,login:false,diagnostic:{turmas:true},classes:[a]};
let {ws}=C.merge(null,base,now);
const classId=C.classKey(year,a);
assert.equal(Object.keys(ws.classes).length,1);
const add=(s,t=now)=>{ws=C.merge(ws,{year,login:false,context,...s},t).ws;};
const periods=[{number:1,start:'2026-02-10',end:'2026-04-23'},{number:2,start:'2026-04-24',end:'2026-07-23'},{number:3,start:'2026-07-24',end:'2026-10-05'},{number:4,start:'2026-10-06',end:'2026-12-18'}];
add({calendar:{periods,days:{'2026-12-15':'regular','2026-12-16':'registered','2026-12-17':'special','2026-12-22':'regular'}}});
add({lessonList:{page:1,total:1,filtered:false,rows:[{date:'2026-12-16'}]}});
add({attendanceList:{page:1,total:2,filtered:false,rows:[{date:'2026-12-16',time:'2'}]}});
const schedules=[{year,classId,weekday:2,time:'2'},{year,classId,weekday:3,time:'2'},{year,classId,weekday:3,time:'6'},{year,classId,weekday:4,time:'1'}];
let p=C.evaluate(ws,schedules,'2026-12-15','2026-12-22',now,'2026-12-21');
assert.equal(p.length,4);
assert.deepEqual(p.map(x=>[x.date,x.time,x.lesson,x.attendance]),[
 ['2026-12-15','2','pending','unknown'],
 ['2026-12-16','2','registered','registered'],
 ['2026-12-16','6','registered','unknown'],
 ['2026-12-17','1','calendar-review','calendar-review']
]);
add({attendanceList:{page:2,total:2,filtered:true,rows:[{date:'2026-12-16',time:'6'}]}});
assert.equal(C.ledgerInfo(ws.classes[classId].attendance,now).complete,false);
add({attendanceList:{page:2,total:2,filtered:false,rows:[{date:'2026-12-17',time:'1'}]}});
assert.equal(C.ledgerInfo(ws.classes[classId].attendance,now).complete,true);
p=C.evaluate(ws,schedules,'2026-12-15','2026-12-22',now,'2026-12-21');
assert.equal(p[0].attendance,'pending');assert.equal(p[2].attendance,'pending');assert.equal(p[3].attendance,'registered');
p=C.evaluate(ws,schedules,'2026-12-15','2026-12-22',now+C.TTL+1,'2026-12-21');
assert.equal(p[0].lesson,'unknown');assert.equal(p[0].attendance,'unknown');assert.equal(p[1].lesson,'unknown');
assert.equal(C.validISO('2026-02-29'),false);assert.equal(C.validISO('2028-02-29'),true);
assert.equal(C.tempo('2° Tempo'),'2');assert.equal(C.tempo('Contraturno'),'contraturno');
let {ws:next}=C.merge(ws,{year:2027,login:false,classes:[]},now);
assert.equal(Object.keys(next.classes).length,0);
assert.equal(C.evaluate(next,schedules,'2026-12-15','2026-12-21',now,'2026-12-21').length,0);
assert.equal(C.ledgerInfo({startedAt:now,total:1,pages:{2:[{date:'2026-12-16'}]}},now).complete,false);
// A change in an already observed page resets partial coverage.
add({attendanceList:{page:1,total:2,filtered:false,rows:[{date:'2026-12-16',time:'8'}]}});
assert.equal(C.ledgerInfo(ws.classes[classId].attendance,now).complete,false);
// Brazil dates, ambiguity, retroactive resolution, and v0.4.0 cache migration.
assert.equal(C.parseTableDate('02/12/2026','DMY'),'2026-12-02');assert.equal(C.parseTableDate('12/02/2026','MDY'),'2026-12-02');assert.equal(C.parseTableDate('02/12/2026',null),null);
let legacy={...ws,schema:undefined};let migrated=C.merge(legacy,base,now).ws;assert.equal(migrated.schema,2);assert.equal(migrated.classes[classId].lessons,undefined);
let b=C.merge(null,base,now).ws;
const bs=(data)=>{b=C.merge(b,{year,login:false,context,attendanceList:data},now).ws};
bs({page:1,total:2,filtered:false,dateOrder:null,rows:[{dateRaw:'02/12/2026',date:null,time:'2'}]});
assert.equal(C.ledgerInfo(b.classes[classId].attendance,now).validCount,0);
bs({page:2,total:2,filtered:false,dateOrder:'DMY',rows:[{dateRaw:'17/12/2026',date:'2026-12-17',time:'2'}]});
assert.equal(C.ledgerInfo(b.classes[classId].attendance,now).complete,true);
assert.deepEqual(C.ledgerInfo(b.classes[classId].attendance,now).rows.map(r=>r.date),['2026-12-02','2026-12-17']);
bs({page:1,total:2,filtered:false,dateOrder:'conflict',rows:[]});assert.equal(b.classes[classId].attendance,undefined);
console.log('PASS: reconciliação, paginação, filtros, datas, cobertura, horário, ano e expiração.');

// A filtered positive result overrides an earlier empty list without proving absence.
let observed=C.merge(null,{...base,scope:'filtered-test'},now).ws;
const mergeObserved=(lessonList,t=now,options={})=>{observed=C.merge(observed,{year,scope:'filtered-test',context,lessonList},t,options).ws;};
mergeObserved({page:1,total:0,filtered:false,rows:[]});
mergeObserved({page:1,total:1,filtered:true,dateOrder:'DMY',rows:[{dateRaw:'15/12/2026',content:'Conteúdo antigo diferente da planilha'}]});
assert.equal(C.lessonRegistered(observed.classes[classId],'2026-12-15',now),true);
observed.classes[classId].calendar={checkedAt:now,periods,days:{'2026-12-15':'regular'}};
const observedSchedule=[{year,scope:'filtered-test',classId,weekday:2,time:'2'}];
assert.equal(C.evaluate(observed,observedSchedule,'2026-12-15','2026-12-15',now,'2026-12-21')[0].lesson,'registered');
assert.equal(C.lessonRegistered(observed.classes[classId],'2026-12-16',now),false);
assert.equal(C.lessonRegistered(observed.classes[classId],'2026-12-15',now+C.TTL),false);
assert.equal(C.lessonRegistered(observed.classes[classId],'2026-12-15',now-1),false);
assert.ok(!JSON.stringify(observed.classes[classId].lessonsObserved).includes('Conteúdo'));
mergeObserved({page:1,total:1,filtered:true,dateOrder:'conflict',rows:[]});
assert.equal(C.lessonRegistered(observed.classes[classId],'2026-12-15',now),false);
mergeObserved({page:1,total:1,filtered:true,dateOrder:'DMY',rows:[{dateRaw:'15/12/2026'}]});
mergeObserved({page:1,total:0,filtered:false,rows:[]},now+1,{freshCoverage:true});
assert.equal(C.lessonRegistered(observed.classes[classId],'2026-12-15',now+1),false);
let filteredOnly=C.merge(null,{...base,context,lessonList:{page:1,total:1,filtered:true,dateOrder:'DMY',rows:[{dateRaw:'15/12/2026'}]}},now).ws;
assert.equal(C.ledgerInfo(filteredOnly.classes[classId].lessons,now).complete,false);
assert.equal(C.lessonRegistered(filteredOnly.classes[classId],'2026-12-15',now),true);
assert.equal(C.lessonRegistered(filteredOnly.classes[classId],'2026-12-16',now),false);
const otherAccount=C.merge(filteredOnly,{...base,scope:'other-account'},now).ws;
assert.equal(C.lessonRegistered(otherAccount.classes[classId],'2026-12-15',now),false);
console.log('PASS: filtered positive lesson evidence, expiration, conflict, reset and account isolation.');
