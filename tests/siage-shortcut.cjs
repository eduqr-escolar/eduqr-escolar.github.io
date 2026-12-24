// Run with jsdom 26.1.0: node tests/siage-shortcut.cjs (or EDUQR_JSDOM).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const dom=new JSDOM('<div id="view"></div>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
const host=w.document.getElementById('view'),saved={'eduqr-siage-2026:teacher-a':'{"plan":{"1:1":"Conteúdo salvo"}}','eduqr-siage-2026:teacher-b':'invalid private data','eduqr-connect-id':'extension-id'};
const version=JSON.parse(fs.readFileSync(path.join(__dirname,'../eduqr-connect/manifest.json'),'utf8')).version;
Object.entries(saved).forEach(([key,value])=>w.localStorage.setItem(key,value));
try{
 w.eval(fs.readFileSync(path.join(__dirname,'../siage-shortcut.js'),'utf8'));
 const blocked=new Proxy({},{get(){throw Error('The placeholder must not access stored planning.');}});
 w.EduQRSiageShortcut.mount({host,storage:blocked});
 assert.equal(host.querySelector('h2').textContent,'SIAGE');
 assert.ok(host.textContent.includes('Versão '+version));assert.ok(!/Em construção|lançado em breve/.test(host.textContent));
 assert.match(host.textContent,/registro de aulas está disponível na extensão SIAGEITE/);
 assert.equal(host.querySelectorAll('a').length,2);
 const archive=host.querySelector('a[download]');assert.equal(archive.download,'SIAGEITE-'+version+'.zip');assert.equal(archive.href,'https://eduqr-escolar.github.io/downloads/SIAGEITE-'+version+'.zip');assert.ok(fs.existsSync(path.join(__dirname,'../downloads',archive.download)));
 assert.equal(w.EduQRSiageShortcut.VERSION,version);assert.equal(w.EduQRSiageShortcut.ARCHIVE,'./downloads/'+archive.download);
 const portal=host.querySelector('a[target="_blank"]');assert.equal(portal.href,'https://professor.see.pb.gov.br/auth');assert.equal(portal.target,'_blank');assert.equal(portal.rel,'noopener noreferrer');
 assert.equal(host.querySelectorAll('button,input,select,textarea').length,0);
 const installation=host.querySelector('[aria-labelledby="siageInstall"]').textContent;
 assert.match(installation,/chrome:\/\/extensions/);assert.match(installation,/Carregar sem compactação/);assert.match(installation,/manifest\.json/);assert.match(installation,/mesma pasta/);assert.match(installation,/Recarregar/);assert.match(installation,/Feche as telas antigas/);
 const lessons=host.querySelector('[aria-labelledby="siageLessons"]').textContent;
 assert.match(lessons,/Data e Conteúdo/);assert.match(lessons,/Aula dialogada/);assert.match(lessons,/Clique uma vez em Registrar aulas/);assert.match(lessons,/avança automaticamente/);
 const attendance=host.querySelector('[aria-labelledby="siageAttendance"]').textContent;
 assert.match(attendance,/tempos de 1º a 9º/);assert.match(attendance,/período automático/);assert.match(attendance,/todos os tempos/);assert.match(attendance,/faltas reais/);assert.match(attendance,/Autorizar nova tentativa/);
 const grades=host.querySelector('[aria-labelledby="siageGrades"]').textContent;assert.match(grades,/tabela inteira do Excel/);assert.match(grades,/cabeçalho/);assert.match(grades,/salve manualmente no SIAGE/);assert.match(grades,/exportação bimestral/);
 Object.entries(saved).forEach(([key,value])=>assert.equal(w.localStorage.getItem(key),value));
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),start=html.indexOf('function siageShortcut(){'),end=html.indexOf('async function switchPanelMode',start);
 let disconnects=0;w.EduQRSiageLive={disconnect:()=>disconnects++};w.download=()=>{};
 w.eval("var user={id:'teacher-a'},uiPrefs={panelMode:'siage'},page='Painel';var $=id=>document.getElementById(id);"+html.slice(start,end));
 w.panelView();assert.equal(disconnects,1);assert.equal(host.querySelectorAll('a').length,2);assert.ok(host.textContent.includes('Versão '+version));assert.ok(!/Em construção|lançado em breve/.test(host.textContent));assert.equal(host.querySelector('#siageMenu'),null);
 assert.equal(new Set([...host.querySelectorAll('[id]')].map(el=>el.id)).size,host.querySelectorAll('[id]').length);
 assert.match(html,/siage-shortcut\.js\?v=133/);assert.match(fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),/v135-cabecalho-branco-gelo/);
 Object.entries(saved).forEach(([key,value])=>assert.equal(w.localStorage.getItem(key),value));
 console.log('PASS: current SIAGEITE download, available lessons/frequency, installation/update/use instructions, manual notes, no credential collection, preserved data and real panel routing.');
}finally{dom.window.close();}
