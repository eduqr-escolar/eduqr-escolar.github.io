// Run with jsdom 26.1.0: node tests/siage-shortcut.cjs (or EDUQR_JSDOM).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const dom=new JSDOM('<div id="view"></div>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
const host=w.document.getElementById('view'),saved={'eduqr-siage-2026:teacher-a':'{"plan":{"1:1":"Conteúdo salvo"}}','eduqr-siage-2026:teacher-b':'invalid private data','eduqr-connect-id':'extension-id'};
Object.entries(saved).forEach(([key,value])=>w.localStorage.setItem(key,value));
try{
 w.eval(fs.readFileSync(path.join(__dirname,'../siage-shortcut.js'),'utf8'));
 const blocked=new Proxy({},{get(){throw Error('The placeholder must not access stored planning.');}});
 w.EduQRSiageShortcut.mount({host,storage:blocked});
 assert.equal(host.querySelector('h2').textContent,'SIAGE · EduQR Connect');
 assert.match(host.textContent,/Versão 0\.9\.7/);assert.ok(!host.textContent.includes('Em construção'));
 assert.equal(host.querySelectorAll('a').length,2);
 const archive=host.querySelector('a[download]');assert.equal(archive.download,'EduQR-Connect-0.9.7.zip');assert.match(archive.href,/downloads\/EduQR-Connect-0\.9\.7\.zip$/);
 const portal=host.querySelector('a[target="_blank"]');assert.equal(portal.href,'https://professor.see.pb.gov.br/auth');assert.equal(portal.target,'_blank');assert.equal(portal.rel,'noopener noreferrer');
 assert.equal(host.querySelectorAll('button,input,select,textarea').length,0);assert.equal(host.querySelectorAll('details').length,1);assert.equal(host.querySelectorAll('ol').length,2);assert.equal(host.querySelectorAll('li').length,8);
 assert.match(host.textContent,/mesma pasta/);assert.match(host.textContent,/Clique uma vez/);assert.match(host.textContent,/Frequência e lançamento de notas ainda não estão incluídos/);
 Object.entries(saved).forEach(([key,value])=>assert.equal(w.localStorage.getItem(key),value));
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),start=html.indexOf('function siageShortcut(){'),end=html.indexOf('async function switchPanelMode',start);
 let disconnects=0;w.EduQRSiageLive={disconnect:()=>disconnects++};w.download=()=>{};
 w.eval("var user={id:'teacher-a'},uiPrefs={panelMode:'siage'},page='Painel';var $=id=>document.getElementById(id);"+html.slice(start,end));
 w.panelView();assert.equal(disconnects,1);assert.equal(host.querySelectorAll('a').length,2);assert.match(host.textContent,/0\.9\.7/);assert.ok(!host.textContent.includes('Em construção'));assert.equal(host.querySelector('#siageMenu'),null);
 Object.entries(saved).forEach(([key,value])=>assert.equal(w.localStorage.getItem(key),value));
 console.log('PASS: SIAGE release 0.9.7, archive/official links, installation/update/use instructions, no credential collection on site, preserved planning and real panel routing.');
}finally{dom.window.close();}
