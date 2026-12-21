/* SEE-PB: Diretrizes Operacionais de 2026 e Calendário Escolar de 2027. */
const SchoolCalendar=(()=>{
 const periods=Object.freeze([
  ['2026-02-10','2026-04-23','1'],
  ['2026-04-24','2026-07-23','2'],
  ['2026-07-24','2026-10-07','3'],
  ['2026-10-08','2026-12-23','4'],
  ['2027-02-11','2027-04-27','1'],
  ['2027-04-28','2027-07-22','2'],
  ['2027-07-23','2027-10-04','3'],
  ['2027-10-05','2027-12-22','4']
 ].map(Object.freeze));
 function date(now=new Date()){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const get=t=>p.find(x=>x.type===t)?.value;return get('year')+'-'+get('month')+'-'+get('day')}
 function period(day=date(),year=day.slice(0,4)){return String(year)===day.slice(0,4)?periods.find(([a,b])=>day>=a&&day<=b)?.[2]||'':''}
 // SEE-PB 2027: datas transcritas do Calendário Escolar 2027 enviado pelo professor.
 // "Letivo" inclui as atividades escolares previstas, não comprova aula regular.
 const event={};
 const put=(kind,month,days)=>{for(const d of days)event['2027-'+String(month).padStart(2,'0')+'-'+String(d).padStart(2,'0')]=kind};
 const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
 put('ferias',1,range(1,31));put('feriado',1,[1]);
 put('planejamento',2,range(1,5));put('facultativo',2,[8,9,10]);put('inicio',2,[11]);
 put('orcamento',3,[16]);put('facultativo',3,[25]);put('feriado',3,[26]);
 put('avaliacao',4,[13,14,15,16]);put('recuperacao',4,[19,20,22,23]);put('feriado',4,[21]);put('conselho',4,[27]);put('inicio',4,[28]);
 put('feriado',5,[1]);put('facultativo',5,[27]);put('compensacao',5,[31]);
 put('avaliacao',6,[14,15,16,17]);put('arraia',6,[18]);put('recesso',6,[21,22,23,25,28,29,30]);put('facultativo',6,[24]);
 put('recesso',7,[1,2,5]);put('novas',7,[6,7,8,9,12]);put('recuperacao',7,[13,14,15,16]);put('conselho',7,[22]);put('inicio',7,[23]);
 put('feriado',8,[5]);put('feriado',9,[7]);put('avaliacao',9,[20,21,22,23]);put('recuperacao',9,[27,28,29,30]);
 put('conselho',10,[4]);put('inicio',10,[5]);put('feriado',10,[12]);put('facultativo',10,[15,28,29]);
 put('feriado',11,[2,15,20]);
 put('avaliacao',12,[6,7,8,9]);put('recuperacao',12,[14,15,16,17]);put('conselho',12,[22]);put('facultativo',12,[24,31]);put('feriado',12,[25]);put('avaliacao-final',12,[27,28]);put('conselho-final',12,[29]);
 const labels={regular:'Dia letivo',inicio:'Início de bimestre / acolhimento',conselho:'Conselho de classe / fim de bimestre',avaliacao:'Avaliação bimestral',recuperacao:'Recuperação',novas:'Novas oportunidades',orcamento:'Orçamento Democrático Escolar',arraia:'Arraiá em rede',compensacao:'Compensação — quinta-feira letiva',ferias:'Férias',feriado:'Feriado',facultativo:'Ponto facultativo previsto',recesso:'Recesso',planejamento:'Planejamento escolar',fim:'Fora do período letivo',fimsemana:'Sábado / domingo','avaliacao-final':'Avaliação final (não contabilizada como dia letivo)','conselho-final':'Conselho final'};
 const counted=new Set(['regular','inicio','conselho','avaliacao','recuperacao','novas','orcamento','arraia','compensacao']);
 function classify(day){
  if(typeof day!=='string'||!/^2027-\d{2}-\d{2}$/.test(day))return null;
  const time=Date.parse(day+'T00:00:00Z');if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==day)return null;
  const w=new Date(time).getUTCDay(),p=period(day,2027);
  const kind=event[day]||(w===0||w===6?'fimsemana':p?'regular':'fim');
  return {date:day,period:p,kind,label:labels[kind],instructional:counted.has(kind),special:counted.has(kind)&&kind!=='regular',weekday:w,scheduleWeekday:kind==='compensacao'?4:w};
 }
 function days(year,selectedPeriod=''){
  if(Number(year)!==2027)return [];
  const out=[];for(let t=Date.UTC(2027,0,1);t<Date.UTC(2028,0,1);t+=86400000){const d=classify(new Date(t).toISOString().slice(0,10));if(!selectedPeriod||d.period===String(selectedPeriod))out.push(d)}return out;
 }
 return {date,period,classify,days};
})();
