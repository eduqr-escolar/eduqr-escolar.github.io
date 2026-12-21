const assert=require('node:assert/strict'),L=require('../connect/class-links'),V=require('../connect/class-link-verify');
const origin='https://professor.see.pb.gov.br',path='/diario/minhas-turmas/listagem-turmas/turma/',a='11111111-2222-3333-4444-555555555555',b='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const local={className:'1ª Série A',subject:'Sociologia'},local2={className:'1ª Série B',subject:'Sociologia'},pairs=[local,local2];
const remote={classId:a,school:'Escola fictícia',stage:'Ensino Médio',className:'1ª A Administração',shift:'Integral',subject:'Sociologia',structure:'Formação Geral Básica',semester:'anual'};
const remote2={...remote,classId:b,className:'1ª B Administração'};
assert.equal(L.parseClassUrl(origin+path+a+'/registro-aula'),a);
assert.equal(L.parseClassUrl(origin+path+b.toUpperCase()+'/frequencia/'),b);
assert.equal(L.parseClassUrl(origin+path+a),a);
for(const url of [origin+'/auth',origin+path+a+'?token=ficticio',origin+path+a+'#test',origin+path+a+'/registro-aula/visualizar/'+b,'https://other.example'+path+a,'http://professor.see.pb.gov.br'+path+a,origin+path+'not-a-uuid','https://x@professor.see.pb.gov.br'+path+a])assert.throws(()=>L.parseClassUrl(url));
const empty=L.empty(),first=L.add(empty,local,remote,2027,true,pairs);assert.equal(first.revision,1);assert.equal(empty.links.length,0);assert.equal(first.links[0].local.className,local.className);
assert.deepEqual(L.find(first,{...local,year:2027},pairs),first.links[0]);
assert.equal(L.find(first,{...local,year:2026},pairs),null);
assert.equal(L.find(first,{...local,year:2027},[local2]),null);
assert.equal(L.find(first,{...local,year:2027},[{...local,subject:'Geografia'}]),null);
assert.equal(L.active(first.links[0],[local,{...local,className:'1ª série a'}]),false);
assert.throws(()=>L.add(first,local,remote2,2027,true,pairs));
assert.throws(()=>L.add(first,local2,{...remote},2027,true,pairs));
assert.throws(()=>L.add(first,local2,{...remote,classId:b},2027,true,pairs)); // contexto duplicado com UUID diferente
assert.throws(()=>L.add(empty,local,{...remote,subject:'Geografia'},2027,true,pairs));
assert.throws(()=>L.add(empty,local,remote,2026,true,pairs));assert.throws(()=>L.add(empty,local,remote,2027,false,pairs));
assert.throws(()=>L.add(empty,local,remote,2027,true,[local2]));
assert.throws(()=>L.add(empty,local,{...remote,semester:'3'},2027,true,pairs));
assert.throws(()=>L.add(empty,local,{...remote,school:''},2027,true,pairs));
assert.throws(()=>L.add(empty,local,{...remote,classId:'invalid'},2027,true,pairs));
assert.equal(L.add(empty,local,{...remote,subject:' SOCIOLOGIA '.trim()},2027,true,pairs).links[0].remote.subject,'SOCIOLOGIA');
const second=L.add(first,local2,remote2,2027,true,pairs);assert.equal(second.links.length,2);assert.equal(second.revision,2);
const removed=L.remove(second,local);assert.equal(removed.links.length,1);assert.equal(removed.revision,3);assert.throws(()=>L.remove(removed,local));
const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
assert.deepEqual(L.load(storage,'fict-a'),empty);L.save(storage,'fict-a',first,0);assert.deepEqual(L.load(storage,'fict-a'),first);assert.deepEqual(L.load(storage,'fict-b'),empty);assert.throws(()=>L.save(storage,'fict-a',first,0));assert.throws(()=>L.save(storage,'fict-a',removed,1));L.save(storage,'fict-a',second,1);
const file=L.exportLink(first.links[0]);assert.deepEqual(L.importLink(JSON.stringify(file)),first.links[0]);assert.equal(JSON.stringify(file).includes('fict-a'),false);
assert.throws(()=>L.importLink('invalid'));assert.throws(()=>L.importLink(' '.repeat(16385)));assert.throws(()=>L.importLink(JSON.stringify({...file,format:'invalid'})));assert.throws(()=>L.importLink(JSON.stringify({...file,link:{...file.link,confirmed:false}})));
const privateText='docente fictício 123456';
function verify(p,{year='2027',tabs=['Visualizar Turma','Registro de Aula','Registro de Avaliações','Frequência'],site=origin,anchors}={}){
 global.location={origin:site,pathname:p};global.getComputedStyle=()=>({visibility:'visible'});
 const node=(text,href)=>({innerText:text,href,hidden:false,getClientRects:()=>[{}]});
 global.document={querySelectorAll:selector=>selector==='a[href]'?(anchors??[node('Ano Letivo: '+year+' - '+privateText,origin+'/auth/selecionar-ano-matricula')]):tabs.map(t=>node(t))};
 try{return V.comparePage(a,2027)}finally{delete global.location;delete global.document;delete global.getComputedStyle}
}
let r=verify(path+a+'/registro-aula');assert.deepEqual(r,{version:1,state:'route-match',writeEnabled:false});
assert.equal(JSON.stringify(r).includes(a),false);assert.equal(JSON.stringify(r).includes(privateText),false);
assert.equal(verify(path+b).state,'class-mismatch');assert.equal(verify(path+a,{year:'2026'}).state,'year-mismatch');assert.equal(verify(path+a,{anchors:[]}).state,'year-unverified');
assert.equal(verify(path+a,{tabs:['Visualizar Turma']}).state,'layout-unverified');
assert.equal(verify(path+a+'/registro-aula/visualizar/'+b).state,'unsupported');
assert.equal(verify('/auth').state,'unsupported');assert.equal(verify(path+a,{site:'https://other.example'}).state,'wrong-origin');
const src=require('node:fs').readFileSync(require.resolve('../connect/class-link-verify'),'utf8');assert.doesNotMatch(src,/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB|cookie)\b/);assert.doesNotMatch(src,/\.value\b|\.checked\b|\.click\(|\.submit\(|\.dispatchEvent\(/);
console.log('Vínculos de turmas: testes de validação, conflitos, isolamento, exportação e conferência aprovados.');
