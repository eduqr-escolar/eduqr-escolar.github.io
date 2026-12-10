/* Shared, strict activity filters: no unrestricted activity list. */
const EduQRActivityFilters=(()=>{
 const validPeriod=v=>['1','2','3','4'].includes(v);
 function disciplines(activities,turma){return [...new Set(activities.filter(a=>a.turma===turma).map(a=>a.disciplina).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'))}
 function rows(activities,filters){const {turma,subject,period}=filters;if(!turma||!subject||!validPeriod(period))return [];return activities.filter(a=>a.turma===turma&&a.disciplina===subject&&a.bimestre===period).sort((a,b)=>String(b.data||'').localeCompare(String(a.data||''))||String(a.titulo).localeCompare(String(b.titulo),'pt-BR'))}
 function normalize(activities,turmas,filters,defaultSubject,defaultPeriod){const turma=turmas.includes(filters?.turma)?filters.turma:'';const subjects=disciplines(activities,turma);const preferred=turma?defaultSubject(turma):'';const subject=turma&&(subjects.includes(filters?.subject)||filters?.subject===preferred&&preferred)?filters.subject:turma?(preferred|| (subjects.length===1?subjects[0]:'')):'';const period=validPeriod(filters?.period)?filters.period:validPeriod(defaultPeriod)?defaultPeriod:'';return {turma,subject,period}}
 function fromActivity(a){return a?{turma:a.turma,subject:a.disciplina,period:a.bimestre}:null}
 function selected(activities,filters,id){return rows(activities,filters).some(a=>a.id===id)?id:''}
 return {validPeriod,disciplines,rows,normalize,fromActivity,selected};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=EduQRActivityFilters;
