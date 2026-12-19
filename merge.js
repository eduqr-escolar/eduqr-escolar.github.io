/* Three-way merge: independent changes combine; divergent changes are rejected. */
function mergeState(base,local,remote,owner,schoolStudents=null){
 const conflicts=[]; const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const combine=(b,l,r,label)=>{if(eq(l,r))return l;if(eq(b,l))return r;if(eq(b,r))return l;conflicts.push(label);return l};
 const map=xs=>Object.fromEntries(xs.map(x=>[x.id,x]));
 const group=(b,l,r,label)=>Object.fromEntries([...new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])].map(k=>[k,combine(b[k],l[k],r[k],label+' '+k)]).filter(([,v])=>v!==undefined));
 const classMap=x=>Object.fromEntries([...new Set([...(x.classes||[]),...(typeof EduQRClasses!=='undefined'&&owner===EduQRClasses.admin&&x.classRegistryInitialized!==true?EduQRClasses.legacy:[])])].map(n=>[n,true]));const subjectMap=x=>Object.fromEntries((x.classSubjects||[]).map(r=>[r.name,r.subject]));
 const value={...(base.classRegistryInitialized||local.classRegistryInitialized||remote.classRegistryInitialized?{classRegistryInitialized:true}:{}),classes:Object.keys(group(classMap(base),classMap(local),classMap(remote),'Turma')),classSubjects:Object.entries(group(subjectMap(base),subjectMap(local),subjectMap(remote),'Disciplina')).map(([name,subject])=>({name,subject})),students:Object.values(group(map(base.students),map(local.students),map(remote.students),'Estudante')),activities:Object.values(group(map(base.activities),map(local.activities),map(remote.activities),'Atividade')),records:group(base.records,local.records,remote.records,'Registro'),trash:group(base.trash||{},local.trash||{},remote.trash||{},'Lixeira')};
 if(typeof EduQRClasses!=='undefined'){const seen=new Map();for(const name of value.classes){const key=EduQRClasses.key(name);if(seen.has(key)&&seen.get(key)!==name)conflicts.push('Nomes de turma concorrentes: '+name);seen.set(key,name)}}
 for(const n of [...new Set([...Object.keys(classMap(base)),...Object.keys(classMap(local)),...Object.keys(classMap(remote))])])if(!value.classes.includes(n)&&(value.classSubjects.some(r=>r.name===n)||value.students.some(r=>r.turma===n)||value.activities.some(r=>r.turma===n)||Object.values(value.trash).some(r=>r.item?.turma===n)))conflicts.push('Turma excluída com registros concorrentes: '+n);
 if(base.lessons!==undefined||local.lessons!==undefined||remote.lessons!==undefined){
  const b=map(base.lessons||[]),l=map(local.lessons??base.lessons??[]),r=map(remote.lessons??base.lessons??[]);
  value.lessons=[...new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])].map(k=>{
   if(!b[k]||!l[k]||!r[k])return combine(b[k],l[k],r[k],'Aula '+k);
   const {checks:bc,...bf}=b[k],{checks:lc,...lf}=l[k],{checks:rc,...rf}=r[k];
   const fields=combine(bf,lf,rf,'Conteúdo '+k),checks=group(bc,lc,rc,'Check '+k);
   if(Object.keys(checks).some(c=>!fields.classes.includes(c)))conflicts.push('Turma removida com marcação concorrente: '+k);
   return {...fields,checks};
  }).filter(Boolean);
  for(const row of value.lessons)for(const n of row.classes)if(!value.classes.includes(n)&&(classMap(base)[n]||classMap(local)[n]||classMap(remote)[n]))conflicts.push('Turma excluída com registro de aula: '+n);
 }
 const students=new Map((schoolStudents||value.students).map(s=>[s.id,s])), activities=new Map(value.activities.map(a=>[a.id,a]));
 for(const k of Object.keys(value.records)){
  const [a,s]=k.split('|');
  const stored=schoolStudents&&eq(value.records[k],remote.records[k]);
  if(!activities.has(a)||(!stored&&students.get(s)?.turma!==activities.get(a).turma))conflicts.push('Registro incompatível com exclusão ou transferência: '+k);
 }
 for(const [key,t] of Object.entries(value.trash)){if((t.kind==='activity'&&activities.has(t.item.id))||(t.kind==='student'&&students.has(t.item.id)))conflicts.push('Item ativo e na lixeira: '+key);}
 return {value,conflicts};
}
