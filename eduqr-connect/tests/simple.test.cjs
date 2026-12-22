const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const root=path.join(__dirname,'..'),C=require('../core.js'),now=Date.parse('2026-12-22T12:00:00Z');
const clock=class extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
const list='/diario/minhas-turmas/listagem-turmas/turma/route/registro-aula',head='<a>Ano Letivo: 2026 - TESTE</a>',context='<h4>Ensino Médio - 1ª Série B</h4><div><strong>Componente Curricular:</strong> Sociologia</div>';
const portal=new JSDOM('',{url:'https://professor.see.pb.gov.br'+list,runScripts:'outside-only'}),p=portal.window;p.Element.prototype.getClientRects=()=>[{width:20,height:20}];
const records=['2026-12-14'];let saves=0;
function showList(){p.history.replaceState({},'',list);p.document.body.innerHTML=head+context+'<table><thead><tr>'+['Data','Período','Modo de Aula','Tipo de Aula','Ações'].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+records.map(d=>'<tr><td>'+C.display(d)+'</td><td>4º Período</td><td>Aula</td><td>Avulso</td><td>Visualizar</td></tr>').join('')+'</tbody></table><p>Exibindo '+records.length+' de '+records.length+' registros</p><form id="actions"><button id="new">Cadastrar</button></form><button id="calendar" type="button">Calendário Escolar Anual</button>';if(saves>0)p.document.body.insertAdjacentHTML('beforeend','<div role="dialog" class="modal fade" aria-hidden="true"><h3>Confirmação antiga</h3><input type="password" placeholder="Digite a senha"></div>');p.document.getElementById('new').onclick=e=>{e.preventDefault();showPicker();};p.document.getElementById('calendar').onclick=()=>{p.document.body.insertAdjacentHTML('beforeend','<div role="dialog"><h3>Calendário Anual</h3><button type="button" id="back">Voltar</button></div>');p.document.getElementById('back').onclick=()=>p.document.getElementById('back').closest('[role="dialog"]').remove();};}
let pickedDates=[],registrarClicks=0;
function showPicker(){
 p.document.body.insertAdjacentHTML('beforeend','<div role="dialog" id="picker"><h3>SELECIONE UM MÊS E UMA DATA PARA O REGISTRO DE AULA</h3><app-autocomplete name="mes"><input id="month" value="Novembro" readonly><button type="button" id="toggleMonth">Abrir meses</button></app-autocomplete><strong id="monthName">Novembro</strong><div id="days"></div><button type="button" id="beginRecord" disabled>Registrar</button></div>');
 const renderDays=()=>{const month=p.document.getElementById('month').value==='Dezembro'?'12':'11';p.document.getElementById('monthName').textContent=month==='12'?'Dezembro':'Novembro';const area=p.document.getElementById('days');area.replaceChildren();for(const day of [14,16,17]){const e=p.document.createElement('div');e.className='calendario-dia'+(records.includes('2026-'+month+'-'+day)?' registrado':'');e.textContent=String(day);e.onclick=()=>{pickedDates.push('2026-'+month+'-'+day);e.classList.add('selecionado');const begin=p.document.getElementById('beginRecord');begin.disabled=false;begin.onclick=()=>{registrarClicks++;showForm(''+day+'/'+month+'/2026');};};area.append(e);}};
 p.document.getElementById('toggleMonth').onclick=()=>{const options=p.document.createElement('div');options.setAttribute('role','listbox');options.innerHTML='<div role="option">Dezembro</div>';p.document.body.append(options);options.firstElementChild.onclick=()=>{p.document.getElementById('month').value='Dezembro';options.remove();setTimeout(renderDays,40);};};renderDays();
}
function showForm(chosen=''){p.history.replaceState({},'',list+'/registrar');p.document.body.innerHTML=head+'<form><input placeholder="dd/mm/aaaa" value="'+chosen+'" disabled><select><option value="4">4º Período</option></select><input type="radio" id="option-AULA" checked><input type="radio" id="option-AVULSO" checked><textarea id="textarea-objetosConhecimento"></textarea><textarea id="observacoes"></textarea><div class="row"><app-autocomplete name="metodologia"><button type="button" id="methodToggle">Selecione</button></app-autocomplete></div><div class="row"><app-list-box name="metodologiaData"></app-list-box></div><button type="submit">Salvar</button></form>';p.document.getElementById('methodToggle').onclick=()=>{const menu=p.document.createElement('div');menu.setAttribute('role','listbox');menu.innerHTML='<div role="option">Aula dialogada</div>';p.document.body.append(menu);menu.firstElementChild.onclick=()=>{p.document.querySelector('app-list-box[name="metodologiaData"]').innerHTML='<span class="chip">Aula dialogada<button type="button" aria-label="Remover">×</button></span>';menu.remove();};};p.document.querySelector('form').onsubmit=e=>{e.preventDefault();const date=p.document.querySelector('input[placeholder]').value;
 p.document.body.insertAdjacentHTML('beforeend','<div class="siage-password-card"><h2>Atenção!</h2><p>Faz-se necessária a confirmação da sua senha para concluir o lançamento do registro!</p><label>Senha*</label><input type="password" placeholder="Digite a senha"><button type="button" id="confirm" disabled>Confirmar</button></div>');p.document.querySelector('.siage-password-card input[type="password"]').oninput=e=>{p.document.getElementById('confirm').disabled=!e.target.value;};
 p.document.getElementById('confirm').onclick=()=>{assert.equal(p.document.querySelector('.siage-password-card input[type="password"]').value,'senha-ficticia');saves++;showList();p.document.body.insertAdjacentHTML('beforeend','<div role="dialog" class="modal show" id="closingDialog">Concluindo registro…</div>');p.setTimeout(()=>{p.document.getElementById('closingDialog')?.remove();},400);
 p.setTimeout(()=>{records.push(date.split('/').reverse().join('-'));showList();const next=p.document.getElementById('new');next.disabled=true;p.setTimeout(()=>{next.disabled=false;},1000);if(process.env.SIAGE_KEEP_PICKER==='1'&&saves===1)showPicker();},1600);};};}
