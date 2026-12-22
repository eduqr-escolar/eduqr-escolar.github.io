// Run: node tests/siage-attendance.cjs with jsdom 26.1.0 (or EDUQR_JSDOM).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const source=fs.readFileSync(path.join(__dirname,'../siage-attendance.js'),'utf8');
const cls={label:'1ª Série B',subject:'Sociologia',school:'ECIT Teste'},row={attendance:'pending',date:'2026-12-14',time:'3'},fixtures=[];
const base={version:1,year:2026,...cls,date:row.date,time:row.time,absences:['Estudante A'],reviewed:true};
function make({initial=[],r=row,c=cls,year=2026,fail=false}={}){
 const dom=new JSDOM('<div id="host"></div>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;w.eval(source);
 const host=w.document.getElementById('host'),api=w.EduQRSiageAttendance,copies=[];let data=initial,current=true,saves=0;
 const options={host,row:r,cls:c,year,read:()=>data,save:entries=>{saves++;if(fail)return false;data=entries;return true;},isCurrent:()=>current,copy:async text=>copies.push(text)};
 api.mount(options);const button=text=>[...host.querySelectorAll('button')].find(b=>b.textContent===text);
 const confirm=()=>host.querySelector('input[type=checkbox]'),input=()=>host.querySelector('textarea');
 const f={dom,w,host,api,copies,button,confirm,input,read:()=>data,saves:()=>saves,invalidate:()=>current=false,reopen:()=>api.mount(options)};fixtures.push(f);return f;
}
(async()=>{
 const f=make();assert.match(f.host.textContent,/Sugestão: todos presentes/);assert.equal(f.confirm().checked,false);
 f.button('Salvar rascunho de frequência').click();assert.equal(f.saves(),0);assert.match(f.host.textContent,/Confirme a revisão/);
 await f.button('Copiar conferência').onclick();assert.equal(f.copies.length,0);
 f.confirm().checked=true;f.button('Salvar rascunho de frequência').click();assert.equal(f.saves(),1);assert.equal(f.read().length,1);assert.equal(f.read()[0].absences.length,0);
 f.input().value='  Estudante A \nEstudante B\nestudante a\n';f.input().dispatchEvent(new f.w.Event('input'));
 assert.equal(f.confirm().checked,false);assert.match(f.host.textContent,/2 falta\(s\)/);
 f.button('Salvar rascunho de frequência').click();assert.equal(f.saves(),1);
 f.confirm().checked=true;f.button('Salvar rascunho de frequência').click();assert.equal(f.read().length,1);assert.deepEqual(Array.from(f.read()[0].absences),['Estudante A','Estudante B']);
 await f.button('Copiar conferência').onclick();assert.match(f.copies[0],/Ausentes \(2\)/);assert.match(f.copies[0],/3º tempo/);assert.match(f.copies[0],/Nenhum registro oficial foi enviado/);
 f.reopen();assert.equal(f.input().value,'Estudante A\nEstudante B');assert.equal(f.confirm().checked,false);assert.match(f.host.textContent,/Rascunho recuperado/);
 const differentTime=make({initial:f.read(),r:{...row,time:'4'}});assert.equal(differentTime.input().value,'');differentTime.confirm().checked=true;differentTime.button('Salvar rascunho de frequência').click();assert.equal(differentTime.read().length,2);
 const differentSchool=make({initial:f.read(),c:{...cls,school:'Outra escola'}});assert.equal(differentSchool.input().value,'');
 const differentSubject=make({initial:f.read(),c:{...cls,subject:'Geografia'}});assert.equal(differentSubject.input().value,'');
 const otherYear=make({initial:f.read(),year:2027,r:{...row,date:'2027-03-01'}});assert.equal(otherYear.input().value,'');
 // Bad calendar states, invalid dates and time values never create an editor.
 for(const state of ['registered','unknown','calendar-review','excluded']){const bad=make({r:{...row,attendance:state}});assert.equal(bad.input(),null);assert.equal(bad.saves(),0);}
 for(const r of [{...row,date:'2026-02-31'},{...row,date:'2027-12-14'},{...row,time:'99'}])assert.equal(make({r}).input(),null);
 const expired=make();expired.confirm().checked=true;expired.invalidate();expired.button('Salvar rascunho de frequência').click();await expired.button('Copiar conferência').onclick();assert.equal(expired.saves(),0);assert.equal(expired.copies.length,0);
 const detached=make();detached.confirm().checked=true;const stale=detached.button('Salvar rascunho de frequência');detached.host.replaceChildren();stale.click();assert.equal(detached.saves(),0);
 const failure=make({fail:true});failure.confirm().checked=true;failure.button('Salvar rascunho de frequência').click();assert.match(failure.host.textContent,/Não foi possível salvar/);
 const long=make();long.input().value='X'.repeat(251);long.confirm().checked=true;long.button('Salvar rascunho de frequência').click();assert.equal(long.saves(),0);
 // Restoring backups keeps the existing draft and rejects other years and malformed entries.
 const restored=f.api.merge([base],[{...base,absences:['Substituir']},{...base,time:'4'},{...base,year:2027},{...base,reviewed:false},{...base,date:'2026-02-30'},{...base,absences:['A\nB']}],2026);
 assert.equal(restored.length,2);assert.equal(restored[0].absences[0],'Estudante A');assert.equal(restored[1].time,'4');
 const escape=make({initial:[{...base,absences:['<img src=x onerror=alert(1)>']}]});assert.equal(escape.host.querySelector('img'),null);assert.match(escape.input().value,/<img/);
 console.log('PASS: reviewed attendance drafts, all present, absences, deduplication, reopening, year/class/subject/school/time isolation, calendar exclusions, stale views, storage failures, copy and non-destructive backup merge.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fixtures.forEach(f=>f.dom.window.close()));
