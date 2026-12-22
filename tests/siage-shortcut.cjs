// Run with jsdom 26.1.0: node tests/siage-shortcut.cjs (or EDUQR_JSDOM).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const code=fs.readFileSync(path.join(__dirname,'../siage-shortcut.js'),'utf8');
const dom=new JSDOM('<div id="view"></div>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
w.eval(code);const api=w.EduQRSiageShortcut,store=w.localStorage,host=w.document.getElementById('view'),downloads=[];
let current=true;
const a={plan:{'1:1':'Conteúdo de 2026'},attendanceDrafts:[{date:'2026-12-14',time:'3',absences:['Estudante A']}],schedule:[]},b={plan:{'2:1':'Conteúdo de 2027'},customField:{preserve:true}};
const saved={
 'eduqr-siage-2026:teacher-a':JSON.stringify(a),'eduqr-siage-2027:teacher-a':JSON.stringify(b),
 'eduqr-siage-2026:teacher-b':'invalid private data','eduqr-connect-id':'extension-id','eduqr-siage-2026:other:teacher-a':'invalid wrong key'
};Object.entries(saved).forEach(([k,v])=>store.setItem(k,v));
const mount=()=>api.mount({host,owner:'teacher-a',storage:store,isCurrent:()=>current,download:(name,text,type)=>downloads.push({name,data:JSON.parse(text),type})});
try{
 mount();assert.match(host.textContent,/no computador/);assert.match(host.textContent,/0\.7\.1/);
 assert.equal(host.querySelector('a').href,'https://professor.see.pb.gov.br/auth');assert.equal(host.querySelector('a').rel,'noopener noreferrer');
 assert.equal(host.querySelectorAll('a')[1].download,'EduQR-Connect-0.7.1.zip');assert.match(host.querySelectorAll('a')[1].href,/downloads\/EduQR-Connect-0\.7\.1\.zip$/);
 assert.equal(host.querySelectorAll('input').length,0);assert.ok(!host.textContent.includes('Código temporário'));assert.ok(!host.textContent.includes('Conectar'));
 assert.equal(host.querySelector('ol').children.length,5);assert.match(host.textContent,/mesma pasta/);
 host.querySelector('button').click();assert.equal(downloads.length,1);assert.equal(downloads[0].data.version,2);assert.equal(downloads[0].data.owner,'teacher-a');assert.equal(downloads[0].data.years.length,2);
 assert.deepEqual(downloads[0].data.years.map(r=>r.year),[2026,2027]);assert.deepEqual(downloads[0].data.years[0].data,a);assert.deepEqual(downloads[0].data.years[1].data,b);
 assert.ok(!JSON.stringify(downloads).includes('teacher-b'));assert.equal(downloads[0].name,'EduQR-SIAGE-backup-completo.json');
 host.querySelector('select').value='2026';host.querySelector('button').click();assert.deepEqual(downloads[1].data,{version:1,year:2026,owner:'teacher-a',data:a});assert.equal(downloads[1].name,'eduqr-siage-2026.json');
 current=false;host.querySelector('button').click();assert.equal(downloads.length,2);assert.match(host.textContent,/perfil ou a tela mudou/);current=true;
 const stale=host.querySelector('button');host.replaceChildren();stale.click();assert.equal(downloads.length,2);
 Object.entries(saved).forEach(([k,v])=>assert.equal(store.getItem(k),v));
 store.setItem('eduqr-siage-2026:teacher-a','invalid');mount();assert.equal(host.querySelector('button').disabled,true);assert.match(host.textContent,/preservados neste navegador/);assert.equal(store.getItem('eduqr-siage-2026:teacher-a'),'invalid');
 store.clear();mount();assert.equal(host.querySelector('button').disabled,true);assert.match(host.textContent,/Nenhum dado SIAGE/);
 assert.equal(api.collect(store,null).length,0);
 // The real panel route must open the shortcut and discard its previous paired session.
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const start=html.indexOf('function siageShortcut(){'),end=html.indexOf('async function switchPanelMode',start),route=html.slice(start,end);
 let disconnects=0;
 w.EduQRSiageLive={disconnect:()=>disconnects++};w.download=()=>{};
 w.eval(`var user={id:'teacher-a'},uiPrefs={panelMode:'siage'},page='Painel';var $=id=>document.getElementById(id);`+route);
 w.panelView();assert.equal(disconnects,1);assert.ok(host.querySelector('.siage-shortcut'));assert.equal(host.querySelector('#siageLiveCode'),null);assert.equal(host.querySelector('#siageMenu'),null);
 console.log('PASS: SIAGE shortcut, portal and package links, installation instructions, full and per-year backups, profile isolation, stale views, malformed storage, unchanged originals and real panel routing.');
}finally{dom.window.close();}
