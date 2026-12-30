const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const pages=['index.html','notas.html','provas.html','estudante.html','cadastro-professor.html','gabaritos.html'];
test('visual identity is a final independent stylesheet on all six live pages',()=>{
  for(const page of pages){
    const head=read(page).split('</head>')[0];
    const sheets=[...head.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(sheets.at(-1),'./eduqr-visual.css?v=178',page);
  }
});
test('new visual declarations are screen-only with no geometry or optical surface selectors',()=>{
  const css=read('eduqr-visual.css').replace(/\/\*[\s\S]*?\*\//g,'').replace(/@font-face\s*\{[^}]*\}/g,'').trim();
  assert.match(css,/^@media screen\s*\{/);
  let depth=0; for(let i=0;i<css.length;i++){
    if(css[i]==='{')depth++;
    if(css[i]==='}')depth--;
    if(i>css.indexOf('{')&&depth===0)assert.equal(i,css.length-1);
  }
  assert.equal(depth,0);
  assert.doesNotMatch(css,/(?:^|[;{])\s*(?:display|position|grid-template-columns|grid-template-rows|flex-direction|width|height|padding|margin|transform|filter)\s*:/m);
  assert.doesNotMatch(css,/(?:#cameraGuide|#reader|\bcanvas\b|\bvideo\b|\.qr\b|\.card-access\b)/);
});
test('offline cache includes both local fonts and the new style',()=>{
  const cache=read('sw.js');
  for(const file of ['eduqr-visual.css','fonts/Inter-Regular.woff','fonts/Inter-Bold.woff']){
    assert.ok(cache.includes("'./"+file+"'"),file);
    assert.ok(fs.statSync(path.join(root,file)).size>100,file);
  }
  assert.match(cache,/v180-resumo-descritivo/);
  assert.ok(fs.existsSync(path.join(root,'fonts/OFL-Inter.txt')));
});
