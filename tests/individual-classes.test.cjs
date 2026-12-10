const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),R=require('../classes.js');
const empty=()=>({students:[],activities:[],records:{}});
test('new teacher starts with no classes',()=>assert.deepEqual(R.list(empty(),'teacher'),[]));
test('admin retains 14 predefined classes',()=>assert.equal(R.list(empty(),R.admin).length,14));
test('class creation does not mutate existing state',()=>{const s=empty(),n=R.add(s,'teacher','  8º   Ano A  ');assert.equal(s.classes,undefined);assert.deepEqual(R.list(n,'teacher'),['8º Ano A'])});
test('separate accounts can use same class name independently',()=>{const a=R.add(empty(),'a','Turma A'),b=empty();assert.deepEqual(R.list(b,'b'),[]);assert.deepEqual(R.list(a,'a'),['Turma A'])});
test('duplicates rejected ignoring case',()=>assert.throws(()=>R.add(R.add(empty(),'teacher','Turma A'),'teacher','turma a')));
test('reserved names rejected',()=>{for(const n of ['Todas','Selecione','<script>',''])assert.throws(()=>R.add(empty(),'teacher',n))});
test('existing roster and activities preserved',()=>assert.deepEqual(R.list({...empty(),students:[{turma:'1ª Série A'}],activities:[{turma:'2ª Série B'}]},'teacher'),['1ª Série A','2ª Série B']));
test('trash classes retained',()=>assert.deepEqual(R.list({...empty(),trash:{x:{item:{turma:'Turma Antiga'}}}},'teacher'),['Turma Antiga']));
const L=require('../lessons.js');const ctx=vm.createContext({EduQRClasses:R,EduQRLessons:L});vm.runInContext(fs.readFileSync('merge.js','utf8')+'\n'+fs.readFileSync('validate.js','utf8'),ctx);
test('concurrent independent class creations merged',()=>{const a=empty(),b=R.add(a,'teacher','A'),c=R.add(a,'teacher','B');const m=ctx.mergeState(a,b,c);assert.equal(m.conflicts.length,0);assert.equal(JSON.stringify(m.value.classes),'["A","B"]')});
test('backup accepts custom classes and rejects reserved ones',()=>{assert.equal(ctx.validateBackup({...empty(),classes:['Turma X']},[]),true);assert.equal(ctx.validateBackup({...empty(),classes:['Todas']},[]),false)});
test('custom class with valid student accepted in backup',()=>assert.equal(ctx.validateBackup({...empty(),classes:['Turma X'],students:[{id:'x',nome:'Teste',matricula:'',turma:'Turma X'}]},[]),true));
test('main inline scripts parse',()=>{for(const path of ['index.html','notas.html','provas.html']){const html=fs.readFileSync(path,'utf8');for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new vm.Script(m[1],{filename:path})}});
test('all changed JS files parse',()=>{for(const p of ['classes.js','nav-icons.js','merge.js','validate.js','cloud.js','grades.js','exam-cloud.js','exam-demo.js','sw.js'])new vm.Script(fs.readFileSync(p,'utf8'),{filename:p})});

