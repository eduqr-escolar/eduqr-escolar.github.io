// Run with jsdom 26.1.0: node tests/siage-shortcut.cjs (or EDUQR_JSDOM).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const dom=new JSDOM('<div id="view"></div>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
const host=w.document.getElementById('view'),saved={'eduqr-siage-2026:teacher-a':'{"plan":{"1:1":"Conteúdo salvo"}}','eduqr-siage-2026:teacher-b':'invalid private data','eduqr-connect-id':'extension-id'};
Object.entries(saved).forEach(([key,value])=>w.localStorage.setItem(key,value));
try{
 w.eval(fs.readFileSync(path.join(__dirname,'../siage-shortcut.js'),'utf8'));
 const blocked=new Proxy({},{get(){throw Error('The placeholder must not access stored planning.');}});
 function verify(){
  assert.equal(host.querySelector('h2').textContent,'SIAGE');
  assert.match(host.textContent,/A extensão SIAGE Pro Max será lançada em breve\./);
  assert.equal(host.querySelectorAll('a').length,1);
  const portal=host.querySelector('a');assert.equal(portal.href,'https://professor.see.pb.gov.br/auth');assert.equal(portal.target,'_blank');assert.equal(portal.rel,'noopener noreferrer');
  assert.equal(host.querySelectorAll('button,input,select,textarea,[download]').length,0);
  assert.doesNotMatch(host.textContent,/Baixar|disponível para download|Como registrar|Como preencher|chrome:\/\/extensions/);
  assert.equal(new Set([...host.querySelectorAll('[id]')].map(el=>el.id)).size,host.querySelectorAll('[id]').length);
  Object.entries(saved).forEach(([key,value])=>assert.equal(w.localStorage.getItem(key),value));
 }
 w.EduQRSiageShortcut.mount({host,storage:blocked});verify();
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),start=html.indexOf('function siageShortcut(){'),end=html.indexOf('async function switchPanelMode',start);
 let disconnects=0;w.EduQRSiageLive={disconnect:()=>disconnects++};w.download=()=>{};
 w.eval("var user={id:'teacher-a'},uiPrefs={panelMode:'siage'},page='Painel';var $=id=>document.getElementById(id);"+html.slice(start,end));
 w.panelView();assert.equal(disconnects,1);verify();
 assert.match(html,/siage-shortcut\.js\?v=142/);assert.match(fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),/v165-confirmacao-final-avaliacoes/);
 console.log('PASS: official SIAGE Professor link, SIAGE Pro Max coming-soon announcement, no download or credential collection, preserved data and real panel routing.');
}finally{dom.window.close();}
