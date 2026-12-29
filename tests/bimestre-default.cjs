// NODE_PATH pointing to jsdom 26.1.0: node tests/bimestre-default.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),AF=require('../activity-filters.js');
const html=read('index.html'),take=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
{
 const dom=new JSDOM('',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
 w.EduQRActivityFilters=AF;w.SchoolCalendar={period(){throw Error('Default must not follow the calendar');}};
 w.sessionStorage.setItem('eduqr-ui:teacher',JSON.stringify({filterBim:'4',lessonPeriod:'all',activityListPeriod:'4',panelFilters:{turma:'1A',subject:'Sociologia',period:'4'},selected:'old'}));
 w.eval(`var user={id:'teacher'},uiOwner=null,uiPrefs={},uiPages=['Painel','Turmas','Atividades','Configurações'],page='',selected='',filterTurma='',filterBim='',filterSubject='',panelFilters={},studentFilter='',studentSearch='',turmas=['1A'],db={activities:[{id:'old',turma:'1A',disciplina:'Sociologia',bimestre:'4'}]};`+take(html,'function uiRestore(){','function uiFields(){'));
 const before=JSON.stringify(w.db);w.uiRestore();assert.equal(w.filterBim,'1');assert.equal(w.panelFilters.period,'1');assert.equal(w.uiPrefs.lessonPeriod,'1');assert.equal(w.uiPrefs.activityListPeriod,'1');assert.equal(w.uiPrefs.rb,'1');assert.equal(w.selected,'');assert.equal(JSON.stringify(w.db),before);
 w.sessionStorage.setItem('eduqr-ui:teacher',JSON.stringify({...w.uiPrefs,lessonPeriod:'all',activityListPeriod:'3',filterBim:'2',panelFilters:{period:'2'}}));w.uiOwner=null;w.uiRestore();assert.equal(w.uiPrefs.lessonPeriod,'all');assert.equal(w.uiPrefs.activityListPeriod,'3');assert.equal(w.filterBim,'2');dom.window.close();
}
{
 const dom=new JSDOM('<div id="status"></div><select id="class"><option value="1A">1A</option></select><select id="subject"><option>Sociologia</option></select><select id="period"><option value="1">1</option><option value="4">4</option><option value="annual">Anual</option></select>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
 w.GradeRules={};w.SchoolCalendar={date:()=> '2026-12-29',period(){throw Error('Calendar default forbidden');}};
 const code=read('grades.js');w.eval(code.slice(0,code.indexOf('let classes=[]'))+'window.gradeDefault={restoreUI,remember,setUser(v){user={id:v};}};})();');
 const p=w.document.getElementById('period');assert.equal(p.value,'1');w.gradeDefault.setUser('teacher');
 w.sessionStorage.setItem('eduqr-notas-ui:teacher',JSON.stringify({fields:{class:'1A',subject:'Sociologia',year:'2026',period:'4'},loaded:true}));assert.equal(w.gradeDefault.restoreUI(),false);assert.equal(p.value,'1');
 p.value='4';w.gradeDefault.remember();p.value='1';w.gradeDefault.restoreUI();assert.equal(p.value,'4');dom.window.close();
}
{
 const dom=new JSDOM(read('provas.html'),{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
 w.SchoolCalendar={date:()=> '2026-12-29',period(){throw Error('Calendar default forbidden');}};
 const code=read('exam-demo.js');w.eval(`var $=id=>document.getElementById(id),setupYear,uiExamFields=['class','subject','n','total','period','slot'];function readLastKey(){return [];}function keyForm(){}function storeLastKey(){}function validLastKey(){return false;}`+take(code,'function resetExamPeriod(', 'function keyValues(')+take(code,'function restoreExamFields(', "$('keys').addEventListener"));
 const p=w.document.getElementById('period');w.resetExamPeriod();assert.equal(p.value,'1');w.restoreExamFields({fields:{period:'4'},year:2026});assert.equal(p.value,'1');w.restoreExamFields({id:'saved-exam',fields:{period:'4'},year:2026});assert.equal(p.value,'4');w.resetExamPeriod('2027-01-01');assert.equal(p.value,'1');assert.equal(w.setupYear,2027);w.restoreExamFields({bimestreDefault:1,fields:{period:'3'},year:2027});assert.equal(p.value,'3');dom.window.close();
}
for(const [file,id] of [['notas.html','period'],['provas.html','period'],['estudante.html','bim'],['beta3-demonstracao.html','period']]){const dom=new JSDOM(read(file));assert.equal(dom.window.document.getElementById(id).value,'1',file);dom.window.close();}
assert.match(take(html,'function activityForm(', 'function normalizeActivityFilters('),/a\?\.bimestre\?\?'1'/);assert.match(read('activities-view.js'),/validPeriod\(saved\)\?saved:'1'/);assert.match(read('lessons-view.js'),/category:'Aula',period:'1',date:day/);
const c=vm.createContext({});vm.runInContext(read('school-calendar.js')+';this.calendar=SchoolCalendar;',c);assert.equal(c.calendar.period('2026-12-15'),'4');assert.equal(c.calendar.period('2027-07-01'),'2');
console.log('PASS: first-bimestre defaults across app, one-time UI preference update, manual choices retained, saved activity/exam periods preserved, grade defaults, student/demo selects and unchanged academic calendar.');