test('new class saves linked subject',()=>{const a=R.add(empty(),'teacher','Turma X','Geografia');assert.equal(R.subject(a,'teacher','Turma X'),'Geografia');assert.equal(R.subject(a,'teacher','Turma Y'),'')});
test('admin always uses Sociology',()=>assert.equal(R.subject(R.add(empty(),R.admin,'Turma X','Geografia'),R.admin,'Turma X'),'Sociologia'));
test('legacy class can be linked without changing activity records',()=>{const a={...empty(),activities:[{turma:'Turma X',disciplina:'História'}]};const b=R.bind(a,'teacher','Turma X','Geografia');assert.equal(b.activities[0].disciplina,'História');assert.equal(R.subject(b,'teacher','Turma X'),'Geografia');assert.ok(b.classes.includes('Turma X'))});
test('linked subject cannot be silently changed',()=>assert.throws(()=>R.bind(R.add(empty(),'teacher','A','Geografia'),'teacher','A','História')));
test('empty class deletion removes its subject too',()=>{const a=R.add(empty(),'teacher','A','Geografia');const b=R.remove(a,'teacher','A');assert.deepEqual(R.list(b,'teacher'),[]);assert.equal(R.subject(b,'teacher','A'),'');assert.equal(R.subject(a,'teacher','A'),'Geografia')});
test('class with students cannot be removed',()=>assert.throws(()=>R.remove({...R.add(empty(),'teacher','A'),students:[{turma:'A'}]},'teacher','A')));
test('class with activities or trash cannot be removed',()=>{const a=R.add(empty(),'teacher','A');assert.throws(()=>R.remove({...a,activities:[{turma:'A'}]},'teacher','A'));assert.throws(()=>R.remove({...a,trash:{x:{item:{turma:'A'}}}},'teacher','A'))});
test('administrator removal requires the online atomic operation',()=>assert.throws(()=>R.remove(empty(),R.admin,R.legacy[0]),/online/));
test('deletion survives concurrent unrelated creation',()=>{const a=R.add(empty(),'teacher','A','Geografia'),b=R.remove(a,'teacher','A'),c=R.add(a,'teacher','B','História');const m=ctx.mergeState(a,b,c);assert.equal(m.conflicts.length,0);assert.equal(JSON.stringify(m.value.classes),'["B"]');assert.equal(R.subject(m.value,'teacher','A'),'');assert.equal(R.subject(m.value,'teacher','B'),'História')});
test('deletion conflicts with concurrent student addition',()=>{const a=R.add(empty(),'teacher','A','Geografia'),b=R.remove(a,'teacher','A'),c={...a,students:[{id:'x',turma:'A'}]};assert.ok(ctx.mergeState(a,b,c).conflicts.length)});
test('different simultaneous subject bindings conflict',()=>{const a=R.add(empty(),'teacher','A');assert.ok(ctx.mergeState(a,R.bind(a,'teacher','A','Geografia'),R.bind(a,'teacher','A','História')).conflicts.length)});
test('backup retains valid subject binding and rejects orphan binding',()=>{const a=R.add(empty(),'teacher','A','Geografia');assert.equal(ctx.validateBackup(a,[]),true);assert.equal(ctx.validateBackup({...a,classes:[]},[]),false)});

test('admin original classes do not reappear after registry initialized',()=>{const a={...empty(),classRegistryInitialized:true,classes:['1ª Série A']};assert.deepEqual(R.list(a,R.admin),['1ª Série A']);assert.ok(!R.list(a,R.admin).includes('Prova Final'))});
test('admin can recreate a previously deleted original name',()=>{const a={...empty(),classRegistryInitialized:true,classes:[]};const b=R.add(a,R.admin,'1ª Série A','Sociologia');assert.deepEqual(R.list(b,R.admin),['1ª Série A']);assert.equal(R.subject(b,R.admin,'1ª Série A'),'Sociologia')});
test('empty initialized administrator registry stays empty',()=>assert.deepEqual(R.list({...empty(),classRegistryInitialized:true,classes:[]},R.admin),[]));
test('admin deletion merges without restoring legacy names',()=>{const a=empty(),b={...a,classes:[...R.legacy,'Turma X']},c={...a,classRegistryInitialized:true,classes:R.legacy.filter(n=>n!=='1ª Série A')};const m=ctx.mergeState(a,b,c,R.admin);assert.equal(m.conflicts.length,0);assert.equal(m.value.classRegistryInitialized,true);assert.ok(!R.list(m.value,R.admin).includes('1ª Série A'));assert.ok(R.list(m.value,R.admin).includes('Turma X'))});
test('admin deletion conflicts with concurrent added student in the deleted class',()=>{const a=empty(),b={...a,classes:R.legacy,students:[{id:'x',turma:'1ª Série A'}]},c={...a,classRegistryInitialized:true,classes:R.legacy.filter(n=>n!=='1ª Série A')};assert.ok(ctx.mergeState(a,b,c,R.admin).conflicts.length)});
test('backup validates explicit registry flag',()=>{assert.equal(ctx.validateBackup({...empty(),classRegistryInitialized:true,classes:[]},[]),true);assert.equal(ctx.validateBackup({...empty(),classRegistryInitialized:'yes'},[]),false)});

