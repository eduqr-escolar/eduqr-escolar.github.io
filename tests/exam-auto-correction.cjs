// Run with jsdom 26.1.0. No real grades, camera or network are accessed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom'),root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const dom=new JSDOM(read('provas.html'),{url:'https://eduqr-escolar.github.io/provas.html',runScripts:'outside-only'}),w=dom.window,d=w.document,$=id=>d.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
const config={id:'exam-a',year:2027,turma:'1ª Série A',subject:'Geografia',period:'1',slot:'1',count:3,n:2,total:10,key:['A','B']};
const context={year:config.year,turma:config.turma,subject:config.subject,period:config.period,count:3};
let serverRows=['s1','s2','s3','s4','s5','s6','s7'].map((id,i)=>({s:{id,nome:'Estudante '+(i+1),turma:config.turma},draft:{}})),history={},revision=1,receipt=null,failHistory=false,failLaunch=false,failCounter=false,calls=[];
const block=n=>({'1':{count:3,ex:[{n,r:null},{n:null,r:null},{n:null,r:null}]}});
serverRows[2].draft=block(7);
serverRows[4].draft=block(0); // zero is a real grade
serverRows[5].draft={'1':{count:3,ex:[{n:null,r:null},{n:8,r:null},{n:null,r:null}]}}; // other column
serverRows[6].draft={'2':{count:3,ex:[{n:9,r:null},{n:null,r:null},{n:null,r:null}]}}; // other period
w.confirm=()=>true;w.UniversalCard={};w.EduQRSubjects={configure(){}};w.EduQRClasses={subject:()=>''};w.SchoolCalendar={date:()=> '2027-03-01'};
w.HTMLElement.prototype.scrollIntoView=function(){};
w.HTMLCanvasElement.prototype.getContext=()=>({putImageData(){},save(){},restore(){},beginPath(){},arc(){},stroke(){},fillText(){}});
w.ImageData=class {constructor(data,width,height){Object.assign(this,{data,width,height})}};
w.eval(['grade-rules.js','exam-transfer.js','exam-omr.js','exam-compact.js','exam-fixture.js'].map(read).join('\n')+'\nObject.assign(window,{transfer:ExamTransfer,ExamTransfer,ExamFixture,ExamOMR,ExamCompact,GradeRules});');
w.ExamCloud={saveExam:async(exam,results,rev)=>{calls.push('history');if(failHistory)throw Error('Histórico indisponível');assert.equal(rev,revision);history=clone(Object.fromEntries(results));return ++revision;},
 apply:async(packet,ctx,confirmed)=>{calls.push({packet:clone(packet),confirmed});assert.equal(confirmed,true);if(failLaunch)throw Error('Rede interrompida');const plan=w.transfer.plan(packet,ctx,clone(serverRows)),done=[];for(const x of plan)if(x.draft){serverRows.find(r=>r.s.id===x.id).draft=clone(x.draft);done.push(x.id)}const counted=done.length||plan.some(x=>x.status==='Nota já igual');if(counted&&!failCounter)receipt='saved';return {plan,done,rows:clone(serverRows),counterError:counted&&failCounter?'Falha no contador':null,counterRecorded:!!(counted&&!failCounter)};},
 load:async()=>clone(serverRows),restore:async()=>({config,results:clone(history),revision,notes_launched_at:receipt})};
