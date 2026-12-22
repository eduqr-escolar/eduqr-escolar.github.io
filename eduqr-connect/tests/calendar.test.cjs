const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const C=require('../core.js'),E=require('../connect.js');
const year=2026,now=Date.parse('2026-12-21T12:00:00Z'),scope='local-scope';
const periods=[
 {number:1,start:'2026-02-10',end:'2026-04-23'},
 {number:2,start:'2026-04-24',end:'2026-07-20'},
 {number:3,start:'2026-07-24',end:'2026-10-05'},
 {number:4,start:'2026-10-06',end:'2026-12-18'}
];
const cls={school:'Escola Teste',label:'1ª Série B',subject:'Sociologia',weekly:2};
const {ws}=C.merge(null,{year,scope,classes:[cls]},now),id=C.classKey(year,cls),c=ws.classes[id];
const days={'2026-02-09':'regular','2026-02-10':'regular','2026-07-21':'special','2026-12-14':'regular','2026-12-15':'special','2026-12-16':'special','2026-12-17':'special','2026-12-18':'special','2026-12-19':'special','2026-12-20':'special','2026-12-21':'special','2026-12-22':'special','2026-12-23':'regular','2026-12-24':'special'};
const kinds={'2026-12-15':'holiday','2026-12-16':'recess','2026-12-18':'boundary','2026-12-19':'weekend','2026-12-20':'vacation','2026-12-22':'recovery','2026-12-24':'event'};
c.calendar={checkedAt:now,periods,days,dayKinds:kinds,legendKinds:['holiday','recess','recovery','weekend','vacation','boundary']};
c.lessons={startedAt:now,total:0,pages:{1:[]}};c.attendance={startedAt:now,total:0,pages:{1:[]}};
const schedule=Array.from({length:7},(_,weekday)=>({year,scope,classId:id,weekday,time:'2'}));
const evalDate=(date,t=now,today='2026-12-24')=>C.evaluate(ws,schedule,date,date,t,today)[0];
assert.equal(C.verifiedPeriods(c.calendar,year).length,4);
assert.equal(evalDate('2026-02-09').lesson,'excluded');
assert.equal(evalDate('2026-02-10').lesson,'pending');
assert.equal(evalDate('2026-07-21').lesson,'excluded');
assert.equal(evalDate('2026-12-14').lesson,'pending');
assert.equal(evalDate('2026-12-14').attendance,'pending');
for(const day of [15,16,19,20,21,23])assert.ok(C.isExcluded(evalDate('2026-12-'+day)),day);
assert.equal(evalDate('2026-12-21').calendarException,true);
assert.match(evalDate('2026-12-21').calendarReason,/Após o último período letivo regular/);
for(const day of [17,18,22,24])assert.equal(evalDate('2026-12-'+day).lesson,'calendar-review',day);
assert.match(evalDate('2026-12-22').calendarReason,/Recuperação/);
assert.equal(evalDate('2026-12-22',now,'2026-12-21'),undefined);
assert.equal(evalDate('2026-12-21',now+C.TTL).lesson,'unknown');
const grant=E.makeGrant(ws,'a'.repeat(24),now),ref=Object.keys(grant.refs)[0];
const detail=E.details(ws,schedule,grant,{from:'2026-12-14',to:'2026-12-24',ref},now,'2026-12-24');
assert.equal(detail.summary.excluded,6);assert.equal(detail.summary.excludedSpecial,1);assert.equal(detail.summary.unverified,4);assert.equal(detail.summary.lessonPending,1);assert.equal(detail.summary.attendancePending,1);
assert.equal(detail.rows.find(r=>r.date==='2026-12-21').lesson,'excluded');
assert.equal(detail.rows.find(r=>r.date==='2026-12-22').lesson,'calendar-review');
assert.equal(detail.rows.find(r=>r.date==='2026-12-15').calendarReason,'Feriado');
assert.equal(detail.summary.weeklySlotsSaved,7);
assert.ok(!JSON.stringify(detail).includes(scope));
assert.equal(E.createDraft(ws,schedule,[],grant,{ref,date:'2026-12-21',content:'Teste',method:'Aula dialogada',mode:'Aula'},'draft',now,'2026-12-24').ok,false);
// Positive official evidence on an excluded/special date must remain visible.
c.lessons={startedAt:now,total:1,pages:{1:[{date:'2026-12-15'}]}};
assert.equal(evalDate('2026-12-15').lesson,'registered');assert.equal(evalDate('2026-12-15').attendance,'calendar-review');
c.calendar.periods=periods.slice(0,3);
assert.equal(evalDate('2026-12-14').lesson,'unknown');
assert.equal(evalDate('2026-12-21').lesson,'calendar-review');
assert.equal(evalDate('2026-12-16').lesson,'excluded'); // explicit named recess, even if period table is incomplete
c.calendar.periods=periods;
c.calendar.dayKinds['2026-12-23']='instructional';
assert.equal(evalDate('2026-12-23').lesson,'calendar-review'); // evidence of a day letivo outside the period must be checked
delete c.calendar.dayKinds['2026-12-23'];
c.calendar.days['2026-12-12']='regular'; // Saturday explicitly marked instructional, not blindly discarded.
assert.equal(evalDate('2026-12-12').lesson,'pending');
// Calendar dates/colour discrimination from rendered legend, never fixed RGB assumptions.
const htmlTable=(headers,rows)=>'<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const swatch=(color,label)=>'<div class="legend"><div style="background-color:'+color+';width:18px;height:18px"></div><span>'+label+'</span></div>';
const colors={holiday:'rgb(3, 70, 160)',recess:'rgb(27, 70, 20)',recovery:'rgb(207, 32, 140)',ambiguous:'rgb(100, 100, 100)',unknown:'rgb(11, 44, 77)'};
const marker=(i)=>{
 let color=i===15?colors.holiday:i===16?colors.recess:i===17?colors.ambiguous:i===21?colors.unknown:i===22?colors.recovery:'white';
 let title=i===18?' title="Feriado: teste"':'';
 return '<span class="presenca'+(i===15?' presente':'')+'" style="background-color:'+color+';width:12px;height:12px"'+title+'></span>';
};
const headers=['Mês/Dias',...Array.from({length:31},(_,i)=>String(i+1).padStart(2,'0')),'Total de dias registrados'];
const cal=htmlTable(headers,[['Dezembro',...Array.from({length:31},(_,i)=>marker(i+1)),'1']])+htmlTable(['Período','Início do Período','Fim do Período','Dias Letivos'],periods.map(p=>[p.number+'º Período',C.display(p.start),C.display(p.end),'50']));
const head='<a href="/auth/selecionar-ano-matricula"><h6>Ano Letivo: 2026 - TESTE</h6></a><h4>Ensino Médio - 1ª Série B</h4><div><strong>Componente Curricular:</strong> Sociologia</div>';
const legends=swatch(colors.holiday,'Feriado')+swatch(colors.recess,'Recesso Escolar')+swatch(colors.recovery,'Recuperação Final')+swatch(colors.ambiguous,'Férias e Matrículas')+swatch(colors.ambiguous,'Sábado e Domingo');
const dom=new JSDOM('<body>'+head+'<div role="dialog">'+cal+'<h4>Legendas</h4>'+legends+'</div></body>',{url:'https://professor.see.pb.gov.br/diario/minhas-turmas/listagem-turmas/turma/test/registro-aula',runScripts:'outside-only'});
dom.window.Element.prototype.getClientRects=()=>[{width:12,height:12}];
try{
 const scan=JSON.parse(JSON.stringify(dom.window.eval(fs.readFileSync(path.join(__dirname,'../scanner.js'),'utf8'))));
 assert.equal(scan.screen,'annual-calendar');
 assert.equal(scan.calendar.dayKinds['2026-12-15'],'holiday');
 assert.equal(scan.calendar.days['2026-12-15'],'registered'); // underlying record survives holiday label
 assert.equal(scan.calendar.dayKinds['2026-12-16'],'recess');
 assert.equal(scan.calendar.dayKinds['2026-12-17'],undefined); // ambiguous colour cannot mean both
 assert.equal(scan.calendar.dayKinds['2026-12-18'],'holiday'); // explicit tooltip over white cell
 assert.equal(scan.calendar.days['2026-12-18'],'special');
 assert.equal(scan.calendar.dayKinds['2026-12-21'],undefined);
 assert.equal(scan.calendar.dayKinds['2026-12-22'],'recovery');
 assert.equal(scan.calendar.days['2026-12-13'],'regular');
}finally{dom.window.close();}
console.log('PASS: calendário por legenda e período, fim de ano, feriado, recesso, férias, fim de semana, recuperação, conflitos, cobertura vencida, datas futuras e preservação dos registros positivos.');
