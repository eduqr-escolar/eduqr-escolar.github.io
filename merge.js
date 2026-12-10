/* Three-way merge: independent changes combine; divergent changes are rejected. */
function mergeState(base,local,remote){
 const conflicts=[]; const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const combine=(b,l,r,label)=>{if(eq(l,r))return l;if(eq(b,l))return r;if(eq(b,r))return l;conflicts.push(label);return l};
 const map=xs=>Object.fromEntries(xs.map(x=>[x.id,x]));
 const group=(b,l,r,label)=>Object.fromEntries([...new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])].map(k=>[k,combine(b[k],l[k],r[k],label+' '+k)]).filter(([,v])=>v!==undefined));
 const value={classes:[...new Set([...(base.classes||[]),...(local.classes||[]),...(remote.classes||[])])],students:Object.values(group(map(base.students),map(local.students),map(remote.students),'Estudante')),activities:Object.values(group(map(base.activities),map(local.activities),map(remote.activities),'Atividade')),records:group(base.records,local.records,remote.records,'Registro'),trash:group(base.trash||{},local.trash||{},remote.trash||{},'Lixeira')};
 if(typeof EduQRClasses!=='undefined'){const seen=new Map();for(const name of value.classes){const key=EduQRClasses.key(name);if(seen.has(key)&&seen.get(key)!==name)conflicts.push('Nomes de turma concorrentes: '+name);seen.set(key,name)}}
 const students=new Map(value.students.map(s=>[s.id,s])), activities=new Map(value.activities.map(a=>[a.id,a]));
 for(const k of Object.keys(value.records)){const [a,s]=k.split('|');if(!students.has(s)||!activities.has(a)||students.get(s).turma!==activities.get(a).turma)conflicts.push('Registro incompatível com exclusão ou transferência: '+k);}
 for(const [key,t] of Object.entries(value.trash)){if((t.kind==='activity'&&activities.has(t.item.id))||(t.kind==='student'&&students.has(t.item.id)))conflicts.push('Item ativo e na lixeira: '+key);}
 return {value,conflicts};
}