const AF=require('../activity-filters.js');
const sample=[{id:'a',turma:'1A',disciplina:'Sociologia',bimestre:'1',titulo:'A',data:'2026-01-01'},{id:'b',turma:'1A',disciplina:'Sociologia',bimestre:'2',titulo:'B',data:'2026-05-01'},{id:'c',turma:'2A',disciplina:'Sociologia',bimestre:'1',titulo:'C',data:'2026-02-01'},{id:'d',turma:'1A',disciplina:'Geografia',bimestre:'1',titulo:'D',data:'2026-02-01'}];
test('activity list stays empty without all three filters',()=>{for(const f of [{},{turma:'1A'},{turma:'1A',subject:'Sociologia'},{turma:'1A',subject:'Sociologia',period:'Todos'}])assert.deepEqual(AF.rows(sample,f),[])});
test('activities restricted to exact class subject and term',()=>assert.deepEqual(AF.rows(sample,{turma:'1A',subject:'Sociologia',period:'1'}).map(x=>x.id),['a']));
test('changing term excludes previous selection',()=>assert.equal(AF.selected(sample,{turma:'1A',subject:'Sociologia',period:'2'},'a'),''));
test('switching class excludes previous selection',()=>assert.equal(AF.selected(sample,{turma:'2A',subject:'Sociologia',period:'1'},'a'),''));
test('linked discipline and current term default automatically',()=>assert.deepEqual(AF.normalize(sample,['1A','2A'],{turma:'1A'},()=> 'Sociologia','4'),{turma:'1A',subject:'Sociologia',period:'4'}));
test('saved valid filters and selection are retained',()=>{const f=AF.normalize(sample,['1A'],AF.fromActivity(sample[0]),()=> 'Sociologia','4');assert.equal(AF.selected(sample,f,'a'),'a');assert.equal(f.period,'1')});
test('deleted class resets selection',()=>{const f=AF.normalize(sample,[],AF.fromActivity(sample[0]),()=> 'Sociologia','4');assert.equal(f.turma,'');assert.equal(AF.selected(sample,f,'a'),'')});
test('historical discipline remains accessible',()=>{const f=AF.normalize(sample,['1A'],AF.fromActivity(sample[3]),()=> 'Sociologia','4');assert.equal(AF.selected(sample,f,'d'),'d')});
test('activity helper syntax',()=>new vm.Script(fs.readFileSync('activity-filters.js','utf8')));

const cameraSource=fs.readFileSync('index.html','utf8').split('function centerCameraPreview(')[1].split('async function startScan(')[0];
function cameraHarness(mobile=true,readyState=1){
 const queue=[],scrolls=[],listeners={};const instance={};
 const reader={isConnected:true,querySelector:()=>({readyState,addEventListener:(n,fn)=>listeners[n]=fn}),scrollIntoView:o=>scrolls.push(o)};
 const c=vm.createContext({window:{matchMedia:()=>({matches:mobile})},requestAnimationFrame:fn=>queue.push(fn),$:()=>reader,page:'Painel',selected:'a',scanGeneration:3,scanner:instance,panelChanging:false});
 vm.runInContext('function centerCameraPreview('+cameraSource,c);
 return {c,reader,instance,scrolls,listeners,flush:()=>{while(queue.length)queue.shift()()}};
}
test('mobile preview centers after layout',()=>{const h=cameraHarness();h.c.centerCameraPreview(3,'a',h.instance);assert.equal(h.scrolls.length,0);h.flush();assert.equal(h.scrolls.length,1);assert.equal(h.scrolls[0].block,'center')});
test('desktop preview does not scroll automatically',()=>{const h=cameraHarness(false);h.c.centerCameraPreview(3,'a',h.instance);h.flush();assert.equal(h.scrolls.length,0)});
test('closed or changed camera does not move page',()=>{const h=cameraHarness();h.c.centerCameraPreview(3,'a',h.instance);h.c.scanGeneration++;h.flush();assert.equal(h.scrolls.length,0)});
test('late video metadata recenters only while same scan is active',()=>{const h=cameraHarness(true,0);h.c.centerCameraPreview(3,'a',h.instance);h.flush();assert.equal(h.scrolls.length,1);h.listeners.loadedmetadata();h.flush();assert.equal(h.scrolls.length,2);h.c.selected='b';h.listeners.loadedmetadata();h.flush();assert.equal(h.scrolls.length,2)});

