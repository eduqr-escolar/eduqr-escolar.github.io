/* Personal lesson checklist; stored in the existing per-owner payload. */
const EduQRLessons=(()=>{
 const rows=d=>Array.isArray(d.lessons)?d.lessons:[];
 function validDate(value,year){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.slice(0,4)!==String(year))return false;const day=new Date(value+'T12:00:00Z');return Number.isFinite(day.getTime())&&day.toISOString().slice(0,10)===value;}
 const valid=r=>r&&typeof r.id==='string'&&/^[a-z0-9-]{1,100}$/i.test(r.id)&&!['constructor','prototype'].includes(r.id)&&Number.isInteger(r.year)&&r.year>=2000&&r.year<=2100&&['1','2','3','4'].includes(r.period)&&['group','subject','title','category'].every(k=>typeof r[k]==='string'&&r[k].trim()&&r[k].length<=(k==='title'?500:100))&&Array.isArray(r.classes)&&r.classes.length>0&&r.classes.length<=100&&new Set(r.classes).size===r.classes.length&&r.classes.every(c=>typeof c==='string'&&c.trim()&&c.length<=100&&!['__proto__','constructor','prototype'].includes(c))&&(r.date===undefined||validDate(r.date,r.year))&&r.checks&&typeof r.checks==='object'&&!Array.isArray(r.checks)&&Object.entries(r.checks).every(([k,v])=>r.classes.includes(k)&&typeof v==='string'&&Number.isFinite(Date.parse(v)));
 const scoped=(d,f)=>rows(d).filter(r=>r.year===Number(f.year)&&r.period===String(f.period)&&(!f.group||r.group===f.group)&&(!f.subject||r.subject===f.subject));
 function add(d,r){if(!valid(r)||rows(d).some(x=>x.id===r.id))throw Error('Confira os dados e selecione as turmas.');return {...d,lessons:[...rows(d),r]}}
 function update(d,id,patch){const r=rows(d).find(x=>x.id===id);if(!r)throw Error('Registro não encontrado.');const next={...r,...patch,id};if(!valid(next))throw Error('Registro inválido.');return {...d,lessons:rows(d).map(x=>x.id===id?next:x)}}
 function check(d,id,turma,on,date=new Date().toISOString()){const r=rows(d).find(x=>x.id===id);if(!r||!r.classes.includes(turma))throw Error('Turma não vinculada.');const checks={...r.checks};if(on)checks[turma]=date;else delete checks[turma];return update(d,id,{checks})}
 const remove=(d,id)=>({...d,lessons:rows(d).filter(r=>r.id!==id)});
 const totals=rs=>{const total=rs.reduce((n,r)=>n+r.classes.length,0),done=rs.reduce((n,r)=>n+r.classes.filter(c=>Object.hasOwn(r.checks,c)).length,0);return {total,done,pending:total-done,percent:total?Math.round(100*done/total):0}};
 return {rows,valid,validDate,scoped,add,update,check,remove,totals};
})();
if(typeof module!=='undefined')module.exports=EduQRLessons;
