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
 return {date,period};
})();
