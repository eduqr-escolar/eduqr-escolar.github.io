const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),S=require('../pedagogical-summary.js');
const root=path.join(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
function harness(){
 const ctx={year:2027,turma:'1A',subject:'Sociologia',period:'1',count:3},packet={format:'eduqr-omr-transfer',version:1,examId:'exam-a',year:2027,turma:'1A',subject:'Sociologia',period:'1',slot:'1',test:false,results:[{student_id:'s1',grade:0},{student_id:'s2',grade:8}]};
 const state={owner:'teacher-a',grades:new Map(),writes:0,failStudent:null,failCounter:false,exam:{id:'exam-a',config:{year:2027,turma:'1A',subject:'Sociologia',period:'1',slot:'1'},results:{s1:{grade:0}},revision:3,notes_launched_at:null}};
 class Query{
  constructor(table){this.table=table;this.filters={};this.op='read';}select(){return this;}eq(k,v){this.filters[k]=v;return this;}match(v){Object.assign(this.filters,v);return this;}insert(p){this.op='insert';this.payload=p;return this;}update(p){this.op='update';this.payload=p;return this;}
  then(resolve,reject){return Promise.resolve(this.run()).then(resolve,reject);}single(){return Promise.resolve(this.run());}maybeSingle(){return Promise.resolve(this.run());}
  run(){assert.equal(this.filters.owner||this.payload?.owner,state.owner);
   if(this.table==='eduqr_grades'){
    if(this.op==='read')return {data:[...state.grades.values()].map(clone)};
    const id=this.filters.student_id||this.payload.student_id;if(id===state.failStudent)return {error:{message:'Grade write failed'},data:null};
    if(this.op==='update'&&state.grades.get(id)?.revision!==this.filters.revision)return {data:null};
    state.writes++;const row={student_id:id,draft:clone(this.payload.draft),revision:this.op==='insert'?1:this.payload.revision};state.grades.set(id,row);return {data:{revision:row.revision}};
   }
   assert.equal(this.table,'eduqr_exams');assert.equal(this.op,'update');assert.deepEqual(Object.keys(this.payload),['notes_launched_at']);if(state.failCounter)return {error:{message:'Counter failed'},data:null};
   if(this.filters.id!==state.exam.id)return {data:null};for(const [key,value] of Object.entries(this.filters))if(key.startsWith('config->>')&&String(state.exam.config[key.slice(9)])!==value)return {data:null};
   state.exam.notes_launched_at=this.payload.notes_launched_at;return {data:{id:state.exam.id}};
  }
 }
 const client={auth:{getUser:async()=>({data:{user:{id:state.owner}}})},from:t=>new Query(t)};
 const c=vm.createContext({window:{EDUQR_CONFIG:{url:'https://example.invalid',key:'test'},supabase:{createClient:()=>client}},EduQRClasses:{stateCloud:async()=>({students:[{id:'s1',nome:'A',turma:'1A'},{id:'s2',nome:'B',turma:'1A'}]})}});
 for(const file of ['grade-rules.js','exam-transfer.js','exam-cloud.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c);vm.runInContext('this.C=ExamCloud;',c);return {c,state,ctx,packet};
}
(async()=>{
 const automatic=harness();await automatic.c.C.connect();
 const auto=await automatic.c.C.apply({...automatic.packet,results:[automatic.packet.results[0]]},automatic.ctx,false);
 assert.equal(auto.done.length,1);assert.equal(auto.counterRecorded,false);assert.equal(automatic.state.exam.notes_launched_at,null);
 const recovered=await automatic.c.C.apply(automatic.packet,automatic.ctx,false);
 assert.equal(recovered.done.length,1);assert.equal(recovered.counterRecorded,false);assert.equal(automatic.state.exam.notes_launched_at,null);
 const defaultAction=await automatic.c.C.apply(automatic.packet,automatic.ctx);
 assert.equal(defaultAction.counterRecorded,false);assert.equal(automatic.state.exam.notes_launched_at,null);
 const finalClick=await automatic.c.C.apply(automatic.packet,automatic.ctx,true);
 assert.equal(finalClick.done.length,0);assert.equal(finalClick.counterRecorded,true);assert.ok(automatic.state.exam.notes_launched_at);assert.equal(automatic.state.writes,2);
 const ui=fs.readFileSync(path.join(root,'exam-demo.js'),'utf8');
 assert.match(ui,/ExamCloud\.apply\(p,fixtureContext,false\)/);
 assert.match(ui,/\$\('retryLaunch'\)\.onclick=\(\)=>launchToGradeSheet\(false\)/);
 assert.match(ui,/\$\('applyTransfer'\)\.onclick=\(\)=>launchToGradeSheet\(true\)/);
 assert.match(ui,/ExamCloud\.apply\(packet\(\),fixtureContext,confirmAssessment\)/);
 const h=harness();await h.c.C.connect();const preserved=clone(h.state.exam);const first=await h.c.C.apply(h.packet,h.ctx,true);assert.equal(first.done.length,2);assert.equal(first.counterRecorded,true);assert.equal(h.state.grades.get('s1').draft['1'].ex[0].n,0);assert.ok(h.state.exam.notes_launched_at);assert.deepEqual(h.state.exam.config,preserved.config);assert.deepEqual(h.state.exam.results,preserved.results);assert.equal(h.state.exam.revision,3);const repeat=await h.c.C.apply(h.packet,h.ctx,true);assert.equal(repeat.done.length,0);assert.equal(repeat.counterRecorded,true);assert.equal(h.state.writes,2);
 const failed=harness();await failed.c.C.connect();failed.state.failStudent='s1';const failure=await failed.c.C.apply(failed.packet,failed.ctx,true);assert.ok(failure.error);assert.equal(failure.counterRecorded,false);assert.equal(failed.state.exam.notes_launched_at,null);
 const partial=harness();await partial.c.C.connect();partial.state.failStudent='s2';const limited=await partial.c.C.apply(partial.packet,partial.ctx,true);assert.equal(limited.done.length,1);assert.ok(limited.error);assert.equal(limited.counterRecorded,true);
 const receipt=harness();await receipt.c.C.connect();receipt.state.failCounter=true;const pending=await receipt.c.C.apply(receipt.packet,receipt.ctx,true);assert.equal(pending.done.length,2);assert.ok(pending.counterError);assert.equal(pending.counterRecorded,false);assert.equal(receipt.state.exam.notes_launched_at,null);receipt.state.failCounter=false;const retry=await receipt.c.C.apply(receipt.packet,receipt.ctx,true);assert.equal(retry.done.length,0);assert.equal(retry.counterRecorded,true);assert.equal(receipt.state.writes,2);
 const mismatch=harness();await mismatch.c.C.connect();await assert.rejects(mismatch.c.C.apply({...mismatch.packet,test:true},mismatch.ctx,true));assert.equal(mismatch.state.writes,0);
 let rows=[{owner:'a',notes_launched_at:null,results:{s1:{grade:8}}},{owner:'b',notes_launched_at:'2026-12-29T12:00:00Z'}];const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from:()=>({select(){return this;},eq(k,owner){this.owner=owner;return this;},not:async function(k,op,value){assert.equal(k,'notes_launched_at');assert.equal(op,'is');assert.equal(value,null);return {count:rows.filter(r=>r.owner===this.owner&&r.notes_launched_at!==null).length};}})};
 assert.equal(await S.correctedExams(client,'a'),0);rows[0].notes_launched_at='2026-12-29T13:00:00Z';assert.equal(await S.correctedExams(client,'a'),1);await assert.rejects(S.correctedExams(client,'b'));
 console.log('PASS: individual confirmation and pending retry never count; final explicit click counts even already-equal grades; reset baseline excludes saved corrections, confirmed zero/other grades count once, independent revisions/results preserved, failed/partial transfers, retry without duplicate grade writes, real-only launch and account-scoped count.');
})().catch(e=>{console.error(e);process.exitCode=1;});