const source=read('exam-demo.js'),boot=source.lastIndexOf('resetExamPeriod();\nkeyForm();');assert.ok(boot>0);
w.eval(source.slice(0,boot)+`
 window.test={
  setup(config,ctx,rows,rev){exam=config;fixtureContext=ctx;fixtureRows=rows;cards=new Map(rows.map(r=>[r.s.id,r.s.nome]));cloudMode=true;uiExamOwner='teacher';accountClasses=[config.turma];examRevision=rev;results=new Map();savedSignature=JSON.stringify([exam,[]]);report();renderFixture();},
  capture(id,answers){$('studentChoice').value=id;sourceStudent=id;const f=ExamCompact.geometry(exam.n);showRecognition({width:f.width,height:f.height,data:new Uint8ClampedArray(f.width*f.height*4)},answers.map((answer,i)=>({q:i+1,answer,values:[.8,.01,.01,.01,.01]})));},
  state(){return {results:[...results],pending:[...launchPending],answers:current?.answers?.slice()};},
  async restore(){drawModel=()=>node('canvas');await restoreEvaluation(exam.id);},
  async refresh(){await refreshCorrectionQueue();},
  hasGrade(id){return hasRecordedGrade(id);}
 };
})();`);
const ui=w.test,ids=()=>[...$('studentChoice').options].map(o=>o.value).filter(Boolean),sheet=id=>serverRows.find(r=>r.s.id===id).draft['1']?.ex[0].n,gradeCell=i=>$('fixtureBody').rows[i].cells[1].textContent;
(async()=>{try{
 ui.setup(config,context,clone(serverRows),revision);assert.equal($('correctedTable').hidden,true);assert.equal($('noResults').hidden,false);assert.deepEqual(ids(),['s1','s2','s4','s6','s7']);assert.equal($('correctionProgress').value,2);assert.equal(calls.length,0);
 ui.capture('s1',['?','B']);assert.equal($('markAdjustment').hidden,false);assert.equal($('confirmScore').disabled,true);$('markAnswer').value='A';$('markAnswer').onchange();assert.equal($('confirmScore').disabled,false);assert.equal($('markAdjustment').hidden,true);
 await $('confirmScore').onclick();assert.equal(sheet('s1'),10);assert.equal(gradeCell(0),'10,0');assert.equal(calls[0],'history');assert.equal(calls[1].packet.results.length,1);assert.deepEqual(ids(),['s2','s4','s6','s7']);assert.equal($('results').rows.length,1);assert.equal($('correctedTable').hidden,false);assert.equal($('results').querySelector('button').textContent,'Revisar');assert.equal($('retryLaunch').hidden,true);assert.equal(receipt,'saved');
 $('results').querySelector('button').click();$('editAnswers').querySelector('select').value='C';await $('confirmEdit').onclick();assert.equal(sheet('s1'),5);assert.equal(gradeCell(0),'5,0');assert.equal(calls.at(-1).packet.results[0].previous_grade,10);assert.equal($('editPanel').hidden,true);
 // Removing an automatically launched grade makes the student pending, without erasing the historical answers.
 const beforeDeletion=calls.length;serverRows[0].draft['1'].ex[0].n=null;await ui.refresh();assert.ok(ids().includes('s1'));assert.equal(gradeCell(0),'—');assert.equal($('results').rows.length,0);assert.equal($('retryLaunch').hidden,true);assert.equal(history.s1.grade,5);assert.equal(calls.length,beforeDeletion);
 ui.capture('s1',['A','B']);await $('confirmScore').onclick();assert.equal(sheet('s1'),10);assert.ok(!ids().includes('s1'));assert.equal(history.s1.grade,10);assert.equal($('results').rows.length,1);assert.equal(calls.at(-1).packet.results[0].previous_grade,undefined);
 // A note deleted while the screen was closed must remain blank after restoring the session.
 serverRows[0].draft['1'].ex[0].n=null;const beforeRestore=calls.length;await ui.restore();assert.ok(ids().includes('s1'));assert.equal($('retryLaunch').hidden,true);assert.equal($('results').rows.length,0);assert.equal(calls.length,beforeRestore);assert.equal(history.s1.grade,10);
 ui.capture('s1',['A','B']);await $('confirmScore').onclick();assert.equal(sheet('s1'),10);
 // A stale review must not resurrect a note deliberately cleared in the separate grade sheet.
 $('results').querySelector('button').click();$('editAnswers').querySelector('select').value='C';serverRows[0].draft['1'].ex[0].n=null;const beforeStaleReview=calls.length;await $('confirmEdit').onclick();assert.equal(sheet('s1'),null);assert.equal(calls.length,beforeStaleReview);assert.ok(ids().includes('s1'));assert.equal($('editPanel').hidden,true);
 ui.capture('s1',['A','B']);await $('confirmScore').onclick();assert.equal(sheet('s1'),10);

 ui.capture('s2',['A','B']);failHistory=true;await $('confirmScore').onclick();assert.equal(sheet('s2'),undefined);assert.ok(ids().includes('s2'));assert.equal($('confirmScore').disabled,false);failHistory=false;failLaunch=true;await $('confirmScore').onclick();assert.equal(sheet('s2'),undefined);assert.equal($('retryLaunch').hidden,false);assert.equal($('retryLaunch').disabled,false);assert.ok(ids().includes('s2'));assert.match($('status').textContent,/pendente/);
 failLaunch=false;await $('retryLaunch').onclick();assert.equal(sheet('s2'),10);assert.equal(gradeCell(1),'10,0');assert.equal($('retryLaunch').hidden,true);assert.equal(calls.at(-1).packet.results.length,1);
 const priorCalls=calls.length;ui.capture('s3',['A','B']);await $('confirmScore').onclick();assert.equal(sheet('s3'),7);assert.equal(calls.length,priorCalls);assert.equal(gradeCell(2),'7,0');$('discardPhoto').onclick();
 // An external grade entered after selecting the student must block confirmation before history changes.
 ui.capture('s6',['A','B']);serverRows[5].draft['1'].ex[0].n=6;await $('confirmScore').onclick();assert.equal(sheet('s6'),6);assert.equal(calls.length,priorCalls);assert.ok(!ids().includes('s6'));assert.match($('status').textContent,/já possui nota/);
 // Refresh upon returning from the separate grade sheet, including new zero grades and deleted manual grades.
 serverRows[6].draft['1']=block(0)['1'];await ui.refresh();assert.ok(!ids().includes('s7'));assert.equal(gradeCell(6),'0,0');serverRows[6].draft['1'].ex[0].n=null;await ui.refresh();assert.ok(ids().includes('s7'));
 ui.capture('s7',['A','B']);serverRows[6].draft['1'].ex[0].n=8;await ui.refresh();assert.ok(!ids().includes('s7'));assert.equal($('normalized').hidden,true);assert.equal(calls.length,priorCalls);
 failCounter=true;receipt=null;ui.capture('s4',['A','B']);await $('confirmScore').onclick();assert.equal(sheet('s4'),10);assert.equal($('retryLaunch').hidden,false);assert.match($('transferPreview').textContent,/contador pendente/);
 await ui.restore();assert.equal($('retryLaunch').hidden,false);assert.equal($('retryLaunch').disabled,false);assert.ok(ui.state().pending.includes('s4'));
 // A counter-retry must not silently recreate a deleted grade.
 failCounter=false;serverRows[3].draft['1'].ex[0].n=null;await $('retryLaunch').onclick();assert.equal(sheet('s4'),null);assert.ok(ids().includes('s4'));assert.ok(!ui.state().pending.includes('s4'));assert.equal($('results').rows.length,2);
 ui.capture('s4',['A','B']);await $('confirmScore').onclick();assert.equal(receipt,'saved');assert.equal($('retryLaunch').hidden,true);assert.equal($('results').rows.length,3);assert.equal(ids().length,0);assert.equal($('correctionProgress').value,7);assert.equal($('studentChoice').disabled,true);
 // Test the exact destination, not other columns or periods, for every type.
 const scoped=[{s:{id:'x',nome:'X',turma:config.turma},draft:{'1':{count:3,ex:[{n:4,r:0},{n:7,r:null},{n:null,r:null}]},'2':{count:3,ex:[{n:8,r:null},{n:null,r:null},{n:9,r:null}]} ,final:0}}];
 for(const [slot,period,expected] of [['1','1',true],['r1','1',true],['2','1',true],['r2','1',false],['3','1',false],['r3','1',false],['3','2',true],['2','2',false],['f','annual',true]]){ui.setup({...config,slot,period:period==='annual'?'1':period},{...context,period},clone(scoped),revision);assert.equal(ui.hasGrade('x'),expected,slot+' '+period);assert.deepEqual(ids(),expected?[]:['x']);}
 assert.equal($('reviewDetails'),null);assert.equal($('pendingNames'),null);assert.equal($('applyTransfer'),null);assert.ok($('fixtureBody'));
 console.log('PASS: simplified correction UI, doubtful-mark resolution, automatic draft launch and immediate sheet refresh, safe revision, blocked history failure, pending retry, preserved existing grade, receipt recovery, exact grade destination filtering, zero grades, external edits, deletion of automatic grades in-session and on restore, safe stale review/retry, and pending-only selector.');
}finally{dom.window.close()}})().catch(e=>{console.error(e);process.exitCode=1});
