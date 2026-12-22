// Run with jsdom 26.1.0: node tests/siage-drafts.cjs (or EDUQR_JSDOM).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const source=fs.readFileSync(path.join(__dirname,'../siage-drafts.js'),'utf8');
const classes=[{ref:'c1',label:'1ª Série A',subject:'Sociologia'},{ref:'c2',label:'2ª Série A',subject:'Geografia'}];
const row=(ref,date,more={})=>({ref,date,period:4,lesson:'pending',...more});
const base=[row('c1','2026-12-14'),row('c1','2026-12-15')];
function fixture(rows=base,handler=async()=>({ok:true})){
 const dom=new JSDOM('<div id="host"></div>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
 w.eval(source);const host=w.document.getElementById('host'),calls=[],years=[];let current=true;
 w.EduQRSiageDrafts.mount({host,rows,classes,year:2026,getPlan:year=>{years.push(year);return {'1:1':'Conteúdo de Sociologia','Geografia:2:1':'Conteúdo de Geografia'};},send:async(type,data)=>{calls.push({type,...data});return handler(type,data,calls.length);},isCurrent:()=>current});
 const button=text=>[...host.querySelectorAll('button')].find(b=>b.textContent.startsWith(text));
 const review=()=>host.querySelector('input[type=checkbox]');
 const fill=()=>{host.querySelectorAll('textarea').forEach((t,i)=>{t.value='Conteúdo ministrado '+(i+1);t.dispatchEvent(new w.Event('input'));});review().checked=true;};
 return {dom,w,host,calls,years,button,review,fill,invalidate:()=>current=false};
}
const fixtures=[];const make=(...args)=>{const f=fixture(...args);fixtures.push(f);return f;};
(async()=>{
 // Group several times of a single day; exclude registered, unknown and special days.
 const f=make([...base,row('c1','2026-12-14',{time:'2'}),row('c1','2026-12-16',{lesson:'registered'}),row('c1','2026-12-17',{lesson:'unknown'}),row('c1','2026-12-18',{lesson:'calendar-review'}),row('c1','2026-12-21',{lesson:'excluded'}),row('c1','2027-01-01'),row('c3','2026-12-14'),row('c2','2026-12-14'),row('c1','2026-12-16',{period:null})]);
 assert.equal(f.host.querySelectorAll('fieldset').length,3);assert.deepEqual(f.years,[2026,2026,2026]);
 const boxes=[...f.host.querySelectorAll('fieldset')];
 assert.match(boxes[0].textContent,/Conteúdo de Sociologia/);assert.ok(!boxes[0].textContent.includes('Conteúdo de Geografia'));
 assert.match(boxes[1].textContent,/Conteúdo de Geografia/);assert.ok(!boxes[1].textContent.includes('Conteúdo de Sociologia'));
 for(const box of boxes)assert.equal(box.querySelectorAll('select')[1].value,'Aula dialogada');
 await f.button('Salvar rascunhos').onclick();assert.equal(f.calls.length,0);assert.match(f.host.textContent,/Confirme a revisão/);
 f.review().checked=true;await f.button('Salvar rascunhos').onclick();assert.equal(f.calls.length,0);assert.match(f.host.textContent,/Preencha o conteúdo/);
 const pick=boxes[0].querySelector('select');pick.value='1:1';pick.dispatchEvent(new f.w.Event('change'));
 assert.equal(boxes[0].querySelector('textarea').value,'Conteúdo de Sociologia');assert.equal(f.review().checked,false);
 f.fill();await f.button('Salvar rascunhos').onclick();
 assert.equal(f.calls.length,3);assert.ok(f.calls.every(c=>c.type==='EDUQR_CONNECT_DRAFT_V1'&&c.method==='Aula dialogada'));
 assert.equal(f.button('Rascunhos preparados').disabled,true);assert.match(f.host.textContent,/3 rascunho\(s\) salvo\(s\)/);
 await f.button('Rascunhos preparados').onclick();assert.equal(f.calls.length,3);
 // Existing drafts are preserved and the remaining dates still proceed.
 const duplicate=make(base,async(_t,_d,n)=>{if(n===1)throw Error('Já existe planejamento local para essa turma e data. Revise-o na extensão.');return {ok:true};});
 duplicate.fill();await duplicate.button('Salvar').onclick();assert.equal(duplicate.calls.length,2);assert.match(duplicate.host.textContent,/1 já existente\(s\)/);
 // A failed or unconfirmed save stops the queue. Resume skips previously saved entries.
 const fail=make([...base,row('c1','2026-12-16')],async(_t,_d,n)=>n===2?{ok:false,reason:'Consulta desatualizada.'}:{ok:true});
 fail.fill();await fail.button('Salvar').onclick();assert.equal(fail.calls.length,2);assert.match(fail.host.textContent,/Consulta desatualizada/);
 await fail.button('Retomar').onclick();assert.equal(fail.calls.length,4);assert.deepEqual(fail.calls.map(c=>c.date),['2026-12-14','2026-12-15','2026-12-15','2026-12-16']);
 // Stop waits for the single in-flight request. Account/page/consultation changes stop subsequent requests.
 let release;const stopped=make(base,async()=>new Promise(r=>release=r));stopped.fill();const saving=stopped.button('Salvar').onclick();
 assert.equal(stopped.calls.length,1);assert.ok(stopped.host.querySelector('fieldset').disabled);
 stopped.button('Interromper').click();release({ok:true});await saving;assert.equal(stopped.calls.length,1);assert.match(stopped.host.textContent,/interrompida/);
 let resolve;const expired=make(base,async()=>new Promise(r=>resolve=r));expired.fill();const running=expired.button('Salvar').onclick();expired.invalidate();resolve({ok:true});await running;assert.equal(expired.calls.length,1);assert.equal(expired.button('Retomar').disabled,true);
 let finish;const replaced=make(base,async()=>new Promise(r=>finish=r));replaced.fill();const old=replaced.button('Salvar').onclick();replaced.host.replaceChildren();finish({ok:true});await old;assert.equal(replaced.calls.length,1);
 const stale=make();stale.fill();stale.invalidate();await stale.button('Salvar').onclick();assert.equal(stale.calls.length,0);
 // Limit batch size and treat all labels/content as text.
 const many=make(Array.from({length:70},(_,i)=>row('c1','2026-'+String(Math.floor(i/28)+1).padStart(2,'0')+'-'+String(i%28+1).padStart(2,'0'))));
 assert.equal(many.host.querySelectorAll('fieldset').length,50);assert.match(many.host.textContent,/até 50 aulas/);
 const none=make([row('c1','2026-12-14',{lesson:'registered'})]);assert.equal(none.calls.length,0);assert.equal(none.host.querySelector('button'),null);
 console.log('PASS: multi-lesson drafts, year/subject isolation, duplicate dates, review, defaults, sequential saves, existing drafts, failure/resume, stop, expiration, detached views and batch limit.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fixtures.forEach(f=>f.dom.window.close()));
