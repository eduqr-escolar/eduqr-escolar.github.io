/* 7.3 isolated pilot: no fallback to teacher-owned roster or production. */
const EduQR73Academic=(()=>{
 const testURL='https://nzobevplynnsawsanpba.supabase.co';
 function assertTestConfig(config){if(config?.url!==testURL||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config?.key||''))throw Error('Configure somente o Supabase experimental.');return config}
 async function authorize(client,owner,c){const p=await EduQR73Cloud.context(client);if(p.id!==owner)throw Error('Sessão alterada');if(!Number.isInteger(c?.year)||!c.turma||!c.subject)throw Error('Contexto inválido');if(p.role!=='admin'&&!p.assignments.some(a=>a.year===c.year&&a.turma===c.turma&&a.subject===c.subject))throw Error('Turma ou disciplina não autorizada');return p}
 async function loadRoster(client,owner,c){await authorize(client,owner,c);const rows=await EduQR73Cloud.roster(client,c.year,c.turma,c.subject);const seen=new Set();for(const s of rows){if(!s.id||typeof s.nome!=='string'||s.turma!==c.turma||seen.has(s.id))throw Error('Cadastro compartilhado inválido');seen.add(s.id)}return rows.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'))}
 async function verifyStudent(client,owner,c,id){const rows=await loadRoster(client,owner,c);if(!rows.some(s=>s.id===id))throw Error('Estudante não autorizado ou transferido')}
 async function verifyResults(client,owner,c,ids){const rows=await loadRoster(client,owner,c),allowed=new Set(rows.map(s=>s.id));if([...ids].some(id=>!allowed.has(id)))throw Error('Avaliação contém estudante não autorizado ou transferido')}
 return {assertTestConfig,authorize,loadRoster,verifyStudent,verifyResults};
})();