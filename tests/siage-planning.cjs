// Run: node tests/siage-planning.cjs (jsdom 26.1.0, or EDUQR_JSDOM).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('let siageYearSelection='),html.indexOf('function panelView()'));
const dom=new JSDOM('<div id="view"></div>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'});
const w=dom.window,$=id=>w.document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
w.eval(fs.readFileSync(path.join(__dirname,'../siage-drafts.js'),'utf8'));
const alerts=[];w.alert=s=>alerts.push(s);w.confirm=()=>true;
w.eval(`let user={id:'teacher-a'};const turmas=['1ª A'];const $=id=>document.getElementById(id);const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');const EduQRSubjects={list:['Sociologia','Geografia']};function siagePlaceholder(){$('view').innerHTML='<section><h2 id="siageTitle">SIAGE</h2><div id="siageMenu"></div><div id="siageDetail"></div></section>';}`+source+'\nwindow.siageTestEval=source=>eval(source);');
const run=s=>w.siageTestEval(s);
const seed={'1:1':'Conteúdo original de 2027'};
w.localStorage.setItem('eduqr-siage-2027:teacher-a',JSON.stringify({plan:seed,schedule:[]}));
const backup=(year,owner='teacher-a',plan={'1:2':'Recuperado'})=>({files:[{text:async()=>JSON.stringify({version:1,year,owner,data:{plan}})}],value:'file'});
(async()=>{
 assert.equal(run('siageYear()'),2027);
 assert.equal(run('siageLocal().plan["1:1"]'),seed['1:1']);
 run('siagePlaceholder();siagePreview("plan")');
 assert.equal($('siagePlanYear').value,'2027');
 await w.siageRestoreDraft(backup(2027,'teacher-a',{'1:1':'Não substituir'}));
 assert.equal(run('siageLocal().plan["1:1"]'),seed['1:1']);assert.equal(alerts.length,0);
 $('siagePlanYear').value='2026';run('siagePlanYearChange($("siagePlanYear"))');
 assert.equal($('siageLesson1').value,'');
 $('siageLesson1').value='Conteúdo de 2026';run('siagePlanSave()');
 assert.equal(run('siageLocal(2027).plan["1:1"]'),seed['1:1']);
 assert.equal(run('siageLocal(2026).plan["1:1"]'),'Conteúdo de 2026');
 $('siageLesson1').value='Ainda não salvo';w.confirm=()=>false;
 $('siagePlanYear').value='2027';run('siagePlanYearChange($("siagePlanYear"))');
 assert.equal(run('siageYear()'),2026);assert.equal($('siageLesson1').value,'Ainda não salvo');
 $('siagePlanYear').value='1999';run('siagePlanYearChange($("siagePlanYear"))');
 assert.equal($('siagePlanYear').value,'2026');
 await w.siageRestoreDraft(backup(2027));assert.match(alerts.pop(),/ano letivo/);
 await w.siageRestoreDraft(backup(2026));assert.equal(run('siageLocal().plan["1:2"]'),'Recuperado');
 await w.siageRestoreDraft(backup(2026,'teacher-b'));assert.match(alerts.pop(),/perfil/);
 // A delayed file read must not write to a different teacher or year.
 let resolve;const delayed={files:[{text:()=>new Promise(r=>resolve=r)}],value:'file'};
 const pending=w.siageRestoreDraft(delayed);run('user={id:"teacher-b"}');resolve(JSON.stringify({version:1,year:2026,owner:'teacher-a',data:{plan:{'1:3':'A'}}}));await pending;
 assert.match(alerts.pop(),/perfil ou ano mudou/);assert.equal(run('siageYear()'),2027);assert.equal(w.localStorage.getItem('eduqr-siage-2026:teacher-b'),null);
 run('user={id:"teacher-a"};siagePlaceholder()');
 const now=Date.now(),result={ok:true,year:2026,from:'2026-12-14',to:'2026-12-21',checkedAt:now,expiresAt:now+600000,classes:[
  {ref:'c1',label:'1ª Série A',subject:'Sociologia',school:'Escola',weekly:2,schedule:[{weekday:1,time:'1'},{weekday:2,time:'2'}],lessons:{complete:true,records:0},attendance:{complete:true,records:5},calendar:true},
  {ref:'c2',label:'2ª Série A',subject:'Geografia',school:'<img src=x onerror=alert(1)>',weekly:2,schedule:[],lessons:{complete:false,records:3},attendance:{complete:false,records:0},calendar:false}
 ],rows:[{ref:'c1',date:'2026-12-14',time:'1',period:4,lesson:'pending',attendance:'pending',calendarKind:'regular'}],summary:{classesScheduled:1,lessonPending:1,attendancePending:1,unverified:0,excluded:0}};
 w.chrome={runtime:{sendMessage:(_id,_msg,cb)=>cb(result)}};
 $('siageLiveCode').value='a'.repeat(32)+':'+ 'b'.repeat(24);
 [...w.document.querySelectorAll('button')].find(b=>b.textContent==='Conectar').click();await tick();
 assert.equal($('siageTitle').textContent,'SIAGE · 2026');assert.equal(run('siageYear()'),2026);
 assert.match($('siageLiveSummary').textContent,/1 turma\(s\) com consulta incompleta/);
 assert.equal($('siageCoverage').querySelectorAll('tbody tr').length,2);
 assert.match($('siageCoverage').textContent,/Completa · 0 registro\(s\)/);
 assert.match($('siageCoverage').textContent,/Incompleta · 3 registro\(s\)/);
 assert.equal($('siageCoverage').querySelector('img'),null);
 run('siagePreview("lessons")');[...$('siageDetail').querySelectorAll('button')].find(b=>b.textContent==='Preparar rascunho de aula').click();
 assert.match($('siageDetail').textContent,/Conteúdo do planejamento 2026/);
 assert.match($('siageDetail').textContent,/Conteúdo de 2026/);
 assert.ok(!$('siageDetail').textContent.includes('Conteúdo original de 2027'));
 // The live tab mounts the batch editor using the connected year's planning.
 const batchSelect=[...$('siageDetail').querySelectorAll('button')].find(b=>b.textContent==='Selecionar até 50 aulas');batchSelect.click();
 const prepare=[...$('siageDetail').querySelectorAll('button')].find(b=>b.textContent==='Preparar selecionadas (1)');
 assert.ok(prepare&&!prepare.disabled);prepare.click();
 assert.equal($('siageDetail').querySelectorAll('.siage-batch-drafts fieldset').length,1);
 assert.match($('siageDetail').querySelector('.siage-batch-drafts').textContent,/Conteúdo do planejamento 2026/);
 assert.ok(!$('siageDetail').querySelector('.siage-batch-drafts').textContent.includes('Conteúdo original de 2027'));
 assert.equal(w.localStorage.getItem('eduqr-siage-2027:teacher-a'),JSON.stringify({plan:seed,schedule:[]}));
 console.log('PASS: year-specific planning, legacy 2027 data, teacher isolation, unsaved edits, backup year/profile checks, delayed restore, coverage, 2026 lesson drafts and multi-lesson toolbar.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>dom.window.close());
