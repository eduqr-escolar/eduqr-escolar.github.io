/* Offline XLSX/CSV reader. Uses cached spreadsheet values; never executes formulas. */
(function(root){
 'use strict';
 const C=root.EduQRCore,MAX_ROWS=5000,MAX_BYTES=8*1024*1024;
 function csv(text,separator=null){
  text=String(text).replace(/^\uFEFF/,'');if(text.length>MAX_BYTES)throw Error('Arquivo muito grande (limite de 8 MB).');
  const header=text.split(/\r?\n/,1)[0],sep=separator||[';',',','\t'].sort((a,b)=>header.split(b).length-header.split(a).length)[0];
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){
   const x=text[i];
   if(x==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(quoted)quoted=false;else if(!cell)quoted=true;else throw Error('Aspas inválidas no CSV. Exporte novamente a planilha.');}
   else if(!quoted&&x===sep){row.push(cell);cell='';}
   else if(!quoted&&(x==='\n'||x==='\r')){if(x==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';if(rows.length>MAX_ROWS+1)throw Error('Use até 5.000 linhas por aba.');}
   else cell+=x;
  }
  if(quoted)throw Error('Uma célula do CSV ficou com aspas abertas.');
  if(cell||row.length){row.push(cell);rows.push(row);}return rows;
 }
 const date=(v,epoch1904=false)=>{
  if(C.validISO(String(v)))return String(v);
  const m=String(v??'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(20\d{2}|2100)$/);
  if(m){const s=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');return C.validISO(s)?s:null;}
  if(typeof v==='number'&&Number.isInteger(v)&&v>30000&&v<80000){const d=new Date(Date.UTC(1899,11,30)+(v+(epoch1904?1462:0))*86400000);const s=d.toISOString().slice(0,10);return /^(20\d{2}|2100)-/.test(s)?s:null;}
  return null;
 };
 function table(name,rows,{epoch1904=false,holidays=[]}={}){
  const header=(rows[0]||[]).map(C.norm),idx=label=>header.indexOf(C.norm(label));
  const columns={date:idx('DATA'),quantity:idx('AULAS'),content:idx('Objetos de Conhecimento'),mode:idx('MODO DE AULA'),type:idx('TIPO DE AULA'),method:idx('METODOLOGIA'),observations:idx('OBSERVAÇÕES'),registered:idx('REGISTRADO')};
  if(['date','content'].some(k=>columns[k]<0))return null;
  if(rows.length>MAX_ROWS+1)throw Error('Use até 5.000 linhas por aba.');
  const get=(r,k,fallback='')=>columns[k]<0?fallback:r[columns[k]]??fallback;
  const clean=x=>String(x??'').trim();
  const data=[];
  rows.slice(1).forEach((r,i)=>{
   if(!get(r,'date')&&!clean(get(r,'content')))return;
   const rawQuantity=get(r,'quantity'),quantity=Number(rawQuantity),registered=get(r,'registered');
   const entry={line:i+2,date:date(get(r,'date'),epoch1904),quantity:Number.isInteger(quantity)&&quantity>=1&&quantity<=9?quantity:null,content:clean(get(r,'content')),mode:clean(get(r,'mode','Aula')),type:clean(get(r,'type','Avulso')),method:clean(get(r,'method','Aula dialogada')),observations:clean(get(r,'observations')),sheetRegistered:registered===true||registered===1||['true','verdadeiro','1'].includes(C.norm(registered)),errors:[]};
   if(!entry.date)entry.errors.push('Data ausente ou inválida');
   if(!entry.content||entry.content.length>2000)entry.errors.push('Preencha o conteúdo (até 2.000 caracteres)');
   if(C.norm(entry.mode)==='avaliacao')entry.mode='Avaliação';else if(C.norm(entry.mode)==='aula')entry.mode='Aula';
   if(!['aula','avaliacao'].includes(C.norm(entry.mode)))entry.errors.push('Modo de aula não reconhecido');
   if(C.norm(entry.type)!=='avulso')entry.errors.push('Esta versão preenche apenas o tipo Avulso');
   if(!entry.method||entry.method.length>180)entry.errors.push('Confira a metodologia');
   if(entry.observations.length>1000)entry.errors.push('Observações: até 1.000 caracteres');
   if(holidays.includes(entry.date))entry.errors.push('Data listada na aba Feriados; conferir calendário');
   data.push(entry);
  });
  const counts=new Map();for(const r of data)if(r.date)counts.set(r.date,(counts.get(r.date)||0)+1);
  for(const r of data)if(counts.get(r.date)>1)r.errors.push('Data repetida na aba; mantenha uma única linha de conteúdo por data');
  return {name,rows:data};
 }
 function paste(text){
  if(!String(text??'').trim())throw Error('Copie as linhas da planilha e cole no campo abaixo.');
  const rows=csv(text,String(text).includes('\t')?'\t':null).filter(r=>r.some(v=>String(v??'').trim()));
  const hasHeader=(rows[0]||[]).some(v=>C.norm(v)==='data');
  if(hasHeader){const result=table('Dados colados',rows);if(!result)throw Error('Inclua as colunas DATA e Objetos de Conhecimento no cabeçalho.');return result;}
  if(rows.some(r=>r.length<7||r.length>9))throw Error('Selecione as colunas de DATA até METODOLOGIA ou OBSERVAÇÕES, sem as antigas colunas MÊS e DIA DO MÊS.');
  const result=table('Dados colados',[['DATA','DIA','AULAS','MODO DE AULA','TIPO DE AULA','Objetos de Conhecimento','METODOLOGIA','OBSERVAÇÕES','REGISTRADO'],...rows]);
  result.rows.forEach(r=>r.line--);return result;
 }
 function mergePasted(previous,incoming){
  const rows=(Array.isArray(previous)?previous:[]).map(r=>JSON.parse(JSON.stringify(r)));
  for(const row of incoming){const index=C.validISO(row.date)?rows.findIndex(r=>r.date===row.date):-1;const copy=JSON.parse(JSON.stringify(row));if(index<0)rows.push(copy);else rows[index]=copy;}
  return rows.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
 }
 function xlsx(bytes){
  if(!root.fflate)throw Error('Leitor Excel indisponível. Recarregue a extensão.');
  if(bytes.length>MAX_BYTES)throw Error('Use um arquivo com até 8 MB.');
  let total=0;
  const files=root.fflate.unzipSync(bytes,{filter:f=>{if(!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(f.name))return false;total+=f.originalSize;if(total>32*1024*1024||f.originalSize>16*1024*1024)throw Error('Planilha excede o limite de leitura.');return true;}});
  const xml=name=>{
   if(!files[name])throw Error('Estrutura Excel incompleta: '+name);
   const text=new TextDecoder().decode(files[name]);if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Formato XML não aceito.');
   const d=new DOMParser().parseFromString(text,'application/xml');if(d.getElementsByTagName('parsererror').length)throw Error('Estrutura XML inválida.');return d;
  };
  const elements=(d,name)=>Array.from(d.getElementsByTagNameNS('*',name));
  const shared=files['xl/sharedStrings.xml']?elements(xml('xl/sharedStrings.xml'),'si').map(si=>elements(si,'t').map(t=>t.textContent).join('')):[];
  const wb=xml('xl/workbook.xml'),epoch1904=['1','true'].includes(elements(wb,'workbookPr')[0]?.getAttribute('date1904'));
  const rels=new Map(elements(xml('xl/_rels/workbook.xml.rels'),'Relationship').filter(r=>r.getAttribute('TargetMode')!=='External').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
  const sheets=elements(wb,'sheet');if(sheets.length>100)throw Error('Use até 100 abas por arquivo.');
  const tables=[];
  for(const sheet of sheets){
   const id=sheet.getAttribute('r:id')||sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),target=rels.get(id);
   if(!target)continue;
   const file=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');
   if(!/^xl\/worksheets\/[^/]+\.xml$/.test(file))continue;
   const rows=[];
   for(const r of elements(xml(file),'row')){
    const number=Number(r.getAttribute('r'));if(number>MAX_ROWS+1)throw Error('Use até 5.000 linhas por aba.');if(!Number.isInteger(number)||number<1)continue;
    const row=[];
    for(const c of elements(r,'c')){
     const ref=c.getAttribute('r')||'',column=ref.match(/^[A-Z]+/)?.[0];if(!column)continue;
     const index=[...column].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1;if(index>100)continue;
     const type=c.getAttribute('t'),v=elements(c,'v')[0]?.textContent;
     row[index]=type==='s'?shared[Number(v)]??'':type==='inlineStr'?elements(c,'t').map(t=>t.textContent).join(''):type==='b'?v==='1':type==='e'?'':v===undefined?'':type==='str'?v:Number.isFinite(Number(v))?Number(v):v;
    }
    rows[number-1]=row;
   }
   tables.push({name:sheet.getAttribute('name'),rows:Array.from({length:rows.length},(_,i)=>rows[i]||[])});
  }
  const holidays=tables.filter(t=>C.norm(t.name)==='feriados').flatMap(t=>t.rows.slice(1).map(r=>date(r[0],epoch1904))).filter(Boolean);
  return tables.map(t=>table(t.name,t.rows,{epoch1904,holidays})).filter(Boolean);
 }
 async function read(file){
  if(!file||file.size>MAX_BYTES)throw Error('Selecione um arquivo Excel ou CSV de até 8 MB.');
  const sheets=/\.xlsx$/i.test(file.name)?xlsx(new Uint8Array(await file.arrayBuffer())):/\.csv$/i.test(file.name)?[table(file.name,csv(await file.text()))].filter(Boolean):null;
  if(!sheets)throw Error('Use .xlsx ou .csv.');if(!sheets.length)throw Error('Não encontrei abas com DATA e Objetos de Conhecimento.');return sheets;
 }
 function assess(row,ws,classId,{now=Date.now(),today=C.today()}={}){
  const c=ws?.classes?.[classId];
  if(!c||!ws.scope||row.date?.slice(0,4)!==String(ws.year))return {code:'review',label:'Confira turma e ano letivo'};
  const ledger=C.ledgerInfo(c.lessons,now),cal=C.calendarDay(c,row.date,ws.year,now);
  if(!ledger.stale&&ledger.rows.some(r=>r.date===row.date)||c.calendar?.checkedAt&&now-c.calendar.checkedAt>=0&&now-c.calendar.checkedAt<C.TTL&&c.calendar.days[row.date]==='registered')return {code:'registered',label:'Já registrada no SIAGE'};
  const errors=(row.errors||[]).filter(e=>e!=='AULAS deve indicar a quantidade de aulas, de 1 a 9');
  if(errors.length)return {code:'review',label:errors.join(' · ')};
  if(row.sheetRegistered)return {code:'review',label:'Marcada como registrada na planilha; conferir no SIAGE'};
  if(row.date>today)return {code:'future',label:'Planejada para uma data futura'};
  if(cal.type!=='regular')return {code:'review',label:cal.reason};
  if(!ledger.complete)return {code:'review',label:'Consulte todas as páginas de aulas desta turma'};
  if(row.preparedAt&&(c.lessons.checkedAt||0)<=row.preparedAt)return {code:'review',label:'Formulário já preparado; consulte novamente o SIAGE antes de repetir'};
  if(!c.routeId)return {code:'review',label:'Consulte o diário para vincular a turma'};
  return {code:'ready',label:'Pronta para revisão',period:cal.period};
 }
 root.EduQRLessonImport=Object.freeze({read,csv,table,date,xlsx,assess,paste,mergePasted});
})(globalThis);
