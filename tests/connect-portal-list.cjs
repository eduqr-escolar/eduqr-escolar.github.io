const assert=require('node:assert/strict'),P=require('../connect/portal-list');
const origin='https://professor.see.pb.gov.br',id='11111111-2222-3333-4444-555555555555',base='/diario/minhas-turmas/listagem-turmas/turma/'+id,secret='DADO FICTÍCIO PRIVADO';
const link={year:2027,confirmed:true,local:{className:'1 A',subject:'Sociologia'},remote:{classId:id}};
function node(text='',attrs={},children={}){return {innerText:text,textContent:text,hidden:false,getClientRects:()=>[{}],querySelectorAll:s=>children[s]||[],...attrs}}
const nodes=a=>a.map(t=>node(t)),table=(headers,rows)=>node('',{}, {'th':nodes(headers),'tbody tr':rows.map(r=>node('',{}, {'td':nodes(r)}))});
function read(path,headers,rows,options={}){
 global.location={origin:options.origin||origin,pathname:path};global.getComputedStyle=()=>({visibility:'visible'});
 global.document=node('',{}, {'a[href]':[node('Ano Letivo: '+(options.year||2027)+' - '+secret,{href:origin+'/auth/selecionar-ano-matricula'})],'[role=tab]':nodes(['Visualizar turma','Registro de aula','Registro de avaliações','Frequência']),'h1,h2,h3,h4,h5':nodes([path.endsWith('frequencia')?'Frequência':'Registro de aula']),'table':[table(headers,rows)]});
 try{return P.readPage(id,2027)}finally{delete global.location;delete global.document;delete global.getComputedStyle}
}
const ah=['DATA','PERÍODO','TEMPO','PRESENÇA','RESPONSÁVEL','AÇÕES'],lh=['DATA','PERÍODO','MODO DE AULA','TIPO DE AULA','AÇÕES'];
const ar=[['02/03/2027','1º Bimestre','2º Tempo',secret,secret,secret]],lr=[['02/03/2027','1º Bimestre',secret,secret,secret]];
let r=read(base+'/frequencia',ah,ar);assert.equal(r.state,'captured');assert.deepEqual(r.rows,[{date:'2027-03-02',period:'1',slot:2}]);assert.ok(!JSON.stringify(r).includes(secret));
const p=P.capture(r,link,'2027-03-03T12:00:00.000Z');
const C={date:()=> '2027-03-03',period:()=> '1'},s={year:2027,period:'1',className:'1 A',subject:'Sociologia',date:'2027-03-02',slot:2};
assert.deepEqual(P.check(p,link,C),p);assert.equal(P.compare(p,s).state,'seen');assert.equal(P.compare(p,{...s,slot:1}).state,'not-seen');assert.equal(P.compare(p,{...s,className:'2 A'}).state,'unchecked');assert.equal(P.compare(p,{...s,date:'2027-03-01'}).state,'outside-range');
assert.equal(P.compare({...p,rows:[...p.rows,...p.rows]},s).state,'multiple');
const l=P.capture(read(base+'/registro-aula',lh,lr),link,'2027-03-03T12:00:00.000Z');
assert.equal(P.compare(l,s).state,'date-only');assert.equal(P.compare(l,{...s,slot:1}).state,'date-only');
assert.equal(read(base+'/frequencia',ah,[],{}).state,'empty-unverified');
assert.equal(read(base+'/frequencia',ah,[['Carregando']]).state,'row-unverified');
assert.equal(read(base+'/frequencia',ah,[['02/03/2027','1º Bimestre','2º e 3º tempos','','','']]).state,'row-unverified');
assert.equal(read(base+'/frequencia',ah,[['31/02/2027','1º Bimestre','2º Tempo','','','']]).state,'row-unverified');
assert.equal(read(base+'/frequencia',ah,ar,{year:2026}).state,'year-unverified');
assert.equal(read(base+'/frequencia',ah,ar,{origin:'https://example.com'}).state,'wrong-origin');
assert.equal(read(base.replace(id,'22222222-2222-3333-4444-555555555555')+'/frequencia',ah,ar).state,'class-mismatch');
assert.equal(read(base+'/frequencia/cadastrar',ah,ar).state,'unsupported');
assert.equal(read(base+'/frequencia',ah.slice(1),ar).state,'layout-unverified');
assert.throws(()=>P.check(p,{...link,remote:{classId:'22222222-2222-3333-4444-555555555555'}},C));
assert.throws(()=>P.check(p,link,{...C,date:()=> '2027-03-01'}));
assert.throws(()=>P.check(p,link,{...C,period:()=> '2'}));
assert.throws(()=>P.validate({...p,rows:[{date:s.date,period:'1',slot:null}]}));
assert.throws(()=>P.validate({...l,rows:[{date:s.date,period:'1',slot:2}]}));
assert.throws(()=>P.validate({...p,rows:[]}));
const source=P.readPage.toString();assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB|cookie)\b|\.value\b|\.checked\b|\.click\(|\.submit\(/);
console.log('Recorte SIAGE: consulta limitada a data, período e tempo, escopo e comparações aprovados.');
