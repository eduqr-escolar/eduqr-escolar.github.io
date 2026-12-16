/* EduQR 7.0: cálculo pedagógico, médias arredondadas a uma casa decimal. */
const GradeRules=(()=>{
 const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=10;
 const parse=v=>String(v).trim()===''?null:Number(String(v).trim().replace(',','.'));
 const round=v=>Math.round((v+Number.EPSILON*10)*10)/10;
 const avg=a=>a.length&&a.every(valid)?round(a.reduce((s,n)=>s+n,0)/a.length):null;
 const effective=e=>!valid(e?.n)?null:e.n<6&&valid(e.r)?Math.max(e.n,e.r):e.n;
 const usesEnteredGrades=year=>Number(year)>=2027;
 const validBlock=b=>b&&[2,3].includes(b.count)&&Array.isArray(b.ex)&&b.ex.length===b.count;
 function assessmentBlock(block,count,year){
  if(![2,3].includes(count))return null;
  if(!block)return {count,ex:Array.from({length:count},()=>({n:null,r:null}))};
  if(!validBlock(block))return null;
  if(block.count===count)return block;
  if(usesEnteredGrades(year)&&block.count===2&&count===3)return {count,ex:[...block.ex,{n:null,r:null}]};
  return null;
 }
 function bim(block,year){
  if(!validBlock(block))return null;
  const grades=block.ex.map(effective);
  return avg(usesEnteredGrades(year)?grades.filter(valid):grades);
 }
 const annual=(d,year)=>avg(['1','2','3','4'].map(k=>bim(d?.[k],year)));
 const outcome=(d,year)=>{const m=annual(d,year);if(m===null)return {m,final:null,need:null,status:'Bimestres incompletos'};if(m>=6)return {m,final:null,need:0,status:'Média 6 alcançada'};const need=Math.max(0,Math.ceil(((4.95-.6*m)/.4)*10-1e-9)/10);if(!valid(d.final))return {m,final:null,need,status:'Prova final pendente'};const final=round(.6*m+.4*d.final);return {m,final,need,status:final>=5?'Média após final alcançada':'Abaixo da média após final'}};
 const fmtRaw=v=>v===null||v===undefined?'—':v.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:3});
 const fmt=v=>v===null||v===undefined?'—':v.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
 return {valid,parse,effective,usesEnteredGrades,assessmentBlock,bim,annual,outcome,fmt,fmtRaw,round};
})();
