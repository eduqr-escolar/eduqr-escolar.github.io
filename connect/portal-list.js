/* Recorte somente leitura: data, período e tempo. Nunca consulta estudantes,
   conteúdos, presença individual, credenciais ou campos de edição. */
(function(root){
 'use strict';
 // Função autocontida, executada somente mediante clique na extensão.
 function readPage(expectedId,year){
  const fail=state=>({version:1,state,writeEnabled:false});
  if(location.origin!=='https://professor.see.pb.gov.br')return fail('wrong-origin');
  if(year!==2027||typeof expectedId!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).test(expectedId))return fail('invalid-link');
  const match=location.pathname.replace(/\/$/,'').match(/^\/diario\/minhas-turmas\/listagem-turmas\/turma\/([0-9a-f-]{36})\/(registro-aula|frequencia)$/i);
  if(!match)return fail('unsupported');
  if(match[1].toLowerCase()!==expectedId.toLowerCase())return fail('class-mismatch');
  const visible=e=>!e.hidden&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const all=(scope,selector)=>Array.from(scope.querySelectorAll(selector)).filter(visible);
  const txt=e=>String(e.innerText??e.textContent??'').normalize('NFC').trim().replace(/\s+/g,' ');
  const upper=e=>txt(e).toLocaleUpperCase('pt-BR');
  const years=all(document,'a[href]').filter(e=>{try{const u=new URL(e.href,location.origin);return u.origin===location.origin&&u.pathname==='/auth/selecionar-ano-matricula'}catch{return false}}).map(e=>txt(e).match(/^Ano Letivo:\s*(\d{4})(?:\s*-|\s*$)/i)?.[1]).filter(Boolean);
  if(years.length!==1||Number(years[0])!==year)return fail('year-unverified');
  const tabs=all(document,'[role=tab]').map(upper);
  if(!['VISUALIZAR TURMA','REGISTRO DE AULA','REGISTRO DE AVALIAÇÕES','FREQUÊNCIA'].every(t=>tabs.includes(t)))return fail('layout-unverified');
  const kind=match[2].toLowerCase()==='registro-aula'?'lessons':'attendance';
  const label=kind==='lessons'?'REGISTRO DE AULA':'FREQUÊNCIA';
  const headers=kind==='lessons'?['DATA','PERÍODO','MODO DE AULA','TIPO DE AULA','AÇÕES']:['DATA','PERÍODO','TEMPO','PRESENÇA','RESPONSÁVEL','AÇÕES'];
  if(!all(document,'h1,h2,h3,h4,h5').map(upper).includes(label))return fail('layout-unverified');
  const tables=all(document,'table').filter(t=>{const h=all(t,'th').map(upper);return h.length===headers.length&&h.every((x,i)=>x===headers[i])});
  if(tables.length!==1)return fail('layout-unverified');
  const rows=all(tables[0],'tbody tr');if(rows.length>2000)return fail('row-limit');
  const records=[];
  for(const row of rows){
   const cells=all(row,'td');
   // Não interpretar mensagens de lista vazia, carregamento ou linha parcial como ausência.
   if(cells.length!==headers.length)return fail('row-unverified');
   const raw=txt(cells[0]),m=raw.match(/^(\d{2})\/(\d{2})\/(2027)$/),date=m?m[3]+'-'+m[2]+'-'+m[1]:raw;
   if(!/^2027-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)return fail('row-unverified');
   const p=upper(cells[1]).match(/^([1-4])(?:º|°|ª)?\s*BIMESTRE$/);
   if(!p)return fail('row-unverified');
   let slot=null;
   if(kind==='attendance'){
    const s=upper(cells[2]).match(/^([1-9]|1\d|20)(?:º|°|ª)?(?:\s*TEMPO)?$/);
    if(!s)return fail('row-unverified');
    slot=Number(s[1]);
   }
   records.push({date,period:p[1],slot});
  }
  if(!records.length)return fail('empty-unverified');
  return {version:1,state:'captured',kind,rows:records,writeEnabled:false};
 }
 const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
 const clean=(s,max)=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f<>]/.test(s);
 const validDate=s=>typeof s==='string'&&/^2027-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 function validate(p){
  if(!p||p.format!=='eduqr-connect-portal-list'||p.version!==1||p.year!==2027||typeof p.classId!=='string'||!UUID.test(p.classId)||!clean(p.local?.className,100)||!clean(p.local?.subject,100)||!['lessons','attendance'].includes(p.kind)||typeof p.observedAt!=='string'||!Number.isFinite(Date.parse(p.observedAt))||new Date(p.observedAt).toISOString()!==p.observedAt||!Array.isArray(p.rows)||!p.rows.length||p.rows.length>2000)throw Error('Recorte de listagem inválido ou vazio.');
  const rows=p.rows.map(r=>{
   if(!r||!validDate(r.date)||!['1','2','3','4'].includes(r.period)||(p.kind==='lessons'?r.slot!==null:!Number.isInteger(r.slot)||r.slot<1||r.slot>20))throw Error('Data, período ou tempo da listagem não reconhecido.');
   return {date:r.date,period:r.period,slot:r.slot};
  });
  return {format:p.format,version:1,year:2027,classId:p.classId,local:{className:p.local.className,subject:p.local.subject},kind:p.kind,observedAt:p.observedAt,rows};
 }
 function capture(result,link,observedAt){
  if(result?.version!==1||result.state!=='captured'||result.writeEnabled!==false)throw Error('A consulta não obteve um recorte válido.');
  if(link?.year!==2027||link.confirmed!==true)throw Error('Vínculo não confirmado.');
  return validate({format:'eduqr-connect-portal-list',version:1,year:link.year,classId:link.remote.classId,local:link.local,kind:result.kind,observedAt,rows:result.rows});
 }
 function matches(p,link){return !!link&&link.year===p.year&&link.remote.classId===p.classId&&link.local.className===p.local.className&&link.local.subject===p.local.subject}
 function check(p,link,C){
  const v=validate(p);
  if(!matches(v,link))throw Error('O recorte não corresponde ao vínculo ativo desta turma e disciplina.');
  if(v.rows.some(r=>C.period(r.date,2027)!==r.period||r.date>C.date()))throw Error('Datas ou períodos divergem do calendário ou são futuros. Confira o recorte.');
  return v;
 }
 function compare(p,scope){
  if(!p||p.year!==scope.year||p.local.className!==scope.className||p.local.subject!==scope.subject)return {state:'unchecked',count:0};
  const dates=p.rows.map(r=>r.date).sort();if(scope.date<dates[0]||scope.date>dates.at(-1))return {state:'outside-range',count:0};
  const rows=p.rows.filter(r=>r.date===scope.date&&r.period===scope.period&&(p.kind==='lessons'||r.slot===scope.slot));
  // A listagem de aulas observada não possui Tempo; nunca confirmar por horário.
  return {state:!rows.length?'not-seen':p.kind==='lessons'?'date-only':rows.length===1?'seen':'multiple',count:rows.length};
 }
 const api={readPage,validate,capture,matches,check,compare};if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectPortalList=api;
})(globalThis);
