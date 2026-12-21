/* Teste de interface local; requer Chromium instalado. Nenhuma conexão de rede é necessária. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'eduqr-lab-'));
try{
 const source=path.resolve(__dirname,'../connect');fs.cpSync(source,dir,{recursive:true});
 const html=path.join(dir,'lab.html');fs.writeFileSync(html,fs.readFileSync(html,'utf8').replace('</body>','<script src="browser-test.js"></script></body>'));
 fs.writeFileSync(path.join(dir,'browser-test.js'),`
 (()=>{const ok=(v,msg)=>{if(!v)throw Error(msg)},get=id=>document.getElementById(id),click=id=>get(id).click(),select=(id,v)=>{get(id).value=v;get(id).dispatchEvent(new Event('change'))};try{
   click('inspect');ok(get('status').textContent.includes('2 campo(s) vazio(s)'),'prévia das notas');
   ok(get('apply').disabled,'confirmação obrigatória');click('confirm');click('apply');
   ok(get('targetRows').querySelectorAll('input')[0].value==='0','nota zero preenchida');
   ok(get('targetRows').querySelectorAll('input')[1].value==='','extra preservado');
   ok(get('targetRows').querySelectorAll('input')[2].value==='8.5','matrícula correta');
   window.confirm=()=>true;click('undo');ok([...get('targetRows').querySelectorAll('input')].every(n=>n.value===''),'desfazer');
   select('scenario','existing');click('inspect');click('confirm');ok(get('apply').disabled,'conflito bloqueado');
   select('scenario','scope');click('inspect');ok(get('status').textContent.includes('Contexto diferente'),'contexto');
   select('scenario','normal');select('kind','attendance');click('inspect');click('confirm');click('apply');
   ok(get('targetRows').querySelectorAll('select')[0].value==='absent','falta');
   ok(get('targetRows').querySelectorAll('select')[1].value==='present','presença');
   select('kind','lessons');click('inspect');click('confirm');click('apply');
   ok(get('targetRows').querySelectorAll('input')[0].value==='Mobilidade social','data/horário');
   ok(get('targetRows').querySelectorAll('input')[1].value==='Atividade','tipo');
   const field=get('targetRows').querySelector('input');field.value='Edição manual';field.dispatchEvent(new Event('input'));click('undo');
   ok(get('status').textContent.includes('Reversão bloqueada'),'undo não sobrescreve edição');
   document.body.dataset.test='passed';
 }catch(e){document.body.dataset.test='failed';document.body.dataset.error=e.message}})();
 `);
 const run=spawnSync(process.env.CHROMIUM||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--disable-extensions','--user-data-dir='+path.join(dir,'profile'),'--dump-dom','file://'+html],{encoding:'utf8',timeout:25000,maxBuffer:8*1024*1024});
 assert.equal(run.status,0,run.error?.message||run.stderr);assert.match(run.stdout,/data-test="passed"/,run.stdout.match(/data-error="[^"]+"/)?.[0]||'teste não executado');
 console.log('13 verificações do laboratório no Chromium aprovadas.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
