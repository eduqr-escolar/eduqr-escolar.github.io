// Run with jsdom 26.1.0 via NODE_PATH or EDUQR_JSDOM.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom'),root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'exam-demo.js'),'utf8'),html=fs.readFileSync(path.join(root,'provas.html'),'utf8');
const dom=new JSDOM(html,{url:'https://eduqr-escolar.github.io/provas.html',runScripts:'outside-only'}),w=dom.window,d=w.document;
w.UniversalCard={};w.ExamFixture={};w.ExamCompact={draw(){throw Error('Answer editing must not draw or read a card');}};w.confirm=()=>true;
w.eval(fs.readFileSync(path.join(root,'exam-omr.js'),'utf8')+';window.ExamOMR=ExamOMR;');
let savedPayload,holdSave,releaseSave;
w.ExamCloud={saveKey:async(name,answers,previous)=>{savedPayload={name,answers:[...answers],previous};if(holdSave)await new Promise(resolve=>releaseSave=resolve);return {id:previous?.id||'key-a',name,answers:[...answers],revision:(previous?.revision||0)+1};}};
w.eval(source.slice(source.indexOf('const $='),source.indexOf('function examGradeCount'))+`
window.keyUi={keyForm,keyValues,lockSetup,restoreExamFields,keyAction,setKeyEditor,readLastKey,
 connect(){cloudMode=true;uiExamOwner='teacher-a';setupYear=2026;},
 loaded(){return loadedKey;}};`);
const ui=w.keyUi,$=id=>d.getElementById(id),answers=()=>Array.from(ui.keyValues());
const rows=()=>[...$('keys').querySelectorAll('.key-question')];
const pick=(index,letter)=>rows()[index].querySelector('input[type=radio][value='+letter+']').click();
const annul=index=>rows()[index].querySelector('.key-annul input');
(async()=>{try{
 w.localStorage.setItem('eduqr-v1','{"students":[{"id":"student-a"}],"records":{"r":8}}');const protectedData=w.localStorage.getItem('eduqr-v1');
 $('n').value='5';const original=['B','D','*','','A'];ui.keyForm(original);assert.deepEqual(original,['B','D','*','','A']);
 assert.equal($('keys').querySelectorAll('input[type=radio]').length,25);assert.equal($('keys').querySelectorAll('select').length,0);assert.deepEqual(answers(),original);assert.equal($('keyProgress').textContent,'4 de 5 questões definidas');
 for(const [i,row] of rows().entries()){assert.equal(row.querySelector('legend').textContent,'Questão '+(i+1));assert.deepEqual([...row.querySelectorAll('.key-choice input')].map(x=>x.value),[...'ABCDE']);}
 pick(0,'E');assert.equal(rows()[0].querySelectorAll('input[type=radio]:checked').length,1);assert.equal(rows()[0].querySelector('input[value=B]').checked,false);
 annul(0).click();assert.equal(answers()[0],'*');assert.ok([...rows()[0].querySelectorAll('input[type=radio]')].every(x=>x.disabled));annul(0).click();assert.equal(answers()[0],'E');
 annul(2).click();assert.equal(answers()[2],'');pick(2,'C');pick(3,'B');assert.deepEqual(answers(),['E','D','C','B','A']);assert.equal($('keyProgress').textContent,'5 de 5 questões definidas');
 annul(1).click();const before=answers();ui.lockSetup(true);ui.keyForm(before);assert.ok([...$('keys').querySelectorAll('input')].every(x=>x.matches(':disabled')));pick(0,'A');annul(1).click();assert.deepEqual(answers(),before);ui.lockSetup(false);assert.ok([...rows()[1].querySelectorAll('input[type=radio]')].every(x=>x.disabled));assert.equal(annul(1).disabled,false);annul(1).click();assert.equal(answers()[1],'');pick(1,'D');
 $('n').value='7';ui.keyForm();assert.deepEqual(answers(),['E','D','C','B','A','','']);$('n').value='3';ui.keyForm();assert.deepEqual(answers(),['E','D','C']);
 $('n').value='0';assert.throws(()=>ui.keyForm());assert.deepEqual(answers(),['E','D','C']);$('n').value='50';ui.keyForm();assert.equal(answers().length,50);assert.deepEqual(answers().slice(0,3),['E','D','C']);
 ui.connect();const stored={id:'old-key',name:'Gabarito anterior',answers:['A','B','*','D','E'],revision:4};ui.setKeyEditor(stored);assert.equal($('n').value,'5');assert.deepEqual(answers(),stored.answers);assert.equal(annul(2).checked,true);assert.equal($('keyProgress').textContent,'5 de 5 questões definidas');
 pick(0,'C');assert.deepEqual(stored.answers,['A','B','*','D','E']);assert.deepEqual(JSON.parse(w.localStorage.getItem('eduqr-last-key:teacher-a')),['C','B','*','D','E']);assert.deepEqual(JSON.parse(w.sessionStorage.getItem('eduqr-provas-ui:teacher-a')).key,['C','B','*','D','E']);
 holdSave=true;const pending=ui.keyAction('save');assert.ok([...$('keys').querySelectorAll('input')].every(x=>x.matches(':disabled')));pick(1,'E');assert.equal(answers()[1],'B');releaseSave();await pending;holdSave=false;
 assert.deepEqual(savedPayload.answers,['C','B','*','D','E']);assert.equal(savedPayload.previous,stored);assert.equal(ui.loaded().revision,5);assert.deepEqual(answers(),savedPayload.answers);assert.equal($('keyLibraryStatus').textContent,'Gabarito salvo.');assert.equal(annul(2).disabled,false);assert.ok([...rows()[2].querySelectorAll('input[type=radio]')].every(x=>x.disabled));
 const grade=w.ExamOMR.score(ui.keyValues(),['C','B','','D','E'],10);assert.equal(grade.grade,10);
 $('keyNew').click();assert.ok(answers().every(x=>x===''));assert.equal(d.activeElement,$('keys').querySelector('input[type=radio]'));assert.equal($('keyProgress').textContent,'0 de 5 questões definidas');
 $('keyName').value='Incompleto';savedPayload=null;await ui.keyAction('save');assert.equal(savedPayload,null);assert.match($('keyLibraryStatus').textContent,/todas as questões/);
 assert.equal(w.localStorage.getItem('eduqr-v1'),protectedData);
 assert.match(source,/keyForm\(e\.key\)/);assert.match(source,/keyForm\(Array\.from\(\{length:10\}/);assert.doesNotMatch(source,/\$\('keys'\)\.querySelectorAll\('select'\)/);
 assert.match(html,/exam-key-choices\.css\?v=147/);assert.match(html,/exam-demo\.js\?v=146/);
 const css=fs.readFileSync(path.join(root,'exam-key-choices.css'),'utf8'),style=d.createElement('style');style.textContent=css;d.head.append(style);assert.equal(style.sheet.cssRules.length,1);assert.equal(style.sheet.cssRules[0].conditionText,'screen');assert.match(css,/data-eduqr-theme="dark"/);assert.doesNotMatch(css,/\b(canvas|video)\b/);
 console.log('PASS: A–E exclusivity, accessible groups, annul/restore, counts, 1–50 resizing, locked saves, saved/legacy keys, persistence, unchanged scoring, incomplete-key refusal, dark/print scope and protected records.');
}finally{dom.window.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