test('admin class reference detects students activities and trash',()=>{for(const state of [{...empty(),students:[{turma:'A'}]},{...empty(),activities:[{turma:'A'}]},{...empty(),trash:{x:{item:{turma:'A'}}}}])assert.equal(R.referenced(state,'A'),true);assert.equal(R.referenced(empty(),'A'),false)});
test('administrative class deletion no longer cascades into school tables',()=>{const sql=fs.readFileSync('sql/admin-delete-class.sql','utf8');assert.doesNotMatch(sql,/delete\s+from\s+public\.eduqr_(grades|exams|portal_access)/i);assert.match(sql,/Turma possui registros vinculados/);assert.match(sql,/exists\(select 1 from public\.eduqr_exams/);assert.match(sql,/names-p_name/)});
test('shared interface blocks local records before confirmation',()=>{const html=fs.readFileSync('index.html','utf8'),fn=html.split('async function deleteClass(name)')[1].split('function activitySubject(')[0];assert.ok(fn.indexOf('EduQRClasses.referenced(db,name)')<fn.indexOf('confirm('));assert.match(fn,/Nenhum registro escolar foi removido/)});

test('shared deletion uses the authenticated owner and RLS',()=>{const sql=fs.readFileSync('sql/delete-own-class.sql','utf8');assert.match(sql,/security invoker/i);assert.match(sql,/u uuid:=auth.uid\(\)/);assert.match(sql,/where owner=u for update/);assert.match(sql,/where owner=u and revision=rev/);assert.doesNotMatch(sql,/delete\s+from\s+public\./i);assert.match(sql,/Turma possui registros vinculados/)});
test('both account types use the same online deletion endpoint',()=>{const html=fs.readFileSync('index.html','utf8'),fn=html.split('async function deleteClass(name)')[1].split('function activitySubject(')[0];assert.match(fn,/client.rpc\('eduqr_delete_class'/);assert.doesNotMatch(fn,/EduQRClasses.admin|EduQRClasses.remove\(/);assert.match(fn,/user\?\.id!==owner/)});

const panelHtml=fs.readFileSync('index.html','utf8');
const refreshSource=panelHtml.split('function refresh(){')[1].split('\n')[0];
function panelHarness(active){
 const nodes=Object.fromEntries(['stats','scanSection','rosterSection','openCamera','rosterExport','panelActivity','roster'].map(k=>[k,{hidden:true,disabled:true,value:'',innerHTML:''}]));
 const rosterRows=active?[{id:'s1',nome:'Aluno concluído'},{id:'s2',nome:'Aluno pendente'}]:[];
 const c=vm.createContext({$:id=>nodes[id],EduQRActivityFilters:AF,db:{activities:sample},panelFilters:{turma:'1A',subject:'Sociologia',period:'1'},selected:active?'a':'',current:()=>active?sample[0]:null,scanner:null,stop:()=>{},roster:()=>rosterRows,rec:id=>id==='s1'?{date:'2026-12-10',nota:'8'}:null,esc:String});
 vm.runInContext('function refresh(){'+refreshSource,c);
 c.refresh();return nodes;
}
test('reader and roster visible even before activity selection',()=>{const n=panelHarness(false);assert.equal(n.scanSection.hidden,false);assert.equal(n.rosterSection.hidden,false);assert.equal(n.openCamera.disabled,false);assert.equal(n.rosterExport.disabled,true);assert.match(n.roster.innerHTML,/Selecione uma atividade acima/)});
test('selected activity restores completed and pending students with grade controls',()=>{const n=panelHarness(true);assert.equal(n.rosterExport.disabled,false);assert.match(n.roster.innerHTML,/Aluno concluído/);assert.match(n.roster.innerHTML,/Aluno pendente/);assert.match(n.roster.innerHTML,/Concluída/);assert.match(n.roster.innerHTML,/Pendente/);assert.match(n.roster.innerHTML,/value="8"/);assert.match(n.stats.innerHTML,/50%/)});
test('panel renders reader and roster without hidden attribute',()=>{const fn=panelHtml.split('function painel(){')[1].split('\n')[0];assert.match(fn,/<section id="scanSection">/);assert.match(fn,/<section id="rosterSection">/)});
test('camera without activity guides user rather than opening unsafe scan',async()=>{const msgs=[];let scrolled=false;const source=panelHtml.split('async function startScan(){')[1].split('\n')[0];const c=vm.createContext({user:{id:'teacher'},panelChanging:false,current:()=>null,msg:v=>msgs.push(v),$:()=>({scrollIntoView:()=>{scrolled=true}})});vm.runInContext('async function startScan(){'+source,c);await c.startScan();assert.match(msgs[0],/Selecione uma atividade/);assert.equal(scrolled,true)});

const lessonFixture={id:'lesson-1',year:2027,period:'1',group:'1ª Série',subject:'Sociologia',title:'Introdução',category:'Aula',classes:['A','B'],checks:{}};
const lessonDate='2027-02-01T12:00:00.000Z';
const lessonBase=()=>L.add({...empty(),classes:['A','B']},{...lessonFixture});
test('lesson module scripts parse and appear in shared navigation',()=>{for(const p of ['lessons.js','lessons-view.js','nav-icons.js','settings.js'])new vm.Script(fs.readFileSync(p,'utf8'),{filename:p});assert.match(panelHtml,/'Registro de aulas':lessonView/);assert.match(panelHtml,/src="\.\/lessons-view\.js"/)});
test('new account starts with no lesson rows',()=>assert.deepEqual(L.rows(empty()),[]));
test('lesson checks are independent, timestamped and reversible',()=>{const a=lessonBase(),b=L.check(a,'lesson-1','A',true,lessonDate);assert.equal(b.lessons[0].checks.A,lessonDate);assert.equal(a.lessons[0].checks.A,undefined);assert.deepEqual(L.totals(b.lessons),{total:2,done:1,pending:1,percent:50});assert.deepEqual(L.check(b,'lesson-1','A',false).lessons[0].checks,{})});
test('lessons filtered by year period group and subject',()=>{const a=lessonBase();assert.equal(L.scoped(a,{year:2027,period:'1',group:'1ª Série',subject:'Sociologia'}).length,1);for(const f of [{year:2028,period:'1'},{year:2027,period:'2'},{year:2027,period:'1',group:'Outro'},{year:2027,period:'1',subject:'História'}])assert.equal(L.scoped(a,f).length,0)});
test('cannot mark an unrelated class or accept malformed lesson',()=>{assert.throws(()=>L.check(lessonBase(),'lesson-1','C',true));assert.equal(L.valid({...lessonFixture,classes:['A','A']}),false);assert.equal(L.valid({...lessonFixture,checks:{C:lessonDate}}),false);assert.equal(L.valid({...lessonFixture,classes:['__proto__']}),false)});
test('backup validates lessons while accepting legacy backup',()=>{assert.equal(ctx.validateBackup(lessonBase(),[]),true);assert.equal(ctx.validateBackup(empty(),[]),true);assert.equal(ctx.validateBackup({...lessonBase(),lessons:[{...lessonFixture,checks:{C:lessonDate}}]},[]),false)});
test('different lesson checks merge without losing either',()=>{const b=lessonBase(),l=L.check(b,'lesson-1','A',true,lessonDate),r=L.check(b,'lesson-1','B',true,lessonDate),m=ctx.mergeState(b,l,r,'teacher');assert.equal(m.conflicts.length,0);assert.equal(m.value.lessons[0].checks.A,lessonDate);assert.equal(m.value.lessons[0].checks.B,lessonDate)});
test('legacy client without lesson field does not erase base lessons during new-client merge',()=>{const b=lessonBase(),l=L.check(b,'lesson-1','A',true,lessonDate),r={...b};delete r.lessons;const m=ctx.mergeState(b,l,r,'teacher');assert.equal(m.conflicts.length,0);assert.equal(m.value.lessons[0].checks.A,lessonDate)});
test('editing or removing a lesson leaves student activities untouched',()=>{const b={...lessonBase(),students:[{id:'s'}],activities:[{id:'a'}]},e=L.update(b,'lesson-1',{title:'Novo'}),d=L.remove(e,'lesson-1');assert.equal(e.lessons[0].title,'Novo');assert.equal(d.lessons.length,0);assert.equal(d.students,b.students);assert.equal(d.activities,b.activities)});
test('class linked to lesson cannot be deleted locally',()=>{const b=lessonBase();assert.equal(R.referenced(b,'A'),true);assert.throws(()=>R.remove(b,'teacher','A'))});
test('concurrent deletion of a class with new lesson is a conflict',()=>{const b={...empty(),classes:['A','B']},l=L.add(b,{...lessonFixture}),r=R.remove(b,'teacher','A');assert.ok(ctx.mergeState(b,l,r,'teacher').conflicts.length)});

test('lesson category suggestions include Aula Atividade Trabalho Prova and preserve custom types',()=>{const view=fs.readFileSync('lessons-view.js','utf8');for(const category of ['Aula','Atividade','Trabalho','Prova','Avaliação','Recuperação']){assert.ok(view.includes('<option>'+category+'</option>'));assert.ok(L.valid({...lessonFixture,category}));}assert.ok(L.valid({...lessonFixture,category:'Seminário'}));assert.match(view,/list="lessonKinds"/)});

test('lesson groups offer all three series and retain custom groups',()=>{const view=fs.readFileSync('lessons-view.js','utf8');assert.ok(view.includes("['1ª Série','2ª Série','3ª Série',...all.filter"));assert.match(view,/list="lessonGroupOptions"/);assert.match(view,/<datalist id="lessonGroupOptions">/);assert.ok(L.valid({...lessonFixture,group:'2ª Série'}));assert.ok(L.valid({...lessonFixture,group:'3ª Série'}));assert.ok(L.valid({...lessonFixture,group:'Grupo personalizado'}));});
