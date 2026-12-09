/* Central roster admin adapter, isolated pilot only. */
const EduQR73Students=(()=>{
 const classes=[1,2,3].flatMap(n=>Array.from(n===1?'ABCDE':'ABCD',c=>n+'ª Série '+c)).concat('Prova Final');
 const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(x)&&!['constructor','prototype'].includes(x);
 const norm=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 async function admin(client){const p=await EduQR73Cloud.context(client);if(p.role!=='admin'||p.id!==p.schoolOwner)throw Error('Acesso administrativo necessário');return p}
 function validate(x){if(!validId(x?.id)||typeof x.nome!=='string'||!x.nome.trim()||x.nome.trim().length>200||!classes.includes(x.turma))throw Error('Cadastro inválido');return {id:x.id,nome:x.nome.trim(),turma:x.turma}}
 function filter(rows,turma,search){return rows.filter(x=>(!turma||x.turma===turma)&&norm(x.nome).includes(norm(search||''))).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'))}
 async function list(client){await admin(client);const q=await client.rpc('eduqr73_student_catalog');if(q.error||!Array.isArray(q.data))throw Error(q.error?.message||'Cadastro indisponível');const rows=q.data.map(validate);if(new Set(rows.map(x=>x.id)).size!==rows.length)throw Error('Identificadores duplicados');return rows}
 async function save(client,input,previous=null){const x=validate(input);if(previous&&(previous.id!==x.id||previous.turma!==x.turma))throw Error('ID e turma preservados nesta etapa');await admin(client);const q=await client.rpc('eduqr73_student_change',{p_id:x.id,p_name:x.nome,p_class:x.turma,p_expected_name:previous?.nome??null});if(q.error)throw Error(q.error.message||'Cadastro não confirmado');const out=validate(q.data);if(out.id!==x.id||out.nome!==x.nome||out.turma!==x.turma)throw Error('Cadastro não confirmado');return out}
 function qr(owner,id){if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(owner||'')||!validId(id))throw Error('Identificador inválido');return 'https://eduqr-escolar.github.io/estudante.html#o='+encodeURIComponent(owner)+'&s='+encodeURIComponent(id)}
 return {classes,validate,filter,list,save,qr};
})();