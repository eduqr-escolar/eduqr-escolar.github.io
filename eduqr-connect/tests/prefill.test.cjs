const assert=require('node:assert/strict');const fs=require('node:fs');const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const code=fs.readFileSync(require('node:path').join(__dirname,'../prefill.js'),'utf8');
const payload={year:2026,routeId:'test-id',displayDate:'17/12/2026',periodLabel:'4º Período',mode:'Aula',content:'Conteúdo de teste',method:'Aula dialogada',observations:'Observação'};
const html='<a>Ano Letivo: 2026 - TESTE</a><form><input placeholder="dd/mm/aaaa" value="17/12/2026" disabled><app-autocomplete name="periodo"><input value="4º Período" disabled></app-autocomplete><input type="radio" id="option-AULA" checked><input type="radio" id="option-AVULSO" checked><textarea id="textarea-objetosConhecimento"></textarea><textarea id="observacoes"></textarea><div id="method"><app-autocomplete name="metodologia"><button id="dropdown" type="button">Método</button></app-autocomplete><span id="selected"></span></div><button id="save" type="submit">Salvar</button></form>';
async function test(content,configure,custom=payload){const dom=new JSDOM(html,{url:'https://professor.see.pb.gov.br/diario/minhas-turmas/listagem-turmas/turma/test-id/registro-aula/cadastrar',runScripts:'outside-only'});const w=dom.window,d=w.document;w.Element.prototype.getClientRects=()=>[{width:20,height:20}];d.getElementById('textarea-objetosConhecimento').value=content||'';
 let submits=0,saves=0;d.querySelector('form').addEventListener('submit',e=>{submits++;e.preventDefault()});d.getElementById('save').onclick=()=>saves++;
 d.getElementById('dropdown').onclick=()=>{const list=d.createElement('ul');list.setAttribute('role','listbox');const option=d.createElement('li');option.setAttribute('role','option');option.textContent='Aula dialogada';option.onclick=()=>{d.getElementById('selected').textContent=option.textContent;list.remove()};list.append(option);d.getElementById('method').append(list)};
 if(configure)configure(d);
 const fn=w.eval(code+'\n;prepareLessonDraft');const result=await fn(custom);
 const out={result,submits,saves,content:d.getElementById('textarea-objetosConhecimento')?.value,method:d.getElementById('selected').textContent};dom.window.close();return out;
}
(async()=>{
 let r=await test('');assert.equal(r.result.ok,true);assert.equal(r.content,payload.content);assert.equal(r.method,payload.method);assert.equal(r.submits,0);assert.equal(r.saves,0);
 r=await test('Texto que não pode ser sobrescrito');assert.equal(r.result.ok,false);assert.equal(r.content,'Texto que não pode ser sobrescrito');assert.equal(r.saves,0);
 r=await test('',d=>d.getElementById('save').textContent='Atualizar');assert.equal(r.result.ok,false);assert.equal(r.content,'');
 r=await test('',null,{...payload,routeId:'outra-turma'});assert.equal(r.result.ok,false);assert.equal(r.content,'');
 r=await test('',null,{...payload,displayDate:'18/12/2026'});assert.equal(r.result.ok,false);assert.equal(r.content,'');
 r=await test('',null,{...payload,periodLabel:'3º Período'});assert.equal(r.result.ok,false);assert.equal(r.content,'');
 // Screenshot layout: native period/method selectors, fields mounted by Avulso.
 const native=d=>{
  d.querySelector('app-autocomplete[name="periodo"]').outerHTML='<select id="period"><option>3º Período</option><option selected>4º Período</option></select>';
  d.getElementById('textarea-objetosConhecimento').remove();d.getElementById('observacoes').remove();
  d.querySelector('app-autocomplete[name="metodologia"]').remove();
  const avulso=d.getElementById('option-AVULSO');avulso.checked=false;
  avulso.onclick=()=>{
   const area=d.createElement('div');area.innerHTML='<textarea id="textarea-objetosConhecimento"></textarea><textarea id="observacoes"></textarea><select id="nativeMethod"><option value="">Selecione</option><option value="dialogada">Aula dialogada</option></select>';
   d.querySelector('form').append(area);
   d.getElementById('nativeMethod').onchange=()=>{d.getElementById('selected').textContent=d.getElementById('nativeMethod').selectedOptions[0].textContent;};
  };
 };
 r=await test('',native);assert.equal(r.result.ok,true);assert.equal(r.content,payload.content);assert.equal(r.method,payload.method);assert.equal(r.saves,0);assert.equal(r.submits,0);
 r=await test('',d=>{native(d);d.getElementById('period').selectedIndex=0;});assert.equal(r.result.ok,false);assert.match(r.result.reason,/período/);assert.equal(r.content,undefined);
 r=await test('',d=>{
  const list=d.createElement('app-list-box');list.setAttribute('name','metodologiaData');d.querySelector('form').append(list);
  d.getElementById('dropdown').onclick=()=>{const menu=d.createElement('div');menu.setAttribute('role','listbox');menu.innerHTML='<div role="option">Aula dialogada</div>';d.body.append(menu);menu.firstElementChild.onclick=()=>{list.innerHTML='<span class="chip">Aula dialogada<button type="button" aria-label="Remover">×</button></span>';d.getElementById('selected').textContent='Aula dialogada';menu.remove();};};
 });assert.equal(r.result.ok,true);assert.equal(r.method,payload.method);assert.equal(r.saves,0);
 console.log('PASS: preenchimento assistido, proteção de turma/data/período, formulário novo, conteúdo existente e nenhum submit.');
})().catch(e=>{console.error(e);process.exitCode=1});
