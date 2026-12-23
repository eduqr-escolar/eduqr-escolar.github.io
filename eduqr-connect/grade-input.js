/* Local paste parsing and exact-name matching. No storage or network. */
(function(root){
 'use strict';
 const fields=['Nota 1','Rec. 1','Nota 2','Rec. 2','Nota 3','Rec. 3','Rec. global'];
 const name=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').trim();
 function grade(value){const text=String(value??'').trim();if(!text)return null;if(!/^(?:\d{1,2})(?:[.,]\d)?$/.test(text))throw Error('Use notas de 0 a 10, com até uma casa decimal.');const number=Number(text.replace(',','.'));if(number<0||number>10)throw Error('Use notas entre 0 e 10.');return number;}
 function parse(text){
  if(String(text).length>200000)throw Error('Cole no máximo 200 mil caracteres por vez.');
  const lines=String(text).replace(/^\uFEFF/,'').split(/\r?\n/).filter(line=>line.trim());if(!lines.length)throw Error('Cole os nomes e as notas da planilha.');if(lines.length>1001)throw Error('Cole no máximo mil estudantes por vez.');
  const delimiter=lines[0].includes('\t')?'\t':';',cells=lines.map(line=>line.split(delimiter).map(v=>v.trim()));
  let map=[0,1,2,3,4,5,6],header=false;
  if(/^(nome(?: do (?:aluno|estudante))?|aluno|estudante)s?$/.test(name(cells[0][0]))){
   header=true;const columns=cells.shift().slice(1);map=columns.map(value=>{
    const label=name(value).replace(/[.ªº°]/g,'').replace(/\s+/g,' ');
    if(label==='media')return null;
    if(/bimestre|^mqb$|^mpa$|^prova final$|^situacao pedagogica$/.test(label))throw Error('Use a exportação de um bimestre do EduQR. A planilha anual não corresponde às avaliações desta tela.');
    const note=label.match(/^(?:nota|n|avaliacao)\s*([123])$/),rec=label.match(/^(?:rec|recuperacao|rec\/rep)\s*([123])$/);
    if(note)return (Number(note[1])-1)*2;if(rec)return (Number(rec[1])-1)*2+1;
    if(/^(?:rec|recuperacao)\s*global$/.test(label))return 6;
    throw Error('Cabeçalho não reconhecido: '+value+'. Use Avaliação 1 a 3 (ou Nota 1 a 3), Recuperação 1 a 3 e Rec. global. A coluna Média é ignorada.');
   });const mapped=map.filter(column=>column!==null);if(!mapped.length||map.length>8||new Set(mapped).size!==mapped.length||map.filter(column=>column===null).length>1)throw Error('Confira as colunas do cabeçalho. Inclua ao menos uma coluna de nota, sem duplicações.');
  }
  if(!cells.length)throw Error('Inclua ao menos um estudante.');
  return cells.map((cell,index)=>{
   const row={name:cell[0]||'',key:name(cell[0]),values:Array(7).fill(null),errors:[],line:index+(header?2:1)};
   if(row.key.split(' ').length<2)row.errors.push('Informe o nome completo.');
   if(cell.length<2||cell.length>(header?map.length+1:8))row.errors.push('Confira as colunas da linha.');
   for(let i=1;i<cell.length&&i<=map.length;i++){
    const column=map[i-1];if(column===null)continue;
    try{row.values[column]=grade(cell[i]);}catch(e){row.errors.push(fields[column]+': '+e.message)}
   }
   if(!row.errors.length&&row.values.every(v=>v===null))row.errors.push('Nenhuma nota informada.');return row;
  });
 }
 function plan(rows,students,overwrite=false){
  const source=new Map(),target=new Map();for(const row of rows)source.set(row.key,(source.get(row.key)||0)+1);for(const student of students){const key=name(student.name);if(!target.has(key))target.set(key,[]);target.get(key).push(student)}
  const actions=[],results=[];
  for(const row of rows){
   const matches=target.get(row.key)||[],result={name:row.name,status:'',changes:0,conflicts:0};results.push(result);
   if(row.errors.length){result.status=row.errors.join(' ');continue}
   if(source.get(row.key)!==1){result.status='Nome duplicado na planilha; confira.';continue}
   if(matches.length!==1){result.status=matches.length?'Nome repetido no SIAGE; confira.':'Estudante não encontrado nesta tela.';continue}
   const student=matches[0];let same=0;
   row.values.forEach((value,column)=>{if(value===null)return;let current;try{current=grade(student.values[column])}catch{result.conflicts++;return}
    if(current===value){same++;return}if(current!==null&&!overwrite){result.conflicts++;return}
    actions.push({index:student.index,name:student.name,column,value,before:student.values[column]});result.changes++;
   });
   result.status=(result.changes?result.changes+' campo(s) a preencher':same?'Notas já iguais':'Nenhum campo a preencher')+(result.conflicts?' · '+result.conflicts+' nota(s) existente(s) preservada(s)':'');
  }
  return {actions,results};
 }
 const api={fields,name,grade,parse,plan};root.EduQRGradeInput=Object.freeze(api);if(typeof module!=='undefined')module.exports=api;
})(globalThis);
