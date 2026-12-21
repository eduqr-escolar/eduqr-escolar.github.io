const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),api=require('../connect/siage-inspect');
const node=()=>({textContent:'',children:[],disabled:false,replaceChildren(){this.children=[]},append(...c){this.children.push(...c)}});
const elems={inspectSiage:node(),siageStatus:node(),siageDetails:node()};
let url='https://professor.see.pb.gov.br/auth',queries=0,injections=0;
const sample={version:1,state:'recognized',route:'grade-list',headings:[],labels:[],tabs:[],buttons:[],tables:[{kind:'grades',headers:['PERÍODO'],states:{'NOTAS LANÇADAS':4,'PENDENTE LANÇAMENTO':1},actions:{'SOLICITAR LIBERAÇÃO DE EDIÇÃO':4}}],writeEnabled:false};
const context={ConnectSiageInspect:api,document:{getElementById:id=>elems[id],createElement:node,createTextNode:x=>x},chrome:{tabs:{query:async()=>{queries++;return [{id:42,url}]}},scripting:{executeScript:async options=>{injections++;assert.deepEqual(JSON.parse(JSON.stringify(options.target)),{tabId:42});assert.equal(options.func,api.inspectPage);return [{result:sample}]}}}};
vm.runInNewContext(fs.readFileSync(require.resolve('../connect/siage-inspect-ui.js'),'utf8'),context);
(async()=>{
 assert.equal(queries,0);assert.equal(injections,0);
 await elems.inspectSiage.onclick();assert.equal(injections,0);assert.match(elems.siageStatus.textContent,/Entre no SIAGE/);
 url='https://example.com/diario';await elems.inspectSiage.onclick();assert.equal(injections,0);assert.match(elems.siageStatus.textContent,/portal oficial/);
 url='https://professor.see.pb.gov.br/diario/minhas-turmas/listagem-turmas';await elems.inspectSiage.onclick();assert.equal(injections,1);assert.match(elems.siageStatus.textContent,/Estrutura reconhecida/);
 assert.equal(elems.inspectSiage.disabled,false);assert.match(JSON.stringify(elems.siageDetails),/Nenhum lançamento/);
 console.log('12 verificações de interação da extensão aprovadas (Chrome e DOM simulados).');
})().catch(e=>{console.error(e);process.exitCode=1});
