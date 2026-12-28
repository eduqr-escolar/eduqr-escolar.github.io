// NODE_PATH pointing to jsdom 26.1.0: node tests/appearance.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const root=path.join(__dirname,'..'),script=fs.readFileSync(path.join(root,'appearance.js'),'utf8');
function open(saved,html=fs.readFileSync(path.join(root,'index.html'),'utf8')){
 const dom=new JSDOM(html,{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
 if(saved)w.localStorage.setItem('eduqr-appearance-v1',saved);
 for(const [k,v] of Object.entries({'eduqr-v1':'{"students":[{"id":"a"}],"records":{"a":8}}','eduqr-ui:teacher-a':'{"page":"Painel"}','eduqr-siage-2026:teacher-a':'{"plan":{"1":"conteúdo"}}'}))w.localStorage.setItem(k,v);
 w.eval(script);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
 return {dom,w,d:w.document};
}
{
 const {dom,w,d}=open(),button=d.getElementById('teacherAppearanceButton');
 const before=Object.fromEntries(Object.keys(w.localStorage).map(k=>[k,w.localStorage.getItem(k)]));
 const input=d.createElement('input');input.value='Conteúdo em edição';d.body.append(input);
 const check=d.createElement('input');check.type='checkbox';check.checked=true;d.body.append(check);
 const status=d.getElementById('appUpdateStatus');status.textContent='Estado preservado';
 assert.equal(d.documentElement.dataset.eduqrTheme,'light');assert.equal(button.getAttribute('aria-pressed'),'false');
 button.click();assert.equal(d.documentElement.dataset.eduqrTheme,'dark');assert.equal(button.getAttribute('aria-label'),'Ativar modo claro');assert.equal(button.title,'Ativar modo claro');assert.equal(button.getAttribute('aria-pressed'),'true');assert.ok(button.querySelector('circle'));assert.equal(w.localStorage.getItem('eduqr-appearance-v1'),'dark');
 button.click();assert.equal(d.documentElement.dataset.eduqrTheme,'light');assert.equal(button.getAttribute('aria-label'),'Ativar modo escuro');assert.equal(button.getAttribute('aria-pressed'),'false');assert.equal(button.querySelector('circle'),null);
 assert.equal(input.value,'Conteúdo em edição');assert.equal(check.checked,true);assert.equal(status.textContent,'Estado preservado');
 for(const [k,v] of Object.entries(before))assert.equal(w.localStorage.getItem(k),v);
 w.dispatchEvent(new w.StorageEvent('storage',{key:'eduqr-appearance-v1',newValue:'dark'}));assert.equal(d.documentElement.dataset.eduqrTheme,'dark');
 w.dispatchEvent(new w.StorageEvent('storage',{key:'eduqr-v1',newValue:'light'}));assert.equal(d.documentElement.dataset.eduqrTheme,'dark');
 w.dispatchEvent(new w.StorageEvent('storage',{key:'eduqr-appearance-v1',newValue:null}));assert.equal(d.documentElement.dataset.eduqrTheme,'light');
 assert.equal(d.querySelectorAll('#teacherAppearanceButton').length,1);assert.ok(d.getElementById('teacherSettingsButton'));assert.ok(d.getElementById('appUpdate'));
 dom.window.close();
}
for(const page of ['index.html','notas.html','provas.html','cadastro-professor.html','estudante.html','gabaritos.html']){
 const html=fs.readFileSync(path.join(root,page),'utf8');assert.match(html,/appearance\.css\?v=145/);assert.match(html,/appearance\.js\?v=145/);assert.ok(html.indexOf('appearance.js')<html.indexOf('</head>'));
 const {dom,d}=open('dark',html);assert.equal(d.documentElement.dataset.eduqrTheme,'dark');dom.window.close();
}
{
 const dom=new JSDOM('<button id="teacherAppearanceButton"></button>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window;
 Object.defineProperty(w,'localStorage',{get(){throw Error('Storage unavailable');}});w.eval(script);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
 w.document.getElementById('teacherAppearanceButton').click();assert.equal(w.document.documentElement.dataset.eduqrTheme,'dark');dom.window.close();
}
{
 const css=fs.readFileSync(path.join(root,'appearance.css'),'utf8'),dom=new JSDOM('<style>'+css+'</style>');
 const rules=dom.window.document.styleSheets[0].cssRules;assert.equal(rules.length,1);assert.equal(rules[0].conditionText,'screen');
 for(const rule of rules[0].cssRules){assert.ok(rule.selectorText.includes('teacherAppearanceButton')||rule.selectorText.includes('data-eduqr-theme="dark"'));assert.doesNotMatch(rule.selectorText,/\b(video|canvas)\b/);assert.doesNotMatch(rule.style.cssText,/\b(filter|transform)\s*:/);}
 assert.match(css,/\.qr,\.qr small,\.card-access,\.card-access small\)\{background:#fff;color:#173b58\}/);
 const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');assert.ok(sw.includes("'./appearance.css'"));assert.ok(sw.includes("'./appearance.js'"));
 dom.window.close();
}
console.log('PASS: appearance toggle, persistence, navigation pages, storage events/failure, accessible state, preserved records/edits, screen-only CSS and unchanged optical surfaces.');
