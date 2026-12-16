/* Boletim por turma e disciplina, calculado a partir das regras existentes. */
const GradeReport=(()=>{
 const R=GradeRules;
 function result(d,year){const o=R.outcome(d,year);if(o.m===null)return {grade:null,status:'Notas incompletas'};if(o.m>=6)return {grade:o.m,status:'Aprovado'};if(o.final===null)return {grade:null,status:'Prova final pendente'};return {grade:o.final,status:o.final>=5?'Aprovado':'Reprovado'}}
 function data(rows,year){return [['Estudante','1º bimestre','2º bimestre','3º bimestre','4º bimestre','Média anual (MQB)','Prova final','Média final (MPA)','Resultado final'],...rows.slice().sort((a,b)=>a.s.nome.localeCompare(b.s.nome,'pt-BR')).map(r=>{const d=r.draft||{},o=result(d,year),m=R.annual(d,year);return [r.s.nome,...['1','2','3','4'].map(k=>R.bim(d[k],year)),m,m!==null&&m<6&&R.valid(d.final)?d.final:null,o.grade,o.status]})]}
 function summary(values){const counts={Aprovado:0,Reprovado:0,'Prova final pendente':0,'Notas incompletas':0};for(const row of values.slice(1))counts[row[8]]++;return counts}
 function filename(c){return ('Boletim - '+c.turma+' - '+c.subject+' - '+c.year).replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-')+'.xlsx'}
 return {result,data,summary,filename};
})();