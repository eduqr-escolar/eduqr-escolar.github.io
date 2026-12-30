const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('notas.html');
const block=n=>({count:3,ex:[{n,r:null},{n,r:null},{n,r:null}]});
const saved={student_id:'s1',draft:{1:block(4),2:block(5),3:block(4),4:block(5),final:8},published:null,revision:1};
const initial=JSON.stringify(saved);
const owner='teacher';
async function setup(snapshot){
 const dom=new JSDOM(html,{url:'https://eduqr-escolar.github.io/notas.html',runScripts:'outside-only'}),w=dom.window,d=w.document,$=id=>d.getElementById(id);
 let reads=0,writes=0,confirms=0,allowDiscard=false,scrolled=false;
 const request={select(){return this},eq(){return this},in(){reads++;return Promise.resolve({data:[JSON.parse(initial)]})},insert(){writes++;throw Error('Unexpected write')},update(){writes++;throw Error('Unexpected write')}};
 w.EDUQR_CONFIG={url:'https://example.invalid',key:'fake'};w.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:owner}}}),onAuthStateChange(){}},from(table){assert.equal(table,'eduqr_grades');return request}})};
 w.SchoolCalendar={date:()=> '2027-02-01'};
 w.EduQRClasses={stateCloud:async()=>({}),list:()=>['1A'],selectSubject(select){select.replaceChildren(new w.Option('Sociologia','Sociologia'))},subject:()=> 'Sociologia'};
 w.EduQRSchool={students:()=>[{id:'s1',turma:'1A',nome:'Estudante de teste'}]};
 w.EduQRSubjects={configure(select){select.replaceChildren(new w.Option('Sociologia','Sociologia'))}};
 w.confirm=()=>{confirms++;return allowDiscard};w.HTMLElement.prototype.scrollIntoView=()=>{scrolled=true};
 if(snapshot)w.sessionStorage.setItem('eduqr-notas-ui:'+owner,JSON.stringify(snapshot));
 w.eval(read('grade-rules.js')+'\n'+read('grade-report.js')+'\n'+read('grades.js'));
 const wait=()=>new Promise(resolve=>w.setTimeout(resolve,0));await wait();
 assert.equal($('controls').hidden,false);
 return {dom,w,$,wait,d,readCount:()=>reads,writeCount:()=>writes,confirmCount:()=>confirms,allowDiscard:()=>{allowDiscard=true},scrolled:()=>scrolled};
}
(async()=>{
 const t=await setup();const {$,d,w,wait}=t;
 const clickPeriod=n=>d.querySelector(`[data-grade-period="${n}"]`).click();
 const state=(period,annual)=>{
  assert.equal($('period').value,period);
  assert.equal($('gradeTabBim').getAttribute('aria-pressed'),String(!annual));
  assert.equal($('gradeTabAnnual').getAttribute('aria-pressed'),String(annual));
  assert.equal($('gradeBimPanel').hidden,annual);assert.equal($('loadReport').hidden,!annual);
  for(const button of d.querySelectorAll('[data-grade-period]'))assert.equal(button.getAttribute('aria-pressed'),String(!annual&&button.dataset.gradePeriod===period));
 };
 state('1',false);$('class').value='1A';$('class').dispatchEvent(new w.Event('change'));
 for(const period of ['1','2','3','4']){
  clickPeriod(period);state(period,false);$('load').click();assert.equal($('gradeTabAnnual').disabled,true);assert.equal(d.querySelector('[data-grade-period]').disabled,true);await wait();
  assert.match($('heading').textContent,new RegExp(`${period}º bimestre`));assert.equal($('reportSheet').hidden,true);assert.equal($('body').querySelector('input').value,Number(saved.draft[period].ex[0].n).toFixed(1));
 }
 // Restore last selected bim when leaving annual; confirm prompt protects unsaved changes.
 const input=$('body').querySelector('input');input.value='9';input.dispatchEvent(new w.Event('input'));
 $('gradeTabAnnual').click();state('4',false);assert.equal(t.confirmCount(),1);assert.equal($('sheet').hidden,false);assert.equal(input.value,'9');
 t.allowDiscard();$('gradeTabAnnual').click();state('annual',true);assert.equal($('sheet').hidden,true);assert.equal($('reportSheet').hidden,true);assert.equal($('class').value,'1A');
 $('loadReport').click();await wait();assert.equal($('sheet').hidden,false);assert.equal($('reportSheet').hidden,false);assert.match($('heading').textContent,/Anual/);assert.equal($('body').querySelector('input').value,'8.0');assert.equal(t.scrolled(),true);
 $('gradeTabBim').click();state('4',false);assert.equal($('sheet').hidden,true);assert.equal($('reportSheet').hidden,true);$('load').click();await wait();assert.equal($('body').querySelector('input').value,'5.0');assert.equal(t.writeCount(),0);assert.equal(JSON.stringify(saved),initial);t.dom.window.close();
 // Existing session preferences can open an annual sheet directly on reload.
 const restored=await setup({fields:{class:'1A',subject:'Sociologia',period:'annual',year:'2027'},loaded:true,bimestreDefault:1});
 assert.equal(restored.$('gradeTabAnnual').getAttribute('aria-pressed'),'true');assert.equal(restored.$('gradeBimPanel').hidden,true);assert.equal(restored.$('reportSheet').hidden,false);assert.equal(restored.writeCount(),0);restored.dom.window.close();
 assert.match(html,/\.grade-tabs\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(html,/\.grade-period-buttons\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(html,/@media screen and \(max-width:700px\)\{\s*\.grade-period-buttons\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 console.log('PASS: all four bimestres, annual/report, draft cancellation, last bimestre, busy lock, saved session, responsive CSS and no database writes.');
})().catch(e=>{console.error(e);process.exitCode=1});