showList();
const scan=()=>{
 const output=JSON.parse(JSON.stringify(p.eval(fs.readFileSync(path.join(root,'scanner.js'),'utf8'))));
 if(!!p.document.getElementById('back')){output.screen='annual-calendar';output.calendar=JSON.parse(JSON.stringify(ws.classes[classId].calendar));}
 return output;
};
const initial=JSON.parse(JSON.stringify(p.eval(fs.readFileSync(path.join(root,'scanner.js'),'utf8')))),{ws,classId}=C.merge(null,initial,now);
ws.classes[classId].calendar={checkedAt:now,days:{'2026-12-14':'regular','2026-12-16':'regular','2026-12-17':'regular'},periods:[{number:1,start:'2026-02-10',end:'2026-04-23'},{number:2,start:'2026-04-24',end:'2026-07-23'},{number:3,start:'2026-07-24',end:'2026-10-05'},{number:4,start:'2026-10-06',end:'2026-12-18'}]};
const row=date=>({line:Number(date.slice(-2)),date,content:'Conteúdo '+date,mode:'Aula',type:'Avulso',method:'Aula dialogada',observations:'',errors:[]});
const doc={id:'test',year:2026,scope:ws.scope,classId,sheet:'Turma',rows:['2026-12-14','2026-12-16','2026-12-17'].map(row)};
const local={eduqrLessonImports:[doc]},session={eduqrWorkspace:ws};
const clone=x=>JSON.parse(JSON.stringify(x)),storage=obj=>({get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,clone(obj[k]??null)])),set:async data=>Object.assign(obj,clone(data))});
const ui=new JSDOM(fs.readFileSync(path.join(root,'simple.html'),'utf8'),{url:'chrome-extension://test/simple.html?siageTab=7',runScripts:'outside-only'}),w=ui.window,$=id=>w.document.getElementById(id);w.Date=clock;w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;Object.defineProperty(w,'crypto',{value:require('crypto').webcrypto});w.indexedDB=require('./helpers/indexeddb.cjs')();
let available=true;Object.defineProperty(w.navigator,'locks',{value:{request:async(name,options,fn)=>{if(typeof options==='function')return options({});assert.equal(options.ifAvailable,true);return fn(available?{}:null);}}});
w.chrome={storage:{session:storage(session),local:storage(local)},runtime:{sendMessage:async()=>({job:null})},tabs:{get:async()=>({id:7,url:p.location.href})},scripting:{executeScript:async args=>{
 if(args.files)return [{result:scan()}];
 const fn=p.eval('('+args.func.toString()+')');const result=await fn(clone(args.args[0]));return [{result:clone(result)}];
}}};
for(const file of ['core.js','batch.js','pagination.js','prefill.js','lesson-import.js','simple-input.js','automation.js','automation-controls.js','navigation.js','credentials.js','simple.js'])w.eval(fs.readFileSync(path.join(root,file),'utf8'));
let blockedOnce=0;
const collectOriginal=w.EduQRBatch.collectAllPages;
w.EduQRBatch={...w.EduQRBatch,collectAllPages:async options=>{
 if(saves===1&&!blockedOnce&&!records.includes('2026-12-16')){blockedOnce++;return {ok:false,reason:'Feche o calendário ou qualquer janela aberta antes de consultar as páginas.'};}
 return collectOriginal(options);
}};
(async()=>{
 await new Promise(r=>setTimeout(r,10));
 assert.match($('classLabel').textContent,/1ª Série B/);assert.equal($('class'),null);assert.equal($('consult'),null);
 $('pasteText').value='DATA\tCONTEÚDO\n14/12/2026\tJá lançada\n16/12/2026\tCultura\n17/12/2026\tDiversidade';
 await $('register').onclick();assert.equal(saves,0);assert.match($('notice').textContent,/senha individual/);
 $('password').value='senha-ficticia';available=false;await $('register').onclick();assert.equal(saves,0);assert.match($('notice').textContent,/outra execução/);
 available=true;$('rememberPassword').checked=true;
 const retryKey=JSON.stringify([2026,ws.scope,'route']);local.eduqrAutoJournal={[retryKey]:{'2026-12-16':{status:'uncertain',at:now}}};
 w.confirm=()=>false;await $('register').onclick();assert.equal(saves,0);assert.match($('notice').textContent,/não autorizada/);assert.equal(local.eduqrAutoJournal[retryKey]['2026-12-16'].status,'uncertain');
 w.confirm=()=>true;await $('register').onclick();assert.equal(saves,2,$('notice').textContent+' | '+$('progress').textContent);assert.deepEqual(records,['2026-12-14','2026-12-16','2026-12-17']);assert.deepEqual(pickedDates,['2026-12-16','2026-12-17']);assert.equal(registrarClicks,2);assert.equal(blockedOnce,1);assert.equal($('register').disabled,false);assert.match($('progress').textContent,/2 registradas · 1 já existentes/);
 assert.equal($('password').value,'');assert.ok(!JSON.stringify(local).includes('senha-ficticia'));assert.ok(!JSON.stringify(session).includes('senha-ficticia'));assert.equal($('stop').disabled,true);
 assert.ok(!JSON.stringify(local).includes('Cultura'));
 await $('identify').onclick();assert.equal($('password').value,'senha-ficticia');assert.equal($('rememberPassword').checked,true);await $('register').onclick();assert.equal(saves,2);assert.match($('progress').textContent,/0 registradas · 3 já existentes/);
 await $('forgetPassword').onclick();assert.equal($('password').value,'');assert.equal($('rememberPassword').checked,false);assert.deepEqual(local.eduqrSavedSiagePasswords,{});
 console.log('PASS: transient modal/pagination refusal, invisible retained dialogs, no repeated save; delayed list refresh and temporarily disabled next-record control; '+(process.env.SIAGE_KEEP_PICKER==='1'?'retained monthly picker; ':'')+'one action for two lessons; simple interface, automatic class/calendar, two-column paste, DOM creation button, password confirmation per lesson, secret erased/not persisted, two saves, positive reread and duplicate-free rerun.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{ui.window.close();portal.window.close();});
