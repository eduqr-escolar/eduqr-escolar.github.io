const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const code=fs.readFileSync(path.join(__dirname,'../automation-controls.js'),'utf8');
const list='/diario/minhas-turmas/listagem-turmas/turma/test-id/registro-aula';
const header='Ano Letivo: 2026 - TESTE';let h=2166136261;for(const ch of header)h=Math.imul(h^ch.charCodeAt(0),16777619);
const request={year:2026,scope:(h>>>0).toString(16),routeId:'test-id',displayDate:'16/12/2026',periodLabel:'4º Período',mode:'Aula',content:'Conteúdo revisado',method:'Aula dialogada',observations:''};
const html='<a>'+header+'</a><form><input placeholder="dd/mm/aaaa" value="16/12/2026"><select id="period"><option value="3">3º Período</option><option value="4" selected>4º Período</option></select><input type="radio" id="option-AULA" checked><input type="radio" id="option-AVULSO" checked><textarea id="textarea-objetosConhecimento">Conteúdo revisado</textarea><textarea id="observacoes"></textarea><select id="method"><option>Aula dialogada</option></select><button type="submit">Salvar</button></form>';
async function visit(action,configure,custom={}){
 const dom=new JSDOM(html,{url:'https://professor.see.pb.gov.br'+list+'/registrar',runScripts:'outside-only'}),w=dom.window,d=w.document;
 w.Element.prototype.getClientRects=()=>[{width:20,height:20}];let clicks=0;d.querySelector('form').onsubmit=e=>{e.preventDefault();clicks++;};
 if(configure)configure(d,w);
 const result=await w.eval(code+'\n;automateLessonControl')({...request,action,...custom});const value=d.querySelector('input[placeholder]')?.value;const picked=d.body.dataset.picked,began=d.body.dataset.began;dom.window.close();return {result,clicks,value,picked,began};
}
(async()=>{
 let r=await visit('save');assert.equal(r.result.ok,true);assert.equal(r.clicks,1);
 for(const custom of [{routeId:'other'},{year:2027},{scope:'other-account'},{displayDate:'17/12/2026'},{periodLabel:'3º Período'},{content:'Different'},{method:'Outra metodologia'}]){r=await visit('save',null,custom);assert.equal(r.result.ok,false);assert.equal(r.clicks,0);}
 r=await visit('save',d=>d.querySelector('button').textContent='Atualizar');assert.equal(r.clicks,0);assert.equal(r.result.ok,false);
 r=await visit('save',d=>{d.querySelector('textarea').value='Texto manual';});assert.equal(r.clicks,0);
 r=await visit('date',d=>d.querySelector('input[placeholder]').value='01/12/2026');assert.equal(r.result.ok,true);assert.equal(r.value,'16/12/2026');assert.equal(r.clicks,0);
 r=await visit('date',d=>{d.querySelector('input[placeholder]').readOnly=true;d.querySelector('input[placeholder]').value='01/12/2026';});assert.equal(r.result.ok,false);assert.equal(r.clicks,0);
 r=await visit('open',(d,w)=>{w.history.replaceState({},'',list);d.querySelector('form').remove();d.body.insertAdjacentHTML('beforeend','<a href="'+list+'/registrar" id="new">Registrar aula</a>');d.getElementById('new').onclick=e=>e.preventDefault();});assert.equal(r.result.ok,true);
 r=await visit('save',d=>{d.querySelector('button').disabled=true;});assert.equal(r.clicks,0);
 r=await visit('save',d=>{d.querySelector('textarea').setAttribute('aria-invalid','true');});assert.equal(r.clicks,0);
 // Individual-password confirmation is allowed only on the bound new-record route.
 const passwordDialog=d=>{d.body.insertAdjacentHTML('beforeend','<div role="dialog"><h3>Confirme sua senha</h3><input type="password"><button type="button" id="auth">Confirmar</button></div>');d.getElementById('auth').onclick=()=>{d.getElementById('auth').dataset.clicked='yes';};};
 r=await visit('password',passwordDialog,{password:'ficticia'});assert.equal(r.result.ok,true);assert.equal(r.result.pending,true);assert.ok(!JSON.stringify(r.result).includes('ficticia'));
 r=await visit('password',passwordDialog,{scope:'outra-conta',password:'ficticia'});assert.equal(r.result.ok,false);
 r=await visit('password',(d,w)=>{passwordDialog(d);w.history.replaceState({},'','/auth');},{password:'ficticia'});assert.equal(r.result.ok,false);
 r=await visit('password',d=>{passwordDialog(d);d.querySelector('[role="dialog"]').insertAdjacentHTML('beforeend','<input type="password">');},{password:'ficticia'});assert.equal(r.result.ok,false);
 // Known PrimeNG date widget: disabled text field with an enabled calendar trigger.
 r=await visit('date',d=>{
  const date=d.querySelector('input[placeholder]'),box=d.createElement('span');box.className='ui-calendar';date.before(box);box.append(date);date.value='01/12/2026';date.disabled=true;
  const trigger=d.createElement('button');trigger.type='button';trigger.textContent='Abrir calendário';box.append(trigger);
  trigger.onclick=()=>{const cal=d.createElement('div');cal.className='ui-datepicker';cal.innerHTML='<span class="ui-datepicker-month">dezembro</span><span class="ui-datepicker-year">2026</span><table><tr><td><a>16</a></td></tr></table>';d.body.append(cal);cal.querySelector('td a').onclick=()=>{date.value='16/12/2026';cal.remove();};};
 });assert.equal(r.result.ok,true);assert.equal(r.clicks,0);
 r=await visit('open',(d,w)=>{w.history.replaceState({},'',list);d.querySelector('form').innerHTML='<button id="add">Cadastrar</button><button type="button">Buscar</button>';d.getElementById('add').onclick=e=>e.preventDefault();});assert.equal(r.result.ok,true);
 r=await visit('open',(d,w)=>{w.history.replaceState({},'',list);d.querySelector('form').innerHTML='<button type="button">Cadastrar</button><button type="button">Cadastrar</button>';});assert.equal(r.result.ok,false);
 const modalDate=(d,w,registered=false)=>{
  w.history.replaceState({},'',list);
  d.body.insertAdjacentHTML('beforeend','<div role="dialog"><h4>SELECIONE UM MÊS E UMA DATA PARA O REGISTRO DE AULA</h4><select id="month"><option value="11">Novembro</option><option value="12">Dezembro</option></select><strong id="monthTitle">Novembro</strong><div class="calendario-dia'+(registered?' registrado':'')+'" id="day16">16</div><button type="button" id="beginRecord" disabled>Registrar</button></div>');
  d.getElementById('month').onchange=()=>{d.getElementById('monthTitle').textContent='Dezembro';};
  d.getElementById('day16').onclick=()=>{d.body.dataset.picked='16';d.getElementById('day16').classList.add('selecionado');d.getElementById('beginRecord').disabled=false;};
  d.getElementById('beginRecord').onclick=()=>{d.body.dataset.began='yes';};
 };
 r=await visit('pick-date',modalDate);assert.equal(r.result.ok,true);assert.equal(r.began,'yes');assert.equal(r.picked,'16');assert.equal(r.clicks,0);
 r=await visit('pick-date',(d,w)=>modalDate(d,w,true));assert.equal(r.result.ok,false);assert.match(r.result.reason,/já está registrada/);assert.equal(r.picked,undefined);
 r=await visit('pick-date',modalDate,{scope:'outra-conta'});assert.equal(r.result.ok,false);assert.equal(r.picked,undefined);
 r=await visit('pick-date',modalDate,{displayDate:'31/02/2026'});assert.equal(r.result.ok,false);assert.equal(r.picked,undefined);
 r=await visit('pick-date',(d,w)=>{modalDate(d,w);d.getElementById('day16').setAttribute('aria-disabled','true');});assert.equal(r.result.ok,false);assert.equal(r.picked,undefined);
 // Custom SIAGE month widget; an already displayed month needs no dropdown click.
 const customMonth=(d,w,current='Novembro')=>{
  modalDate(d,w);d.getElementById('month').outerHTML='<app-autocomplete name="mes"><input value="'+current+'" readonly><button type="button" id="toggleMonth">Abrir meses</button></app-autocomplete>';
  d.getElementById('monthTitle').textContent=current;
  d.getElementById('toggleMonth').onclick=()=>{
   const menu=d.createElement('div');menu.setAttribute('role','listbox');menu.innerHTML='<div role="option">Dezembro</div>';d.body.append(menu);
   menu.firstElementChild.onclick=()=>{d.querySelector('app-autocomplete input').value='Dezembro';d.getElementById('monthTitle').textContent='Dezembro';menu.remove();};
  };
 };
 r=await visit('pick-date',customMonth);assert.equal(r.result.ok,true);assert.equal(r.picked,'16');
 r=await visit('pick-date',(d,w)=>{customMonth(d,w,'Dezembro');d.getElementById('toggleMonth').onclick=()=>{throw Error('The month is already displayed; do not open its selector.');};});assert.equal(r.result.ok,true);assert.equal(r.picked,'16');
 r=await visit('pick-date',(d,w)=>{customMonth(d,w);const copy=d.createElement('app-autocomplete');copy.setAttribute('name','mes2');copy.innerHTML='<input value="Novembro"><button type="button">Abrir outro mês</button>';d.querySelector('[role="dialog"]').append(copy);});assert.equal(r.result.ok,false);assert.equal(r.picked,undefined);
 r=await visit('pick-date',(d,w)=>{modalDate(d,w);d.getElementById('day16').onclick=()=>{d.body.dataset.picked='16';d.getElementById('beginRecord').disabled=false;d.querySelector('[role="dialog"]').insertAdjacentHTML('beforeend','<button type="button">Registrar</button>');};});assert.equal(r.result.ok,false);assert.equal(r.began,undefined);
 r=await visit('pick-date',(d,w)=>{modalDate(d,w);d.getElementById('day16').onclick=()=>{d.getElementById('beginRecord').disabled=false;d.querySelector('[role="dialog"]').insertAdjacentHTML('beforeend','<div class="calendario-dia selecionado">15</div>');};});assert.equal(r.result.ok,false);assert.equal(r.began,undefined);
 const separateMethods=(d,selected)=>{
  d.getElementById('method').outerHTML='<div><app-autocomplete name="metodologia"><button type="button">Selecione</button></app-autocomplete></div><app-list-box name="metodologiaData">'+(selected?'<span class="chip">Aula dialogada<button type="button">×</button></span>':'')+'</app-list-box>';
 };
 r=await visit('save',d=>separateMethods(d,true));assert.equal(r.result.ok,true);assert.equal(r.clicks,1);
 r=await visit('save',d=>{separateMethods(d,false);d.body.insertAdjacentHTML('beforeend','<div role="listbox"><div role="option">Aula dialogada</div></div>');});assert.equal(r.result.ok,false);assert.equal(r.clicks,0);
 const customPassword=d=>{
  d.body.insertAdjacentHTML('beforeend','<div class="siage-password-card"><h2>Atenção!</h2><p>Faz-se necessária a confirmação da sua senha para concluir o lançamento do registro!</p><label>Senha*</label><input type="password" placeholder="Digite a senha"><button type="button" id="customConfirm" disabled>Confirmar</button></div>');
  const field=d.querySelector('input[type="password"]');field.oninput=()=>{d.getElementById('customConfirm').disabled=!field.value;};
  d.getElementById('customConfirm').onclick=()=>{d.body.dataset.began='confirmed';};
 };
 r=await visit('password',customPassword,{password:'ficticia'});assert.equal(r.result.ok,true);assert.equal(r.result.pending,true);assert.equal(r.began,'confirmed');assert.ok(!JSON.stringify(r.result).includes('ficticia'));
 r=await visit('password',d=>{customPassword(d);d.querySelector('input[type="password"]').readOnly=true;},{password:'ficticia'});assert.equal(r.result.ok,false);assert.equal(r.began,undefined);
 r=await visit('open',(d,w)=>{w.history.replaceState({},'',list);d.querySelector('form').remove();d.body.insertAdjacentHTML('beforeend','<button type="button" id="new">Cadastrar</button><div role="dialog" class="modal fade" aria-hidden="true"><input type="password"></div>');d.getElementById('new').onclick=()=>{d.body.dataset.began='opened';};});assert.equal(r.result.ok,true);assert.equal(r.began,'opened');
 r=await visit('open',(d,w)=>{w.history.replaceState({},'',list);d.querySelector('form').remove();d.body.insertAdjacentHTML('beforeend','<button type="button">Cadastrar</button><div role="dialog" class="modal show">Janela aberta</div>');});assert.equal(r.result.ok,false);
 console.log('PASS: automation live-DOM guards for account/year/class/date/period/content/method, new form, required controls, readonly dates, rendered new link and one explicit save.');
})().catch(e=>{console.error(e);process.exitCode=1});
