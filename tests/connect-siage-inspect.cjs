const assert=require('node:assert/strict'),I=require('../connect/siage-inspect');
const origin='https://professor.see.pb.gov.br',uuid='11111111-2222-3333-4444-555555555555',root='/diario/minhas-turmas/listagem-turmas',classPath=root+'/turma/'+uuid;
const SECRET='PESSOA FICTÍCIA NÃO EXPORTAR';
function node(str='',options={},children={}){
 return {innerText:str,textContent:str,title:'',hidden:false,type:'',disabled:false,readOnly:false,getClientRects(){return options.visible===false?[]:[{}]},querySelectorAll(sel){return children[sel]||[]},...options};
}
const nodes=a=>a.map(t=>node(t));
function table(headers,rows=[],controls=[]){
 const tr=rows.map(r=>node('',{}, {'td':r.map(c=>typeof c==='string'?node(c):c)}));
 return node('',{}, {'th':nodes(headers),'tbody tr':tr,'tbody input':controls});
}
function inspect(path,{headings=[],labels=[],tabs=[],buttons=[],tables=[],site=origin}={}){
 global.location={origin:site,pathname:path};
 global.getComputedStyle=()=>({visibility:'visible'});
 global.document=node('',{}, {'h1,h2,h3,h4,h5':nodes(headings),'[role=tab]':nodes(tabs),'label':nodes(labels),'button':buttons.map(x=>typeof x==='string'?node(x):x),'table':tables});
 try{return I.inspectPage()}finally{delete global.location;delete global.document;delete global.getComputedStyle}
}
assert.equal(I.isPortal(origin+'/diario'),true);
for(const url of ['http://professor.see.pb.gov.br','https://professor.see.pb.gov.br.invalid','https://other.example','https://professor.see.pb.gov.br:444','https://foo@professor.see.pb.gov.br','not-a-url'])assert.equal(I.isPortal(url),false);
assert.equal(I.mayInspect(origin+'/auth'),false);assert.equal(I.mayInspect(origin+'/meus-dados'),false);assert.equal(I.mayInspect(origin+'/diario'),true);assert.equal(I.mayInspect(origin+classPath+'/frequencia'),true);
assert.deepEqual(inspect('/auth'),{version:1,state:'login'});
assert.equal(inspect('/auth/selecionar-ano-matricula').state,'login');
assert.equal(inspect('/meus-dados').state,'unsupported');
assert.equal(inspect('/diario',{site:'https://other.example'}).state,'wrong-origin');
assert.equal(inspect('/diario',{headings:['Diário']}).state,'recognized');
assert.equal(inspect('/diario',{headings:[SECRET]}).state,'incomplete');
const classHeaders=['ESCOLA','ETAPA','TURMA','TURNO','COMPONENTE CURRICULAR','TIPO OU ESTRUTURA','É SEMESTRAL?','SEMESTRE','CARGA HORÁRIA','AÇÃO'];
let r=inspect(root,{headings:['Listagem de Turmas'],tables:[table(classHeaders,[[SECRET,'Ensino Médio','Turma fictícia','Integral','Sociologia','FGB','Não','-', '2','']])]});
assert.equal(r.state,'recognized');assert.equal(r.tables[0].rowCount,1);assert.equal(JSON.stringify(r).includes(SECRET),false);assert.equal(JSON.stringify(r).includes('Turma fictícia'),false);
assert.equal(inspect(root,{headings:['Listagem de Turmas'],tables:[table(classHeaders.slice(1))]}).state,'incomplete');
assert.equal(inspect(root,{headings:['Listagem de Turmas'],tables:[table(classHeaders),table(classHeaders)]}).state,'incomplete');
const roster=table(['NOME','AÇÕES'],[[SECRET,'']]);
r=inspect(classPath,{tabs:['Visualizar Turma','Registro de Aula','Frequência',SECRET],tables:[roster]});
assert.equal(r.state,'recognized');assert.equal(r.tables[0].registrationColumn,false);assert.equal(r.tabs.includes(SECRET),false);
const lessonHeaders=['DATA','PERÍODO','MODO DE AULA','TIPO DE AULA','AÇÕES'];
r=inspect(classPath+'/registro-aula',{headings:['Registro de Aula'],tables:[table(lessonHeaders)],labels:['Data','Período','Tipo de Aula',SECRET]});
assert.equal(r.state,'recognized');assert.equal(r.route,'lesson-list');assert.equal(r.labels.includes(SECRET),false);
r=inspect(classPath+'/registro-aula/visualizar/'+uuid,{headings:['Registro de Aula'],labels:['Data','Período','Modo de Aula','Tipo de Aula','Objetos de Conhecimento','Observações',SECRET]});
assert.equal(r.state,'recognized');assert.equal(r.writeEnabled,false);assert.deepEqual(r.labels,['DATA','PERÍODO','MODO DE AULA','TIPO DE AULA','OBJETOS DE CONHECIMENTO','OBSERVAÇÕES']);
assert.equal(inspect(classPath+'/registro-aula/cadastrar',{headings:['Registro de Aula']}).state,'unsupported');
const attendHeaders=['DATA','PERÍODO','TEMPO','PRESENÇA','RESPONSÁVEL','AÇÕES'];
assert.equal(inspect(classPath+'/frequencia',{headings:['Frequência'],tables:[table(attendHeaders)]}).state,'recognized');
const controls=[node('',{type:'checkbox',disabled:true,value:SECRET,checked:true}),node('',{type:'checkbox',disabled:false,value:SECRET,checked:false})];
const matrix=table(['NOME','6º TEMPO'],[[SECRET,''],[SECRET,'']],controls);
r=inspect(classPath+'/frequencia/visualizar/'+uuid,{headings:['Frequência'],labels:['Data','Período','Tempo','Estudante'],tables:[matrix]});
assert.equal(r.state,'recognized');assert.equal(r.tables[0].controlCount,2);assert.equal(r.tables[0].disabledCount,1);assert.equal(r.tables[0].registrationColumn,false);
assert.equal(JSON.stringify(r).includes(SECRET),false);assert.equal(JSON.stringify(r).includes(uuid),false);assert.equal(JSON.stringify(r).includes('checked'),false);
assert.equal(inspect(classPath+'/frequencia/visualizar/'+uuid,{headings:['Frequência'],tables:[table(['NOME','6º TEMPO','6º TEMPO'])]}).state,'incomplete');
assert.equal(inspect(classPath+'/frequencia/cadastrar',{headings:['Frequência'],labels:['Data','Período','Tempo','Estudante'],tables:[table(['NOME'])]}).state,'recognized');
assert.equal(inspect(classPath+'/frequencia/cadastrar',{headings:['Frequência'],labels:['Data','Tempo'],tables:[matrix]}).state,'incomplete');
const gradesHeader=['TIPO DE AVALIAÇÕES','PERÍODO','SITUAÇÃO DO REGISTRO','SITUAÇÃO DA EDIÇÃO','AÇÕES'];
const action=t=>node('',{}, {'button':[node('',{title:t})]});
const gradeTable=table(gradesHeader,[['Somativas','1º Bimestre','Notas Lançadas','Sem solicitação',action('Solicitar Liberação de Edição')],['Recuperação Final','-','Pendente Lançamento','Sem solicitação',action('Registrar')],['Teste','- ',SECRET,SECRET,action(SECRET)]]);
r=inspect(classPath+'/novo-registro-avaliacoes',{headings:['Registro de Avaliações'],tables:[gradeTable]});
assert.equal(r.state,'recognized');assert.deepEqual(r.tables[0].states,{'NOTAS LANÇADAS':1,'PENDENTE LANÇAMENTO':1,other:1});assert.equal(r.tables[0].actions['SOLICITAR LIBERAÇÃO DE EDIÇÃO'],1);assert.equal(r.tables[0].actions.REGISTRAR,1);
assert.equal(JSON.stringify(r).includes(SECRET),false);
const gradeHeaders=['ESTUDANTES','1ª UNIDADE','2ª UNIDADE','3ª UNIDADE','REC GLOBAL','MÉDIA DO PERÍODO'];
r=inspect(classPath+'/novo-registro-avaliacoes/visualizar/'+uuid,{headings:['Registro de Avaliação e Notas'],tables:[table(gradeHeaders,[[SECRET,'7','8','9','6','8']], [node('',{type:'text',value:'7.0',disabled:true}),node('',{type:'text',value:'8.0',readOnly:true})])]});
assert.equal(r.state,'recognized');assert.equal(r.tables[0].disabledCount,2);assert.equal(r.tables[0].registrationColumn,false);assert.equal(JSON.stringify(r).includes('7.0'),false);assert.equal(JSON.stringify(r).includes(uuid),false);
assert.equal(inspect(classPath+'/novo-registro-avaliacoes/visualizar/'+uuid,{headings:['Registro de Avaliação e Notas'],tables:[table(gradeHeaders.slice(0,-1))]}).state,'incomplete');
assert.equal(inspect(classPath+'/novo-registro-avaliacoes/editar/'+uuid,{headings:['Registro de Avaliação e Notas']}).state,'unsupported');
const manifest=require('../connect/manifest.json');assert.deepEqual(manifest.permissions,['activeTab','scripting']);assert.equal(manifest.host_permissions,undefined);assert.equal(manifest.content_scripts,undefined);assert.equal(manifest.background,undefined);
const fs=require('node:fs'),source=fs.readFileSync(require.resolve('../connect/siage-inspect'),'utf8');
assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB|cookie)\b/);
assert.doesNotMatch(source,/\.value\b|\.checked\b|\.click\(|\.submit\(|\.dispatchEvent\(/);
console.log('Reconhecimento do SIAGE: testes de estrutura, bloqueio e minimização de dados aprovados.');
