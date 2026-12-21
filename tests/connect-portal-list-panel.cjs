const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),P=require('../connect/portal-list'),L=require('../connect/class-links');
function node(tag){return {tagName:tag.toUpperCase(),children:[],value:'',checked:false,disabled:false,textContent:'',parent:null,files:[],get isConnected(){return this.root||!!this.parent?.isConnected},append(...items){for(const x of items){if(typeof x==='object')x.parent=this;this.children.push(x)}},replaceChildren(...items){this.children.forEach(x=>{if(typeof x==='object')x.parent=null});this.children=[];this.append(...items)},setAttribute(k,v){this[k]=v}}}
const host=node('div');host.root=true;
const walk=e=>[e,...(e.children||[]).filter(x=>typeof x==='object').flatMap(walk)];
const find=(tag,txt)=>{const x=walk(host).find(e=>e.tagName===tag.toUpperCase()&&e.textContent===txt);assert.ok(x,txt);return x};
const id='11111111-2222-3333-4444-555555555555',link={year:2027,confirmed:true,local:{className:'1 A',subject:'Sociologia'},remote:{classId:id,school:'Fictícia',stage:'EM',className:'1 A',shift:'Integral',subject:'Sociologia',structure:'FGB',semester:'anual'}},pairs=[link.local],m=new Map(),localStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
L.save(localStorage,'test',L.add(L.empty(),link.local,link.remote,2027,true,pairs),0);
const s={year:2027,period:'1',date:'2027-03-02',slot:1,...link.local},forecast=[{...s,scope:s},{...s,slot:2,scope:{...s,slot:2}},{...s,date:'2027-03-01',scope:{...s,date:'2027-03-01'}}];
const C={date:()=> '2027-03-03',period:()=> '1'};
const ctx={ConnectPortalList:P,ConnectClassLinks:L,SchoolCalendar:C,localStorage,document:{createElement:node},user:{id:'test'}};
const mount=vm.runInNewContext(fs.readFileSync(require.resolve('../connect/portal-list-panel.js'),'utf8')+'\nmountConnectPortalList',ctx);
mount(host,'test',()=>forecast,()=>pairs);
const consent=find('label','Confirmo que são recortes de homologação autorizados.').children[0],file=find('label','Arquivo de recorte SIAGE').children[0];
const make=(kind,rows,at='2027-03-03T12:00:00.000Z')=>P.capture({version:1,state:'captured',writeEnabled:false,kind,rows},link,at);
const load=async p=>{const text=JSON.stringify(p);file.files=[{size:text.length,text:()=>Promise.resolve(text)}];await file.onchange()};
(async()=>{
 assert.equal(file.disabled,true);consent.checked=true;consent.onchange();assert.equal(file.disabled,false);
 await load(make('attendance',[{date:s.date,period:'1',slot:1}]));
 find('td','Visto neste recorte');find('td','Não visto neste recorte');find('td','Fora do intervalo visível');
 await load(make('lessons',[{date:s.date,period:'1',slot:null}]));
 assert.equal(walk(host).filter(e=>e.textContent==='1 registro(s) na data · horário não confirmado').length,2);
 await load(make('attendance',[{date:s.date,period:'1',slot:2}],'2027-03-02T12:00:00.000Z'));
 find('p','Já existe recorte mais recente desta listagem.');
 await load({...make('attendance',[{date:s.date,period:'1',slot:2}]),classId:'22222222-2222-3333-4444-555555555555'});
 find('p','O recorte não corresponde ao vínculo ativo desta turma e disciplina.');
 consent.checked=false;consent.onchange();assert.equal(file.disabled,true);assert.ok(!walk(host).some(x=>x.textContent==='Visto neste recorte'));
 assert.equal(m.size,1); // somente o vínculo preexistente
 console.log('Painel: importação, correspondência, recorte desatualizado, limpeza e ausência de persistência aprovados (DOM simulado).');
})().catch(e=>{console.error(e);process.exitCode=1});
