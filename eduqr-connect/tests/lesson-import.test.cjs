const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const dom=new JSDOM('',{runScripts:'outside-only'}),w=dom.window,root=path.join(__dirname,'..');w.TextDecoder=TextDecoder;w.TextEncoder=TextEncoder;
for(const file of ['vendor/fflate.js','core.js','lesson-import.js'])w.eval(fs.readFileSync(path.join(root,file),'utf8'));
const I=w.EduQRLessonImport,C=w.EduQRCore,now=Date.parse('2026-12-22T12:00:00Z');
const header=['DATA','DIA','AULAS','MODO DE AULA','TIPO DE AULA','Objetos de Conhecimento','METODOLOGIA','OBSERVAÇÕES','REGISTRADO'];
const good=['14/12/2026','seg.',2,'Aula','Avulso','Conteúdo ministrado','Aula dialogada','',false];
try{
 const rows=I.csv('\uFEFFDATA;DIA;AULAS;MODO DE AULA;TIPO DE AULA;Objetos de Conhecimento;METODOLOGIA;OBSERVAÇÕES;REGISTRADO\r\n14/12/2026;seg.;2;Aula;Avulso;"Conteúdo; com\nlinha e ""aspas""";Aula dialogada;;FALSE');
 assert.equal(rows.length,2);assert.equal(rows[1][5],'Conteúdo; com\nlinha e "aspas"');
 const table=I.table('Turma',[header,good]);assert.equal(table.rows[0].quantity,2);assert.equal(table.rows[0].date,'2026-12-14');assert.equal(table.rows[0].errors.length,0);
 assert.equal(I.table('Config',[['Calendário']]),null);assert.equal(I.table('Vazia',[header,['','','','Aula','Avulso','','Aula dialogada']]).rows.length,0);
 const pasted=I.paste('14/12/2026\tseg.\t\tAula\tAvulso\tConteúdo, com vírgula\tAula dialogada\tObservação\n15/12/2026\tter.\t2\tAvaliação\tAvulso\tSegundo conteúdo\tAvaliação\t');
 assert.equal(pasted.rows.length,2);assert.equal(pasted.rows[0].line,1);assert.equal(pasted.rows[0].quantity,null);assert.equal(pasted.rows[0].errors.length,0);assert.equal(pasted.rows[0].content,'Conteúdo, com vírgula');
 assert.equal(I.paste('DATA\tObjetos de Conhecimento\n14/12/2026\tConteúdo').rows[0].errors.length,0);
 assert.equal(I.paste('14/12/2026\tseg.\t\tAula\tAvulso\t"Texto com\nquebra e ""aspas"""\tAula dialogada').rows[0].content,'Texto com\nquebra e "aspas"');
 assert.throws(()=>I.paste(''),/Copie/);assert.throws(()=>I.paste('14/12/2026\tSó duas colunas'),/Selecione as colunas/);
 assert.throws(()=>I.paste('DATA\tMODO DE AULA\n14/12/2026\tAula'),/Objetos de Conhecimento/);
 const merged=I.mergePasted([{...pasted.rows[0],content:'Anterior'},{...pasted.rows[1],date:'2026-12-16',content:'Preservar'}],pasted.rows);
 assert.equal(merged.length,3);assert.equal(merged.find(r=>r.date==='2026-12-16').content,'Preservar');assert.equal(merged.find(r=>r.date==='2026-12-14').content,'Conteúdo, com vírgula');
 assert.ok(I.table('Duas',[header,good,good]).rows.every(r=>r.errors.some(x=>x.includes('repetida'))));
 assert.ok(I.table('Sem conteúdo',[header,[...good.slice(0,5),'']]).rows[0].errors.some(x=>x.includes('conteúdo')));
 assert.ok(I.table('Feriado',[header,good],{holidays:['2026-12-14']}).rows[0].errors.some(x=>x.includes('Feriados')));
 assert.equal(I.date(46063),'2026-02-10');assert.equal(I.date(46063-1462,true),'2026-02-10');assert.equal(I.date('31/02/2026'),null);assert.throws(()=>I.csv('DATA,AULAS\n"aberto'));
 const c={routeId:'route',label:'1ª Série B',subject:'Sociologia',school:'Teste',lessons:{startedAt:now,checkedAt:now,total:0,pages:{1:[]}},calendar:{checkedAt:now,days:{'2026-12-14':'regular','2026-12-21':'special'},dayKinds:{'2026-12-21':'recovery'},periods:[{number:1,start:'2026-02-10',end:'2026-04-23'},{number:2,start:'2026-04-24',end:'2026-07-23'},{number:3,start:'2026-07-24',end:'2026-10-05'},{number:4,start:'2026-10-06',end:'2026-12-18'}]}};
 const ws={year:2026,scope:'scope',classes:{c}},row=table.rows[0],opts={now,today:'2026-12-22'};
 assert.equal(I.assess(row,ws,'c',opts).code,'ready');assert.equal(I.assess({...row,quantity:2},ws,'c',opts).period,4);
 assert.equal(I.assess({...row,quantity:null,errors:['AULAS deve indicar a quantidade de aulas, de 1 a 9']},ws,'c',opts).code,'ready');
 assert.equal(I.assess({...row,quantity:null,errors:['Preencha o conteúdo (até 2.000 caracteres)']},ws,'c',opts).code,'review');
 assert.equal(I.assess({...row,date:'2026-12-21'},ws,'c',opts).code,'review');assert.match(I.assess({...row,date:'2026-12-21'},ws,'c',opts).label,/Recuperação/);
 assert.equal(I.assess({...row,date:'2027-02-10'},ws,'c',opts).code,'review');
 assert.equal(I.assess({...row,preparedAt:now},ws,'c',opts).code,'review');
 assert.equal(I.assess({...row,sheetRegistered:true},ws,'c',opts).code,'review');
 c.lessons.pages[1]=[{date:row.date}];c.lessons.total=1;assert.equal(I.assess(row,ws,'c',opts).code,'registered');
 c.lessons.pages={1:[]};c.lessons.total=1;assert.equal(I.assess(row,ws,'c',opts).code,'review');c.lessons.total=0;
 assert.equal(I.assess(row,ws,'c',{...opts,now:now+C.TTL}).code,'review');
 // Existing content, mode, type or quantity never authorize overwriting a recorded date.
 c.lessonsObserved={[row.date]:now};
 assert.equal(I.assess({...row,content:'Outro conteúdo',quantity:9,mode:'Avaliação'},ws,'c',opts).code,'registered');
 assert.equal(I.assess({...row,content:'',errors:['Preencha o conteúdo (até 2.000 caracteres)']},ws,'c',opts).code,'registered');
 assert.equal(I.assess(row,ws,'c',{...opts,now:now+C.TTL}).code,'review');
 delete c.lessonsObserved;
 const xml='<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>DATA</t></is></c><c r="C1" t="inlineStr"><is><t>AULAS</t></is></c><c r="F1" t="inlineStr"><is><t>Objetos de Conhecimento</t></is></c></row><row r="2"><c r="A2"><v>46063</v></c><c r="C2"><v>2</v></c><c r="F2" t="inlineStr"><is><t>Conteúdo teste</t></is></c></row></sheetData></worksheet>';
 const zip=w.fflate.zipSync({'xl/workbook.xml':new TextEncoder().encode('<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Turma" r:id="r1"/></sheets></workbook>'),'xl/_rels/workbook.xml.rels':new TextEncoder().encode('<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>'),'xl/worksheets/sheet1.xml':new TextEncoder().encode(xml)});
 assert.equal(I.xlsx(zip)[0].rows[0].quantity,2);assert.equal(I.xlsx(zip)[0].rows[0].date,'2026-02-10');
 if(process.env.EDUQR_TEST_WORKBOOK){const book=I.xlsx(new Uint8Array(fs.readFileSync(process.env.EDUQR_TEST_WORKBOOK)));assert.equal(book.length,10);assert.equal(book[0].rows.length,90);assert.equal(book[0].rows.filter(r=>r.errors.some(e=>e.includes('Feriados'))).length,7);assert.ok(book[0].rows.every(r=>!r.content));}
 console.log('PASS: XLSX/CSV, cached dates, quantities, multiline cells, empty/duplicate rows, holidays, calendar periods, existing lessons, incomplete/stale coverage and repeat protection.');
}finally{dom.window.close();}
